function renderManageCategoryOptions(categoriesWithAll) {
    const selectEl = $("manageCategoryFilter");
    if (!selectEl) return;
    const prevVal = selectEl.value || "전체";
    selectEl.innerHTML = categoriesWithAll.map(cat =>
      `<option value="${escapeHtml(cat)}">${cat === "전체" ? "전체 문의 카테고리" : escapeHtml(cat)}</option>`
    ).join("");
    selectEl.value = categoriesWithAll.includes(prevVal) ? prevVal : "전체";
  }

  function addCategoryByName(rawName) {
    const name = String(rawName || "").trim();
    if (!name) {
      showToast("추가할 카테고리 이름을 입력해 주세요.");
      return false;
    }
    if (name === "전체") {
      showToast("'전체'는 기본 탭 이름이므로 카테고리로 사용할 수 없습니다.");
      return false;
    }
    if (categoriesData.includes(name)) {
      showToast("이미 존재하는 카테고리입니다.");
      return false;
    }
    categoriesData.push(name);
    saveToStorage();
    renderCategories();
    renderCategoryModalList();
    showToast(`'${name}' 카테고리가 추가되었습니다.`);
    return true;
  }

  function addCategoryFromModal() {
    const input = $("modalNewCategoryInput");
    if (input && addCategoryByName(input.value)) {
      input.value = "";
      input.focus();
    }
  }

  function openCategoryManagerModal(focusCat = null) {
    editingCategoryName = focusCat || null;
    const input = $("modalNewCategoryInput");
    if (input) input.value = "";
    renderCategoryModalList();
    categoryManagerModalEl.classList.add("open");
    if (focusCat) {
      $("catEditInputActive")?.focus();
    } else {
      input?.focus();
    }
  }

  function closeCategoryManagerModal() {
    editingCategoryName = null;
    categoryManagerModalEl.classList.remove("open");
  }

  function startEditCategoryInModal(catName) {
    editingCategoryName = catName;
    renderCategoryModalList();
    $("catEditInputActive")?.focus();
  }

  function cancelEditCategoryInModal() {
    editingCategoryName = null;
    renderCategoryModalList();
  }

  function saveEditCategoryInModal(oldName) {
    const editInput = $("catEditInputActive");
    if (!editInput) return;
    const newName = editInput.value.trim();
    if (!newName) {
      showToast("변경할 카테고리 이름을 입력해 주세요.");
      return;
    }
    if (newName === "전체") {
      showToast("'전체'는 카테고리 이름으로 사용할 수 없습니다.");
      return;
    }
    if (newName !== oldName && categoriesData.includes(newName)) {
      showToast("이미 존재하는 카테고리 이름입니다.");
      return;
    }

    const idx = categoriesData.indexOf(oldName);
    if (idx !== -1) categoriesData[idx] = newName;

    let updatedQCount = 0;
    qaData = qaData.map(item => {
      if (item.category === oldName) {
        updatedQCount++;
        return { ...item, category: newName };
      }
      return item;
    });

    if (currentCategory === oldName) currentCategory = newName;
    editingCategoryName = null;
    refreshAllViews();
    renderCategoryModalList();
    showToast(`카테고리가 '${newName}'(으)로 수정되었습니다. (질문 ${updatedQCount}건 반영)`);
  }

  function deleteCategory(catName) {
    const affectedCount = qaData.filter(q => q.category === catName).length;
    const msg = affectedCount > 0
      ? `'${catName}' 카테고리를 삭제하시겠습니까?\n해당 카테고리에 속한 질문 ${affectedCount}건은 '기타' 카테고리로 이동됩니다.`
      : `'${catName}' 카테고리를 삭제하시겠습니까?`;

    openConfirmModal("카테고리 삭제", msg, "삭제하기", () => {
      categoriesData = categoriesData.filter(c => c !== catName);
      if (affectedCount > 0) {
        ensureCategoryExists("기타");
        qaData = qaData.map(item => item.category === catName ? { ...item, category: "기타" } : item);
      }
      if (currentCategory === catName) currentCategory = "전체";
      refreshAllViews();
      renderCategoryModalList();
      showToast(`'${catName}' 카테고리가 삭제되었습니다.`);
    });
  }

  function renderCategoryModalList() {
    const listEl = $("categoryModalList");
    if (!listEl) return;
    const countMap = getCategoryCountMap(false);

    if (categoriesData.length === 0) {
      listEl.innerHTML = `<div style="padding:20px; text-align:center; color:var(--muted); font-size:0.88rem;">등록된 문의 카테고리가 없습니다.</div>`;
      return;
    }

    listEl.innerHTML = categoriesData.map(cat => {
      const count = countMap[cat] || 0;
      if (editingCategoryName === cat) {
        return `
          <div class="cat-modal-item" style="background: var(--primary-light);">
            <input
              type="text"
              id="catEditInputActive"
              class="inline-input"
              style="flex:1;"
              value="${escapeHtml(cat)}"
              data-old="${escapeHtml(cat)}"
              onkeydown="if(event.key==='Enter'){ event.preventDefault(); saveEditCategoryInModal(this.dataset.old); }"
            >
            <div style="display:flex; gap:6px;">
              <button class="btn btn-primary btn-sm" data-old="${escapeHtml(cat)}" onclick="saveEditCategoryInModal(this.dataset.old)">저장</button>
              <button class="btn btn-outline btn-sm" onclick="cancelEditCategoryInModal()">취소</button>
            </div>
          </div>
        `;
      }
      return `
        <div class="cat-modal-item">
          <div>
            <strong style="font-size:0.9rem; color:#0f172a;">${escapeHtml(cat)}</strong>
            <span style="font-size:0.76rem; color:var(--muted); margin-left:6px; font-weight:600;">질문 ${count}건</span>
          </div>
          <div style="display:flex; gap:6px;">
            <button class="btn btn-outline btn-sm" data-cat="${escapeHtml(cat)}" onclick="startEditCategoryInModal(this.dataset.cat)">이름 수정</button>
            <button class="btn btn-danger btn-sm" data-cat="${escapeHtml(cat)}" onclick="deleteCategory(this.dataset.cat)">삭제</button>
          </div>
        </div>
      `;
    }).join("");
  }

  // [v2.6] 상담 탭 필터링 및 정렬된 목록 반환
  function getFilteredConsultItems() {
    const keyword = searchInputEl.value.trim();
    const filtered = qaData.filter(item => {
      const itemProd = item.product || "공통";
      const matchProd = currentProduct === "전체" || itemProd === currentProduct;
      const matchCat = currentCategory === "전체" || item.category === currentCategory;
      const matchFav = !filterFavoriteOnly || Boolean(item.isFavorite);
      const matchKey = matchesKeywordOrTag(item, keyword, false);
      return matchProd && matchCat && matchFav && matchKey;
    });

    if (consultSortMode === "most_copied") {
      return [...filtered].sort((a, b) => (b.copyCount || 0) - (a.copyCount || 0) || (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0));
    }
    if (consultSortMode === "fav_default") {
      return [...filtered].sort((a, b) => (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0));
    }
    return filtered;
  }

  // [v2.6] 필터링 결과에 맞춰 우측 답변 창 선택 상태 동기화
  function syncSelectedConsultQuestion() {
    const filtered = getFilteredConsultItems();
    if (filtered.length > 0 && !filtered.some(item => item.id === selectedId)) {
      selectedId = filtered[0].id;
    }
    selectQuestion(selectedId);
  }

  // 좌측 질문 목록 렌더링
  function renderQuestions() {
    const keyword = searchInputEl.value.trim();
    const filtered = getFilteredConsultItems();

    if (qaData.length === 0) {
      questionListEl.innerHTML = `
        <div style="padding: 36px 16px; text-align: center; color: #64748b;">
          <p style="font-weight: 700; color: #334155; margin-bottom: 8px; font-size: 0.95rem;">등록된 문의글 데이터가 없습니다.</p>
          <p style="font-size: 0.83rem; margin-bottom: 16px;">보관 중인 <b>백업 파일(.json)</b> 또는 <b>엑셀 파일(.xlsx)</b>을 불러와 바로 사용하세요.</p>
          <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="triggerFileInput('importFileInput')">백업 불러오기</button>
            <button class="btn btn-secondary btn-sm" onclick="triggerFileInput('excelFileInput')">엑셀 불러오기</button>
          </div>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      const hasNarrowFilter = currentProduct !== "전체" || currentCategory !== "전체" || filterFavoriteOnly;
      questionListEl.innerHTML = `
        <div style="padding: 32px 16px; text-align: center; color: #64748b;">
          <p style="font-weight: 600; color: #334155; margin-bottom: 10px;">조건에 맞는 질문이 없습니다.</p>
          <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
            ${keyword && hasNarrowFilter ? `
              <button type="button" class="btn btn-primary btn-sm" onclick="searchInAllFilters()">
                🔍 전체 제품·카테고리에서 '${escapeHtml(keyword)}' 다시 검색
              </button>
            ` : ""}
            <button data-desk-reset="filter" title="모든 필터 초기화" type="button" class="btn btn-outline btn-sm" onclick="resetConsultFilters()">필터 초기화</button>
          </div>
        </div>
      `;
      return;
    }

    questionListEl.innerHTML = filtered.map(item => {
      const prodLabel = item.product || "공통";
      const isSelected = item.id === selectedId;
      const copyBadge = (item.copyCount || 0) > 0
        ? `<span class="copy-count-pill" title="누적 복사 횟수">복사 ${item.copyCount}</span>`
        : "";
      return `
        <div class="q-item ${isSelected ? 'selected' : ''}" data-qid="${item.id}" onclick="selectQuestion(${item.id})">
          <div class="q-badges-row">
            <div class="q-badges-left">
              <span class="q-product-badge" style="${getProductBadgeStyle(prodLabel, isSelected)}">${escapeHtml(prodLabel)}</span>
              <span class="q-badge">${escapeHtml(item.category)}</span>
            </div>
            <div class="q-badges-right">
              ${copyBadge}
              <button
                type="button"
                class="fav-star-btn ${item.isFavorite ? 'active' : ''}"
                onclick="toggleFavorite(${item.id}, event)"
                title="${item.isFavorite ? '즐겨찾기 해제' : '즐겨찾기 상단 고정'}"
              >${item.isFavorite ? '★' : '☆'}</button>
            </div>
          </div>
          <div class="q-text">Q. ${highlightText(item.question, keyword)}</div>
        </div>
      `;
    }).join("");
  }

  function selectQuestion(id) {
    selectedId = id;
    const item = qaData.find(q => q.id === id);
    const ansTagsEl = $("ansTags");
    const ansProdEl = $("ansProduct");
    const ansFavBtn = $("ansFavBtn");
    const ansCopyCount = $("ansCopyCount");
    $("answerActions").hidden = !item;
    const keyword = searchInputEl.value.trim();

    if (!item) {
      $("ansCategory").textContent = "-";
      ansProdEl.textContent = "-";
      ansProdEl.setAttribute("style", getProductBadgeStyle("공통", false));
      $("ansTitle").textContent = qaData.length === 0 ? "데이터를 등록하거나 불러와 주세요" : "질문을 선택해 주세요";
      $("ansContent").textContent = qaData.length === 0
        ? "사이드바에서 엑셀이나 백업을 선택해 기존 문의를 불러올 수 있습니다."
        : "";
      if (ansTagsEl) ansTagsEl.innerHTML = "";
      if (ansFavBtn) ansFavBtn.style.display = "none";
      if (ansCopyCount) ansCopyCount.style.display = "none";
      renderQuestions();
      return;
    }

    const prodName = item.product || "공통";
    $("ansCategory").textContent = item.category;
    ansProdEl.textContent = prodName;
    ansProdEl.setAttribute("style", getProductBadgeStyle(prodName, false));
    $("ansTitle").innerHTML = `Q. ${highlightText(item.question, keyword)}`;
    $("ansContent").innerHTML = highlightText(item.answer, keyword);

    if (ansFavBtn) {
      ansFavBtn.style.display = "inline-flex";
      ansFavBtn.textContent = item.isFavorite ? "★" : "☆";
      ansFavBtn.classList.toggle("active", Boolean(item.isFavorite));
    }
    if (ansCopyCount) {
      ansCopyCount.style.display = "inline-flex";
      ansCopyCount.textContent = `복사 ${item.copyCount || 0}회`;
    }

    if (ansTagsEl) {
      ansTagsEl.innerHTML = (item.tags && item.tags.length > 0)
        ? item.tags.map(t => `<button type="button" class="hashtag-badge" data-tag="${escapeHtml(t)}" onclick="filterByTag(this.dataset.tag, 'consult')" title="클릭 시 #${escapeHtml(t)} 태그 검색">#${escapeHtml(t)}</button>`).join("")
        : "";
    }
    renderQuestions();
  }

  