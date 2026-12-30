function updateModalCopyMetaUI(count) {
    const countEl = $("modalCopyCountText");
    const resetBtn = $("modalResetCopyBtn");
    const safeCount = Math.max(0, Number(count) || 0);
    if (countEl) countEl.textContent = `${safeCount}회`;
    if (resetBtn) {
      resetBtn.disabled = safeCount === 0;
      resetBtn.style.opacity = safeCount === 0 ? "0.5" : "1";
      resetBtn.style.cursor = safeCount === 0 ? "not-allowed" : "pointer";
    }
  }

  function resetEditingCopyCount() {
    if (modalMode !== "edit" || editingTargetId === null) return;
    const idx = qaData.findIndex(q => q.id === editingTargetId);
    if (idx === -1) return;
    if ((qaData[idx].copyCount || 0) === 0) return;

    qaData[idx].copyCount = 0;
    saveToStorage();
    updateModalCopyMetaUI(0);
    selectQuestion(selectedId);
    renderManageTable();
    showToast("복사 횟수가 0회로 초기화되었습니다.");
  }

  function closeModal() {
    modalEl.classList.remove("open");
  }

  function saveQA() {
    const product = $("inputProduct").value.trim() || "공통";
    const category = $("inputCategory").value.trim() || "기타";
    const question = $("inputQuestion").value.trim();
    const tags = parseTagsInput($("inputTags").value);
    const answer = $("inputAnswer").value.trim();

    if (!question || !answer) {
      showToast("질문과 답변 내용을 모두 입력해 주세요.");
      return;
    }

    ensureProductExists(product);
    ensureCategoryExists(category);

    if (modalMode === "add") {
      const newId = qaData.length > 0 ? Math.max(...qaData.map(d => d.id)) + 1 : 1;
      qaData.unshift({ id: newId, product, category, question, answer, tags, isFavorite: false, copyCount: 0 });
      selectedId = newId;
      showToast("새 질문이 등록되었습니다.");
    } else {
      const idToSave = editingTargetId !== null ? editingTargetId : selectedId;
      const idx = qaData.findIndex(q => q.id === idToSave);
      if (idx !== -1) {
        qaData[idx] = { ...qaData[idx], product, category, question, answer, tags };
        selectedId = idToSave;
        showToast("질문 및 답변이 수정되었습니다.");
      }
    }

    refreshAllViews();
    closeModal();
  }

  // 확인 모달
  function openConfirmModal(title, desc, btnText, callback) {
    $("confirmModalTitle").textContent = title;
    $("confirmModalDesc").textContent = desc;
    $("confirmModalBtn").textContent = btnText;
    pendingConfirmCallback = callback;
    confirmModalEl.classList.add("open");
  }

  function closeConfirmModal() {
    confirmModalEl.classList.remove("open");
    pendingConfirmCallback = null;
  }

  function executeConfirmAction() {
    if (typeof pendingConfirmCallback === "function") pendingConfirmCallback();
    closeConfirmModal();
  }

  function deleteCurrentQA() {
    if (!selectedId) {
      showToast("삭제할 질문을 먼저 선택해 주세요.");
      return;
    }
    deleteQAItem(selectedId);
  }

  function deleteQAItem(id) {
    const targetItem = qaData.find(q => q.id === id);
    if (!targetItem) {
      showToast("삭제할 질문을 찾을 수 없습니다.");
      return;
    }

    openConfirmModal("질문 삭제", `정말 이 질문을 삭제하시겠습니까?\n\n[Q. ${targetItem.question}]`, "삭제하기", () => {
      qaData = qaData.filter(q => q.id !== id);
      selectedIds.delete(id);
      if (selectedId === id) {
        selectedId = qaData.length > 0 ? qaData[0].id : null;
      }
      refreshAllViews();
      showToast("질문이 삭제되었습니다.");
    });
  }

  function resetDefaultData() {
    openConfirmModal(
      "질문 데이터 비우기",
      "현재 등록된 모든 질문·답변과 문의 카테고리를 비우고, 제품 카테고리 목록과 색상은 기본 7종(전기요, 전기담요, 히팅패드, 풋워머, 메디컬, 가습기, 전동칫솔)으로 초기화할까요?",
      "데이터 초기화",
      () => {
        qaData = [];
        categoriesData = [];
        productsData = [...BASE_DEFAULT_PRODUCTS];
        productColorsData = { ...BASE_DEFAULT_PRODUCT_COLORS };
        selectedIds.clear();
        inlineEditingId = null;
        currentCategory = "전체";
        currentProduct = "전체";
        filterFavoriteOnly = false;
        $("favOnlyBtn")?.classList.remove("active");
        selectedId = null;
        refreshAllViews();
        showToast("질문 데이터가 비워지고 기본 제품 카테고리 7종 및 색상으로 초기화되었습니다.");
      }
    );
  }

  // 엑셀 파일 파싱 및 내보내기
  function handleExcelFileSelect(event) {
    const file = event.target.files?.[0];
    if (file) {
      closeExcelManagerModal();
      processExcelFile(file);
    }
  }

  function processExcelFile(file) {
    if (typeof XLSX === "undefined") {
      showToast("엑셀 라이브러리를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.");
      return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
      try {
        const workbook = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "" });

        if (!rows || rows.length === 0) {
          showToast("엑셀 시트에 데이터가 없습니다.");
          return;
        }

        const parsedItems = parseRowsFromExcel(rows);
        if (parsedItems.length === 0) {
          showToast("질문과 답변 데이터를 찾을 수 없습니다. 양식을 확인해 주세요.");
          return;
        }

        openImportPreviewModal(parsedItems, null, null, null, `엑셀 파일(${file.name})`);
      } catch (err) {
        showToast("엑셀 파일을 읽는 중 오류가 발생했습니다.");
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function parseRowsFromExcel(rows) {
    const nonEmptyRows = rows.filter(r => Array.isArray(r) && r.some(cell => String(cell ?? "").trim() !== ""));
    if (nonEmptyRows.length === 0) return [];

    const firstRow = nonEmptyRows[0].map(c => String(c ?? "").trim().toLowerCase());
    let catIdx = -1, prodIdx = -1, qIdx = -1, aIdx = -1, tagIdx = -1, favIdx = -1, copyIdx = -1, startRow = 0;

    firstRow.forEach((col, i) => {
      if (prodIdx === -1 && (col.includes("제품") || col.includes("모델") || col.includes("품목") || col === "product" || col === "model")) prodIdx = i;
      else if (catIdx === -1 && (col.includes("카테고리") || col.includes("분류") || col.includes("구분") || col === "category")) catIdx = i;
      if (qIdx === -1 && (col.includes("질문") || col.includes("문의") || col.includes("제목") || col === "q" || col === "question")) qIdx = i;
      if (aIdx === -1 && (col.includes("답변") || col.includes("응대") || col.includes("내용") || col === "a" || col === "answer")) aIdx = i;
      if (tagIdx === -1 && (col.includes("태그") || col.includes("해시태그") || col.includes("키워드") || col === "tag" || col === "tags")) tagIdx = i;
      if (favIdx === -1 && (col.includes("즐겨찾기") || col === "favorite" || col === "fav")) favIdx = i;
      if (copyIdx === -1 && (col.includes("복사") || col === "copycount")) copyIdx = i;
    });

    if (qIdx !== -1 && aIdx !== -1) {
      startRow = 1;
    } else {
      const sampleCols = nonEmptyRows[0].length;
      if (sampleCols >= 5) { prodIdx = 0; catIdx = 1; qIdx = 2; aIdx = 3; tagIdx = 4; }
      else if (sampleCols === 4) { catIdx = 0; qIdx = 1; aIdx = 2; tagIdx = 3; }
      else if (sampleCols === 3) { catIdx = 0; qIdx = 1; aIdx = 2; }
      else if (sampleCols === 2) { catIdx = -1; qIdx = 0; aIdx = 1; }
      else return [];
    }

    const result = [];
    for (let i = startRow; i < nonEmptyRows.length; i++) {
      const row = nonEmptyRows[i];
      const category = catIdx !== -1 ? String(row[catIdx] ?? "").trim() || "기타" : "기타";
      const product = prodIdx !== -1 ? String(row[prodIdx] ?? "").trim() || "공통" : "공통";
      const question = String(row[qIdx] ?? "").trim().replace(/^Q\.\s*/i, "");
      const answer = String(row[aIdx] ?? "").trim();
      const tags = tagIdx !== -1 ? parseTagsInput(row[tagIdx]) : [];
      const favRaw = favIdx !== -1 ? String(row[favIdx] ?? "").trim().toLowerCase() : "";
      const isFavorite = favRaw === "y" || favRaw === "true" || favRaw === "1" || favRaw === "★";
      const copyCount = copyIdx !== -1 ? Math.max(0, parseInt(row[copyIdx], 10) || 0) : 0;

      if (question && answer) {
        result.push({ id: result.length + 1, product, category, question, answer, tags, isFavorite, copyCount });
      }
    }
    return result;
  }

  function exportToExcel() {
    if (typeof XLSX === "undefined") {
      showToast("엑셀 라이브러리를 불러오지 못했습니다.");
      return;
    }
    if (!qaData.length) {
      showToast("내보낼 질문 데이터가 없습니다.");
      return;
    }

    const sheetData = qaData.map((item, idx) => ({
      "번호": idx + 1,
      "제품 카테고리": item.product || "공통",
      "카테고리": item.category,
      "질문": item.question,
      "답변": item.answer,
      "해시태그": formatTagsString(item.tags),
      "즐겨찾기": item.isFavorite ? "Y" : "",
      "복사횟수": item.copyCount || 0
    }));

    const ws = XLSX.utils.json_to_sheet(sheetData);
    ws["!cols"] = [{ wch: 8 }, { wch: 16 }, { wch: 18 }, { wch: 42 }, { wch: 70 }, { wch: 28 }, { wch: 10 }, { wch: 10 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "보이러_QA_목록");
    XLSX.writeFile(wb, `보이러_QA_목록_${getTodayString()}.xlsx`);
    showToast(`엑셀 파일 저장 완료 (${qaData.length}개 질문)`);
  }

  function downloadExcelTemplate() {
    if (typeof XLSX === "undefined") {
      showToast("엑셀 라이브러리를 불러오지 못했습니다.");
      return;
    }
    const ws = XLSX.utils.json_to_sheet([{
      "제품 카테고리": "전기요",
      "카테고리": "조절기·작동",
      "질문": "",
      "답변": "",
      "해시태그": ""
    }]);
    ws["!cols"] = [{ wch: 16 }, { wch: 18 }, { wch: 42 }, { wch: 70 }, { wch: 28 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "QA업로드양식");
    XLSX.writeFile(wb, "보이러_QA_엑셀업로드_양식_v2.6.xlsx");
    showToast("엑셀 업로드 양식 파일이 다운로드되었습니다.");
  }

  // HTML 자체 다운로드 (열린 모달과 토스트를 먼저 정리하고 안전하게 직렬화하여 저장)
  function downloadSelfHtml() {
    document.querySelectorAll(".modal-overlay.open").forEach(m => m.classList.remove("open"));
    document.getElementById('zd-notices')?.dispose?.();

    const safeJson = obj => JSON.stringify(obj, null, 4).replace(/<\//g, "<\\/");
    const serializedProducts = safeJson(productsData);
    const serializedProductColors = safeJson(productColorsData);
    const serializedCategories = safeJson(categoriesData);
    const serializedData = safeJson(qaData);
    const replacementBlock =
      `/* DEFAULT_QA_DATA_START */\n` +
      `  const defaultProducts = ${serializedProducts};\n` +
      `  const defaultProductColors = ${serializedProductColors};\n` +
      `  const defaultCategories = ${serializedCategories};\n` +
      `  const defaultQaData = ${serializedData};\n` +
      `  /* DEFAULT_QA_DATA_END */`;

    const updatedHtml = "<!DOCTYPE html>\n" + document.documentElement.outerHTML.replace(
      /\/\* DEFAULT_QA_DATA_START \*\/[\s\S]*?\/\* DEFAULT_QA_DATA_END \*\//,
      () => replacementBlock
    );

    downloadBlob(updatedHtml, "text/html;charset=utf-8", `보이러_QA_상담관리프로그램_v2.6_${getTodayString()}.html`);
    showToast("현재 데이터와 즐겨찾기·색상 설정이 내장된 HTML 파일이 다운로드되었습니다.");
  }

  // 백업 저장 및 불러오기
  