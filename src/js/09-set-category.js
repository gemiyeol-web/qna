function setCategory(cat) {
    currentCategory = cat;
    renderCategories();
    renderPopularTags();
    syncSelectedConsultQuestion();
    updateFilterResetButtons();
  }

  // 관리 페이지 테이블 렌더링 및 인라인 수정
  function getFilteredManageItems() {
    const prodFilter = $("manageProductFilter")?.value || "전체";
    const catFilter = $("manageCategoryFilter")?.value || "전체";
    const keyword = (manageSearchInputEl?.value || "").trim();
    return qaData.filter(item => {
      const itemProd = item.product || "공통";
      const matchProd = prodFilter === "전체" || itemProd === prodFilter;
      const matchCat = catFilter === "전체" || item.category === catFilter;
      const matchKey = matchesKeywordOrTag(item, keyword, true);
      return matchProd && matchCat && matchKey;
    });
  }

  function renderManageTable() {
    const tbody = $("manageTableBody");
    if (!tbody || activeView !== "manage") return;
    const filtered = getFilteredManageItems();

    const validIds = new Set(qaData.map(d => d.id));
    selectedIds.forEach(id => { if (!validIds.has(id)) selectedIds.delete(id); });
    updateSelectionUI(filtered);

    if (filtered.length === 0) {
      deskRows.clear(tbody);
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 36px; color: var(--muted);">조건에 맞는 질문 데이터가 없습니다. 새 질문 등록 또는 설정에서 데이터를 추가할 수 있습니다.</td></tr>`;
      return;
    }

    const manageKw = (manageSearchInputEl?.value || "").trim();

    deskRows.render(tbody,filtered,(item, idx) => {
      const isEditing = inlineEditingId === item.id;
      const isChecked = selectedIds.has(item.id);
      const itemTags = item.tags || [];
      const itemProd = item.product || "공통";

      if (isEditing) {
        return `
          <tr class="editing-row">
            <td class="col-check">
              <input type="checkbox" ${isChecked ? "checked" : ""} onchange="toggleSelectRow(${item.id}, this.checked)">
            </td>
            <td class="col-no">#${idx + 1}</td>
            <td class="col-cat">
              <input type="text" id="inlineProd_${item.id}" list="productOptions" class="inline-input" value="${escapeHtml(itemProd)}" placeholder="제품 카테고리 (예: 전기요)">
              <input type="text" id="inlineCat_${item.id}" list="categoryOptions" class="inline-input" style="margin-top:5px;" value="${escapeHtml(item.category)}" placeholder="문의 카테고리">
              <input type="text" id="inlineTags_${item.id}" class="inline-input" style="margin-top:5px;" value="${escapeHtml(itemTags.join(', '))}" placeholder="태그 (쉼표 구분)">
            </td>
            <td class="col-q">
              <input type="text" id="inlineQ_${item.id}" class="inline-input" value="${escapeHtml(item.question)}">
            </td>
            <td class="col-a">
              <textarea id="inlineA_${item.id}" class="inline-textarea">${escapeHtml(item.answer)}</textarea>
            </td>
            <td class="col-actions">
              <button class="btn btn-primary btn-sm" onclick="saveInlineEdit(${item.id})">저장</button>
              <button class="btn btn-outline btn-sm" onclick="cancelInlineEdit()">취소</button>
            </td>
          </tr>
        `;
      }

      const manageTagsHtml = itemTags.length > 0
        ? `<div style="display:flex; flex-wrap:wrap; gap:4px; margin-top:6px;">${itemTags.map(t => `<button type="button" class="hashtag-badge" style="font-size:0.7rem;padding:1px 6px;" data-tag="${escapeHtml(t)}" onclick="filterByTag(this.dataset.tag, 'manage')">#${escapeHtml(t)}</button>`).join("")}</div>`
        : "";

      return `
        <tr>
          <td class="col-check">
            <input type="checkbox" ${isChecked ? "checked" : ""} onchange="toggleSelectRow(${item.id}, this.checked)">
          </td>
          <td class="col-no">
            <div style="display:flex; align-items:center; gap:4px;">
              <span>#${idx + 1}</span>
              <button type="button" class="fav-star-btn ${item.isFavorite ? 'active' : ''}" onclick="toggleFavorite(${item.id}, event)" title="즐겨찾기 토글">${item.isFavorite ? '★' : '☆'}</button>
            </div>
            ${(item.copyCount || 0) > 0 ? `<div style="font-size:0.7rem; color:#94a3b8; margin-top:2px;">복사 ${item.copyCount}회</div>` : ""}
          </td>
          <td class="col-cat">
            <div style="display:flex; flex-wrap:wrap; gap:5px;">
              <span class="q-product-badge" style="${getProductBadgeStyle(itemProd, false)}">${escapeHtml(itemProd)}</span>
              <span class="q-badge">${escapeHtml(item.category)}</span>
            </div>
            ${manageTagsHtml}
          </td>
          <td class="col-q">Q. ${highlightText(item.question, manageKw)}</td>
          <td class="col-a">${highlightText(item.answer, manageKw)}</td>
          <td class="col-actions">
            <button class="btn btn-secondary btn-sm" onclick="startInlineEdit(${item.id})">빠른 수정</button>
            <button class="btn btn-outline btn-sm" onclick="openModal('edit', ${item.id})">상세</button>
            <button class="btn btn-danger btn-sm" onclick="deleteQAItem(${item.id})">삭제</button>
          </td>
        </tr>
      `;
    },76);
  }

  function startInlineEdit(id) {
    inlineEditingId = id;
    renderManageTable();
    if (!document.getElementById("inlineQ_"+id)) {
      const index=getFilteredManageItems().findIndex(item=>item.id===id);
      if(index>=0) deskRows.at($("manageTableBody"),index);
    }
    $(`inlineQ_${id}`)?.focus();
  }

  function cancelInlineEdit() {
    inlineEditingId = null;
    renderManageTable();
  }

  function saveInlineEdit(id) {
    const prodEl = $(`inlineProd_${id}`);
    const catEl = $(`inlineCat_${id}`);
    const tagsEl = $(`inlineTags_${id}`);
    const qEl = $(`inlineQ_${id}`);
    const aEl = $(`inlineA_${id}`);
    if (!catEl || !qEl || !aEl) return;

    const product = (prodEl ? prodEl.value.trim() : "") || "공통";
    const category = catEl.value.trim() || "기타";
    const tags = parseTagsInput(tagsEl ? tagsEl.value : "");
    const question = qEl.value.trim();
    const answer = aEl.value.trim();

    if (!question || !answer) {
      showToast("질문과 답변을 모두 입력해 주세요.");
      return;
    }

    const idx = qaData.findIndex(q => q.id === id);
    if (idx !== -1) {
      ensureProductExists(product);
      ensureCategoryExists(category);
      qaData[idx] = { ...qaData[idx], product, category, question, answer, tags };
      inlineEditingId = null;
      refreshAllViews();
      showToast("수정 사항이 즉시 반영되었습니다.");
    }
  }

  function toggleSelectRow(id, checked) {
    if (checked) selectedIds.add(id);
    else selectedIds.delete(id);
    updateSelectionUI(getFilteredManageItems());
  }

  function toggleSelectAll(checked) {
    getFilteredManageItems().forEach(item => {
      if (checked) selectedIds.add(item.id);
      else selectedIds.delete(item.id);
    });
    renderManageTable();
  }

  function updateSelectionUI(filtered) {
    const label = $("selectedCountLabel");
    if (label) label.textContent = `선택 ${selectedIds.size}개`;
    const allCheck = $("selectAllCheckbox");
    if (allCheck) {
      allCheck.checked = filtered.length > 0 && filtered.every(item => selectedIds.has(item.id));
    }
  }

  function deleteSelectedQAs() {
    if (selectedIds.size === 0) {
      showToast("삭제할 질문을 먼저 체크해 주세요.");
      return;
    }
    const count = selectedIds.size;
    openConfirmModal("선택 항목 일괄 삭제", `선택한 ${count}개의 질문을 정말 삭제하시겠습니까?`, "일괄 삭제", () => {
      qaData = qaData.filter(item => !selectedIds.has(item.id));
      selectedIds.clear();
      selectedId = qaData.length > 0 ? qaData[0].id : null;
      refreshAllViews();
      showToast(`${count}개의 질문이 삭제되었습니다.`);
    });
  }

  // 일괄 제품 카테고리 변경
  function openBulkProductModal() {
    if (selectedIds.size === 0) {
      showToast("제품 카테고리를 변경할 질문을 먼저 체크해 주세요.");
      return;
    }
    $("bulkProductDesc").textContent = `현재 선택된 ${selectedIds.size}개 질문의 제품 카테고리를 일괄 변경합니다.`;
    $("bulkProductInput").value = "";
    bulkProductModalEl.classList.add("open");
    $("bulkProductInput").focus();
  }

  function closeBulkProductModal() {
    bulkProductModalEl.classList.remove("open");
  }

  function applyBulkProduct() {
    const newProd = $("bulkProductInput").value.trim();
    if (!newProd) {
      showToast("변경할 제품 카테고리 이름을 입력하거나 선택해 주세요.");
      return;
    }
    ensureProductExists(newProd);
    let count = 0;
    qaData = qaData.map(item => {
      if (selectedIds.has(item.id)) {
        count++;
        return { ...item, product: newProd };
      }
      return item;
    });
    refreshAllViews();
    closeBulkProductModal();
    showToast(`${count}개 질문의 제품 카테고리가 '${newProd}'(으)로 변경되었습니다.`);
  }

  // 일괄 카테고리 변경
  function openBulkCategoryModal() {
    if (selectedIds.size === 0) {
      showToast("카테고리를 변경할 질문을 먼저 체크해 주세요.");
      return;
    }
    $("bulkCategoryDesc").textContent = `현재 선택된 ${selectedIds.size}개 질문의 카테고리를 일괄 변경합니다.`;
    $("bulkCategoryInput").value = "";
    bulkCategoryModalEl.classList.add("open");
    $("bulkCategoryInput").focus();
  }

  function closeBulkCategoryModal() {
    bulkCategoryModalEl.classList.remove("open");
  }

  function applyBulkCategory() {
    const newCat = $("bulkCategoryInput").value.trim();
    if (!newCat) {
      showToast("변경할 카테고리 이름을 입력해 주세요.");
      return;
    }
    ensureCategoryExists(newCat);
    let count = 0;
    qaData = qaData.map(item => {
      if (selectedIds.has(item.id)) {
        count++;
        return { ...item, category: newCat };
      }
      return item;
    });
    refreshAllViews();
    closeBulkCategoryModal();
    showToast(`${count}개 질문의 카테고리가 '${newCat}'(으)로 변경되었습니다.`);
  }

  // 질문 추가/수정 모달
  function openModal(mode, targetId = null) {
    modalMode = mode;
    const prodInput = $("inputProduct");
    const catInput = $("inputCategory");
    const qInput = $("inputQuestion");
    const tagsInput = $("inputTags");
    const aInput = $("inputAnswer");
    const copyMetaEl = $("modalCopyMeta");

    if (mode === "add") {
      editingTargetId = null;
      $("modalTitle").textContent = "새 질문 등록";
      prodInput.value = currentProduct !== "전체" ? currentProduct : "공통";
      catInput.value = currentCategory !== "전체" ? currentCategory : (categoriesData[0] || "기타");
      qInput.value = "";
      tagsInput.value = "";
      aInput.value = "안녕하세요, 고객님. 보이러입니다.\n\n감사합니다.";
      copyMetaEl?.classList.remove("visible");
    } else if (mode === "edit") {
      const idToEdit = targetId !== null ? targetId : selectedId;
      const currentItem = qaData.find(q => q.id === idToEdit);
      if (!currentItem) {
        showToast("수정할 질문을 먼저 선택해 주세요.");
        return;
      }
      editingTargetId = currentItem.id;
      $("modalTitle").textContent = "질문 및 답변 수정";
      prodInput.value = currentItem.product || "공통";
      catInput.value = currentItem.category;
      qInput.value = currentItem.question;
      tagsInput.value = (currentItem.tags || []).join(", ");
      aInput.value = currentItem.answer;
      updateModalCopyMetaUI(currentItem.copyCount || 0);
      copyMetaEl?.classList.add("visible");
    }

    modalEl.classList.add("open");
    qInput.focus();
  }

  