function exportData() {
    if (!qaData.length && !categoriesData.length && !productsData.length) {
      showToast("백업할 데이터가 없습니다.");
      return;
    }

    const payload = {
      version: "2.6",
      exportedAt: new Date().toISOString(),
      products: productsData,
      productColors: productColorsData,
      categories: categoriesData,
      data: qaData
    };

    downloadBlob(JSON.stringify(payload, null, 2), "application/json;charset=utf-8", `보이러_QA_백업_${getTodayString()}.json`);
    showToast(`백업 저장 완료 (질문 ${qaData.length}개 / 제품 카테고리 ${productsData.length}개)`);
  }

  function handleJsonFileSelect(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    closeBackupManagerModal();

    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const parsed = JSON.parse(e.target.result);
        const list = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.data) ? parsed.data : []);
        const importedCats = Array.isArray(parsed?.categories)
          ? parsed.categories.map(c => String(c || "").trim()).filter(Boolean)
          : null;
        const importedProds = Array.isArray(parsed?.products)
          ? parsed.products.map(p => String(p || "").trim()).filter(Boolean)
          : null;
        const importedColors = (parsed?.productColors && typeof parsed.productColors === "object")
          ? parsed.productColors
          : null;

        const cleaned = list
          .filter(item => item && typeof item.question === "string" && typeof item.answer === "string")
          .map((item, idx) => normalizeQaItem(item, idx + 1));

        if (!cleaned.length && (!importedCats || !importedCats.length) && (!importedProds || !importedProds.length)) {
          showToast("유효한 백업 데이터가 없는 파일입니다.");
          return;
        }

        openImportPreviewModal(cleaned, importedCats, importedProds, importedColors, `백업 파일(${file.name})`);
      } catch (err) {
        showToast("백업 파일을 읽는 중 오류가 발생했습니다.");
      }
    };
    reader.readAsText(file, "utf-8");
  }

  function openImportPreviewModal(cleanedList, importedCats, importedProds, importedColors, sourceLabel) {
    pendingImportData = cleanedList;
    pendingImportCategories = importedCats;
    pendingImportProducts = importedProds;
    pendingImportProductColors = importedColors;
    $("importModalTitle").textContent = `${sourceLabel} 불러오기 확인`;
    const metaNotices = [];
    if (importedProds?.length) metaNotices.push(`제품 카테고리 ${importedProds.length}개`);
    if (importedCats?.length) metaNotices.push(`문의 카테고리 ${importedCats.length}개`);
    const metaStr = metaNotices.length ? ` (${metaNotices.join(", ")} 포함)` : "";

    $("importModalDesc").textContent =
      `총 ${cleanedList.length}개의 질문·답변${metaStr}을 확인했습니다.\n• 기존 목록에 합치기: 동일한 질문은 답변을 업데이트하고 새로운 질문·제품·문의 카테고리는 추가합니다.\n• 전체 덮어쓰기: 기존 목록을 지우고 불러온 파일 내용으로 교체합니다.`;

    const previewBox = $("importPreviewBox");
    if (!cleanedList.length) {
      previewBox.innerHTML = `<div style="padding:12px; color:var(--muted);">질문 데이터 없이 제품/문의 카테고리 설정만 포함된 백업 파일입니다.</div>`;
    } else {
      const sample = cleanedList.slice(0, 8);
      previewBox.innerHTML = sample.map((item, i) => {
        const tagStr = item.tags?.length ? ` <span style="color:var(--blue);font-weight:600;">${formatTagsString(item.tags)}</span>` : "";
        return `
          <div class="preview-item">
            <div class="preview-q">[${escapeHtml(item.product || "공통")} · ${escapeHtml(item.category)}] Q${i + 1}. ${escapeHtml(item.question)}${tagStr}</div>
            <div class="preview-a">${escapeHtml(item.answer)}</div>
          </div>
        `;
      }).join("") + (cleanedList.length > 8 ? `<div style="padding:8px; color:var(--muted); text-align:center;">...외 ${cleanedList.length - 8}개 질문 더 있음</div>` : "");
    }

    importModalEl.classList.add("open");
  }

  function closeImportModal() {
    importModalEl.classList.remove("open");
    pendingImportData = null;
    pendingImportCategories = null;
    pendingImportProducts = null;
    pendingImportProductColors = null;
  }

  function applyImportedData(mode) {
    if (!pendingImportData && !pendingImportCategories && !pendingImportProducts) {
      closeImportModal();
      return;
    }

    const listToApply = pendingImportData || [];

    if (mode === "replace") {
      productsData = pendingImportProducts?.length ? [...new Set(pendingImportProducts)] : [...BASE_DEFAULT_PRODUCTS];
      productColorsData = { ...BASE_DEFAULT_PRODUCT_COLORS, ...(pendingImportProductColors || {}) };
      categoriesData = pendingImportCategories?.length ? [...new Set(pendingImportCategories)] : [];
      qaData = listToApply.map((item, idx) => {
        ensureProductExists(item.product);
        ensureCategoryExists(item.category);
        return normalizeQaItem({ ...item, id: idx + 1 }, idx + 1);
      });
      selectedIds.clear();
      currentCategory = "전체";
      currentProduct = "전체";
      filterFavoriteOnly = false;
      $("favOnlyBtn")?.classList.remove("active");
      selectedId = qaData.length > 0 ? qaData[0].id : null;
      refreshAllViews();
      showToast(`총 ${qaData.length}개의 질문으로 전체 교체되었습니다.`);
    } else if (mode === "merge") {
      if (pendingImportProductColors) {
        Object.entries(pendingImportProductColors).forEach(([k, v]) => {
          const validHex = parseColorStringToHex(v);
          if (validHex) productColorsData[k] = validHex;
        });
      }
      pendingImportProducts?.forEach(p => ensureProductExists(p));
      pendingImportCategories?.forEach(c => ensureCategoryExists(c));
      let nextId = qaData.length > 0 ? Math.max(...qaData.map(d => d.id)) + 1 : 1;
      let addedCount = 0, updatedCount = 0;

      listToApply.forEach(importedItem => {
        const prod = importedItem.product || "공통";
        ensureProductExists(prod);
        ensureCategoryExists(importedItem.category);
        const existingIdx = qaData.findIndex(q => q.question === importedItem.question);
        if (existingIdx !== -1) {
          const mergedTags = parseTagsInput([...(qaData[existingIdx].tags || []), ...(importedItem.tags || [])]);
          qaData[existingIdx] = {
            ...qaData[existingIdx],
            product: prod !== "공통" ? prod : (qaData[existingIdx].product || "공통"),
            category: importedItem.category,
            answer: importedItem.answer,
            tags: mergedTags,
            isFavorite: qaData[existingIdx].isFavorite || Boolean(importedItem.isFavorite),
            copyCount: Math.max(qaData[existingIdx].copyCount || 0, importedItem.copyCount || 0)
          };
          updatedCount++;
        } else {
          qaData.unshift(normalizeQaItem({ ...importedItem, id: nextId++, product: prod }, nextId));
          addedCount++;
        }
      });

      selectedId = qaData.length > 0 ? qaData[0].id : null;
      refreshAllViews();
      showToast(`불러오기 병합 완료 (신규 ${addedCount}개 추가, 기존 ${updatedCount}개 수정)`);
    }

    closeImportModal();
  }

  // 클립보드 복사 + 누적 복사 횟수 기록
  function copyAnswer() {
    const idx = qaData.findIndex(q => q.id === selectedId);
    if (idx === -1 || !qaData[idx].answer) {
      showToast("복사할 답변이 없습니다.");
      return;
    }

    const answerText = qaData[idx].answer;
    const onCopySuccess = () => {
      qaData[idx].copyCount = (qaData[idx].copyCount || 0) + 1;
      saveToStorage();
      selectQuestion(selectedId);
      renderManageTable();

      const btn = $("copyBtn");
      const orig = "답변 복사하기";
      btn.textContent = "복사 완료!";
      showToast("답변이 클립보드에 복사되었습니다.");
      if (copyBtnTimer) clearTimeout(copyBtnTimer);
      copyBtnTimer = setTimeout(() => { btn.textContent = orig; }, 1400);
    };

    fallbackCopy(answerText, onCopySuccess);
  }

  function fallbackCopy(text, callback) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      const ok = document.execCommand("copy");
      if (ok) {
        if (callback) callback();
      } else if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(text).then(callback).catch(() => showToast("복사에 실패했습니다."));
      } else {
        showToast("복사에 실패했습니다.");
      }
    } catch (e) {
      showToast("복사에 실패했습니다.");
    }
    document.body.removeChild(ta);
  }

  // 모든 모달 닫기 헬퍼 (ESC 및 바깥 클릭 공용)
  function closeTopmostModal() {
    const openModals = Array.from(document.querySelectorAll(".modal-overlay.open"));
    if (openModals.length === 0) return false;
    const topModal = openModals[openModals.length - 1];
    topModal.classList.remove("open");
    if (topModal === confirmModalEl) pendingConfirmCallback = null;
    if (topModal === productManagerModalEl) editingProductName = null;
    if (topModal === categoryManagerModalEl) editingCategoryName = null;
    if (topModal === importModalEl) {
      pendingImportData = null;
      pendingImportCategories = null;
      pendingImportProducts = null;
      pendingImportProductColors = null;
    }
    return true;
  }

  // 모달 바깥 영역(overlay) 클릭 시 닫기
  document.querySelectorAll(".modal-overlay").forEach(overlay => {
    overlay.addEventListener("mousedown", e => {
      if (e.target === overlay) {
        overlay.classList.remove("open");
        if (overlay === confirmModalEl) pendingConfirmCallback = null;
        if (overlay === productManagerModalEl) editingProductName = null;
        if (overlay === categoryManagerModalEl) editingCategoryName = null;
        if (overlay === importModalEl) {
          pendingImportData = null;
          pendingImportCategories = null;
          pendingImportProducts = null;
          pendingImportProductColors = null;
        }
      }
    });
  });

  // 키보드 단축키: ESC(모달 닫기 / 필터 초기화), ↑↓(질문 이동), Ctrl+Enter(답변 복사)
  document.addEventListener("keydown", e => {
    const hasOpenModal = document.querySelector(".modal-overlay.open") !== null;

    if (e.key === "Escape") {
      if (closeTopmostModal()) {
        e.preventDefault();
        return;
      }
      if (activeView === "consult" && hasActiveConsultFilter()) {
        e.preventDefault();
        resetConsultFilters();
      } else if (activeView === "manage" && hasActiveManageFilter()) {
        e.preventDefault();
        resetManageFilters();
      }
      return;
    }

    if (hasOpenModal || activeView !== "consult") return;

    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      copyAnswer();
      return;
    }

    const activeTag = document.activeElement?.tagName;
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && activeTag !== "TEXTAREA" && activeTag !== "SELECT") {
      const list = getFilteredConsultItems();
      if (list.length === 0) return;
      e.preventDefault();
      const curIdx = list.findIndex(item => item.id === selectedId);
      let nextIdx = 0;
      if (e.key === "ArrowDown") {
        nextIdx = curIdx === -1 ? 0 : Math.min(list.length - 1, curIdx + 1);
      } else {
        nextIdx = curIdx === -1 ? 0 : Math.max(0, curIdx - 1);
      }
      selectQuestion(list[nextIdx].id);
      const selectedEl = questionListEl.querySelector(`.q-item[data-qid="${list[nextIdx].id}"]`);
      selectedEl?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });

  // 엑셀 드래그 앤 드롭 이벤트
  const dropzoneEl = $("excelDropzone");
  if (dropzoneEl) {
    dropzoneEl.addEventListener("dragover", e => {
      e.preventDefault();
      dropzoneEl.classList.add("dragover");
    });
    dropzoneEl.addEventListener("dragleave", () => dropzoneEl.classList.remove("dragover"));
    dropzoneEl.addEventListener("drop", e => {
      e.preventDefault();
      dropzoneEl.classList.remove("dragover");
      const file = e.dataTransfer.files?.[0];
      if (file) {
        closeExcelManagerModal();
        processExcelFile(file);
      }
    });
  }

  // 초기 렌더링 (저장된 HTML 재오픈 시에도 상담 탭이 기본 활성화되도록 보장)
  updateBadges();
  switchView("consult");
