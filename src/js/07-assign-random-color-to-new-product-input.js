function assignRandomColorToNewProductInput() {
    const randomHex = AUTO_COLOR_PALETTE[Math.floor(Math.random() * AUTO_COLOR_PALETTE.length)];
    const picker = $("modalNewProductPicker");
    const rgbInput = $("modalNewProductRgb");
    if (picker) picker.value = randomHex;
    if (rgbInput) rgbInput.value = formatHexToRgbText(randomHex);
  }

  function prepareNextAutoColorInModal() {
    const nextHex = pickNextAutoColor(productColorsData);
    const picker = $("modalNewProductPicker");
    const rgbInput = $("modalNewProductRgb");
    if (picker) picker.value = nextHex;
    if (rgbInput) rgbInput.value = formatHexToRgbText(nextHex);
  }

  // 제품 카테고리 추가·수정·삭제·색상 변경 로직
  function addProductByName(rawName, rawColorInput = "") {
    const name = String(rawName || "").trim();
    if (!name) {
      showToast("추가할 제품 카테고리 이름을 입력해 주세요.");
      return false;
    }
    if (name === "전체" || name === "공통") {
      showToast(`'${name}'은(는) 기본 구분값이므로 별도 추가할 필요가 없습니다.`);
      return false;
    }
    if (productsData.includes(name)) {
      showToast("이미 등록되어 있는 제품 카테고리입니다.");
      return false;
    }
    const chosenHex = parseColorStringToHex(rawColorInput) || pickNextAutoColor(productColorsData);
    productsData.push(name);
    productColorsData[name] = chosenHex;
    saveToStorage();
    renderProductsUI();
    renderProductModalList();
    prepareNextAutoColorInModal();
    showToast(`'${name}' 제품 카테고리와 색상이 추가되었습니다.`);
    return true;
  }

  function addProductFromModal() {
    const input = $("modalNewProductInput");
    const rgbInput = $("modalNewProductRgb");
    const picker = $("modalNewProductPicker");
    const colorVal = (rgbInput && rgbInput.value.trim()) ? rgbInput.value.trim() : (picker ? picker.value : "");
    if (input && addProductByName(input.value, colorVal)) {
      input.value = "";
      input.focus();
    }
  }

  function openProductManagerModal(focusProd = null) {
    editingProductName = focusProd || null;
    const input = $("modalNewProductInput");
    if (input) input.value = "";
    prepareNextAutoColorInModal();
    renderProductModalList();
    productManagerModalEl.classList.add("open");
    if (focusProd) {
      $("prodEditInputActive")?.focus();
    } else {
      input?.focus();
    }
  }

  function closeProductManagerModal() {
    editingProductName = null;
    productManagerModalEl.classList.remove("open");
  }

  function updateProductColorDirect(prodName, rawColorStr) {
    const hex = parseColorStringToHex(rawColorStr);
    if (!hex) {
      showToast("올바른 RGB 값(예: 234, 88, 12) 또는 #HEX 코드를 입력해 주세요.");
      renderProductModalList();
      return;
    }
    if (getProductHexColor(prodName).toLowerCase() === hex.toLowerCase()) {
      return;
    }
    productColorsData[prodName] = hex;
    refreshAllViews();
    renderProductModalList();
    showToast(`'${prodName}' 색상이 ${formatHexToRgbText(hex)}로 변경되었습니다.`);
  }

  function randomizeSingleProductColor(prodName) {
    const currentHex = getProductHexColor(prodName);
    const candidates = AUTO_COLOR_PALETTE.filter(c => c.toLowerCase() !== currentHex.toLowerCase());
    const nextHex = candidates[Math.floor(Math.random() * candidates.length)] || pickNextAutoColor(productColorsData);
    productColorsData[prodName] = nextHex;
    refreshAllViews();
    renderProductModalList();
    showToast(`'${prodName}'에 새로운 색상이 자동 배정되었습니다.`);
  }

  function startEditProductInModal(prodName) {
    editingProductName = prodName;
    renderProductModalList();
    $("prodEditInputActive")?.focus();
  }

  function cancelEditProductInModal() {
    editingProductName = null;
    renderProductModalList();
  }

  function saveEditProductInModal(oldName) {
    const editInput = $("prodEditInputActive");
    if (!editInput) return;
    const newName = editInput.value.trim();
    if (!newName) {
      showToast("변경할 제품 카테고리 이름을 입력해 주세요.");
      return;
    }
    if (newName === "전체" || newName === "공통") {
      showToast(`'${newName}'은(는) 제품 카테고리 이름으로 사용할 수 없습니다.`);
      return;
    }
    if (newName !== oldName && productsData.includes(newName)) {
      showToast("이미 존재하는 제품 카테고리 이름입니다.");
      return;
    }

    const idx = productsData.indexOf(oldName);
    if (idx !== -1) productsData[idx] = newName;

    if (productColorsData[oldName]) {
      productColorsData[newName] = productColorsData[oldName];
      if (oldName !== newName) delete productColorsData[oldName];
    }

    let updatedQCount = 0;
    qaData = qaData.map(item => {
      if ((item.product || "공통") === oldName) {
        updatedQCount++;
        return { ...item, product: newName };
      }
      return item;
    });

    if (currentProduct === oldName) currentProduct = newName;
    editingProductName = null;
    refreshAllViews();
    renderProductModalList();
    showToast(`제품 카테고리가 '${newName}'(으)로 수정되었습니다. (질문 ${updatedQCount}건 자동 반영)`);
  }

  function deleteProduct(prodName) {
    const affectedCount = qaData.filter(q => (q.product || "공통") === prodName).length;
    const msg = affectedCount > 0
      ? `'${prodName}' 제품 카테고리를 삭제하시겠습니까?\n해당 제품 카테고리로 지정된 질문 ${affectedCount}건은 삭제되지 않고 '공통'으로 안전하게 이동됩니다.`
      : `'${prodName}' 제품 카테고리를 목록에서 삭제하시겠습니까?`;

    openConfirmModal("제품 카테고리 삭제", msg, "삭제하기", () => {
      productsData = productsData.filter(p => p !== prodName);
      if (affectedCount > 0) {
        qaData = qaData.map(item => (item.product || "공통") === prodName ? { ...item, product: "공통" } : item);
      }
      if (currentProduct === prodName) currentProduct = "전체";
      refreshAllViews();
      renderProductModalList();
      showToast(`'${prodName}' 제품 카테고리가 삭제되었습니다.`);
    });
  }

  function renderProductModalList() {
    const listEl = $("productModalList");
    if (!listEl) return;
    const countMap = getProductCountMap();
    const allItems = ["공통", ...productsData];

    listEl.innerHTML = allItems.map(prod => {
      const count = countMap[prod] || 0;
      const hex = getProductHexColor(prod);
      const rgbText = formatHexToRgbText(hex);
      const isCommon = prod === "공통";

      if (editingProductName === prod && !isCommon) {
        return `
          <div class="cat-modal-item" style="background: var(--primary-light);">
            <input
              type="text"
              id="prodEditInputActive"
              class="inline-input"
              style="flex:1; min-width:160px;"
              value="${escapeHtml(prod)}"
              data-old="${escapeHtml(prod)}"
              onkeydown="if(event.key==='Enter'){ event.preventDefault(); saveEditProductInModal(this.dataset.old); }"
            >
            <div style="display:flex; gap:6px;">
              <button class="btn btn-primary btn-sm" data-old="${escapeHtml(prod)}" onclick="saveEditProductInModal(this.dataset.old)">저장</button>
              <button class="btn btn-outline btn-sm" onclick="cancelEditProductInModal()">취소</button>
            </div>
          </div>
        `;
      }

      return `
        <div class="cat-modal-item">
          <div style="display:flex; align-items:center; gap:8px; min-width:150px;">
            <span class="q-product-badge" style="${getProductBadgeStyle(prod, false)} font-size:0.8rem; padding:3px 10px;">${escapeHtml(prod)}</span>
            <span style="font-size:0.76rem; color:var(--muted); font-weight:600;">${count}건</span>
          </div>
          <div class="color-picker-wrap">
            <input
              type="color"
              class="color-swatch-input"
              value="${escapeHtml(hex)}"
              data-prod="${escapeHtml(prod)}"
              onchange="updateProductColorDirect(this.dataset.prod, this.value)"
              title="클릭하여 색상 선택"
            >
            <input
              type="text"
              class="rgb-text-input"
              value="${escapeHtml(rgbText)}"
              data-prod="${escapeHtml(prod)}"
              placeholder="rgb(234, 88, 12)"
              onkeydown="if(event.key==='Enter'){ event.preventDefault(); updateProductColorDirect(this.dataset.prod, this.value); }"
              onblur="updateProductColorDirect(this.dataset.prod, this.value)"
              title="RGB(r, g, b) 또는 #HEX 직접 입력 후 엔터"
            >
            <button type="button" class="btn btn-outline btn-sm" data-prod="${escapeHtml(prod)}" onclick="randomizeSingleProductColor(this.dataset.prod)" title="다른 색상 자동 배정">🎲</button>
            ${!isCommon ? `
              <button class="btn btn-outline btn-sm" data-prod="${escapeHtml(prod)}" onclick="startEditProductInModal(this.dataset.prod)">이름 수정</button>
              <button class="btn btn-danger btn-sm" data-prod="${escapeHtml(prod)}" onclick="deleteProduct(this.dataset.prod)">삭제</button>
            ` : `<span style="font-size:0.75rem; color:var(--muted); padding:0 4px;">기본 분류</span>`}
          </div>
        </div>
      `;
    }).join("");
  }

  // 설정 탭 모달 열기/닫기 제어
  function openExcelManagerModal() { excelManagerModalEl.classList.add("open"); }
  function closeExcelManagerModal() { excelManagerModalEl.classList.remove("open"); }
  function openBackupManagerModal() { backupManagerModalEl.classList.add("open"); }
  function closeBackupManagerModal() { backupManagerModalEl.classList.remove("open"); }
  function openHtmlSaveModal() { htmlSaveModalEl.classList.add("open"); }
  function closeHtmlSaveModal() { htmlSaveModalEl.classList.remove("open"); }

  // 카테고리 집계 및 렌더링
  function getCategoryCountMap(filterByCurrentProduct = false) {
    const map = {};
    qaData.forEach(item => {
      const c = String(item.category || "").trim();
      if (c && !categoriesData.includes(c)) categoriesData.push(c);
      if (filterByCurrentProduct && currentProduct !== "전체" && (item.product || "공통") !== currentProduct) {
        return;
      }
      if (c) map[c] = (map[c] || 0) + 1;
    });
    return map;
  }

  function renderCategories() {
    const filteredCountMap = getCategoryCountMap(true);
    const categoriesWithAll = ["전체", ...categoriesData];
    if (!categoriesWithAll.includes(currentCategory)) currentCategory = "전체";

    const totalForProduct = currentProduct === "전체"
      ? qaData.length
      : qaData.filter(q => (q.product || "공통") === currentProduct).length;

    categoryTabsEl.innerHTML = '<select aria-label="문의 유형" onchange="setCategory(this.value)">' + categoriesWithAll.map(cat => {
      const count = cat === "전체" ? totalForProduct : (filteredCountMap[cat] || 0);
      return `<option value="${escapeHtml(cat)}" ${cat===currentCategory?'selected':''}>${cat==="전체"?"전체 문의 유형":escapeHtml(cat)} (${count})</option>`;
    }).join("") + "</select>";

    const datalistEl = $("categoryOptions");
    if (datalistEl) {
      datalistEl.innerHTML = categoriesData.map(cat => `<option value="${escapeHtml(cat)}"></option>`).join("");
    }

    renderManageCategoryOptions(categoriesWithAll);
    updateBadges();
  }

  