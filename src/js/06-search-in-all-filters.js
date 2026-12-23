function searchInAllFilters() {
    currentProduct = "전체";
    currentCategory = "전체";
    filterFavoriteOnly = false;
    $("favOnlyBtn")?.classList.remove("active");

    renderProductsUI();
    renderCategories();
    renderPopularTags();
    syncSelectedConsultQuestion();
    updateFilterResetButtons();
    showToast("전체 제품·카테고리 범위로 검색을 확장했습니다.");
  }

  // [v2.6] 즐겨찾기 토글 및 정렬 제어
  function toggleFavorite(id, event) {
    if (event) event.stopPropagation();
    const idx = qaData.findIndex(q => q.id === id);
    if (idx === -1) return;
    qaData[idx].isFavorite = !qaData[idx].isFavorite;
    saveToStorage();
    syncSelectedConsultQuestion();
    renderManageTable();
    showToast(qaData[idx].isFavorite ? "⭐ 즐겨찾기에 고정되었습니다." : "즐겨찾기가 해제되었습니다.");
  }

  function toggleCurrentFavorite() {
    if (!selectedId) return;
    toggleFavorite(selectedId);
  }

  function toggleFavoriteOnlyFilter() {
    filterFavoriteOnly = !filterFavoriteOnly;
    $("favOnlyBtn")?.classList.toggle("active", filterFavoriteOnly);
    syncSelectedConsultQuestion();
    updateFilterResetButtons();
  }

  function setConsultSort(mode) {
    consultSortMode = mode || "fav_default";
    renderQuestions();
  }

  // 인기 해시태그 집계
  function getTagCountMap() {
    const map = {};
    qaData.forEach(item => {
      const itemProd = item.product || "공통";
      const matchProd = currentProduct === "전체" || itemProd === currentProduct;
      const matchCat = currentCategory === "전체" || item.category === currentCategory;
      if (!matchProd || !matchCat) return;
      (item.tags || []).forEach(tag => {
        map[tag] = (map[tag] || 0) + 1;
      });
    });
    return map;
  }

  function toggleTagsExpand() {
    isTagsExpanded = !isTagsExpanded;
    renderPopularTags();
  }

  function renderPopularTags() {
    const barEl = $("popularTagsBar");
    if (!barEl) return;
    const tagMap = getTagCountMap();
    const sortedTags = Object.entries(tagMap).sort((a, b) => b[1] - a[1]);

    if (sortedTags.length === 0) {
      barEl.classList.remove("visible", "expanded");
      barEl.innerHTML = "";
      return;
    }

    const activeTagQueries = new Set(
      searchInputEl.value
        .replace(/＃/g, "#")
        .replace(/#\s+/g, "#")
        .trim()
        .split(/[\s,]+/)
        .filter(t => t.startsWith("#"))
        .map(t => t.replace(/^#+/, "").toLowerCase().normalize("NFC"))
        .filter(Boolean)
    );

    barEl.classList.add("visible");
    barEl.classList.toggle("expanded", isTagsExpanded);

    barEl.innerHTML = `
      <div class="popular-tags-left" id="popularTagsLeft">
        <span class="popular-tags-label">#인기태그</span>
        ${sortedTags.map(([tag, count]) => {
          const isActive = activeTagQueries.has(tag.toLowerCase().normalize("NFC"));
          return `
            <button type="button" class="hashtag-badge ${isActive ? 'active' : ''}" data-tag="${escapeHtml(tag)}" onclick="filterByTag(this.dataset.tag, 'consult')">
              #${escapeHtml(tag)} <span style="opacity:0.75;font-weight:500;">(${count})</span>
            </button>
          `;
        }).join("")}
      </div>
      <button type="button" class="tag-expand-btn" id="tagExpandBtn" onclick="toggleTagsExpand()" style="display:none;"></button>
    `;

    requestAnimationFrame(layoutSidebarTags);
  }

  function layoutSidebarTags() {
    const barEl = $("popularTagsBar");
    const leftEl = $("popularTagsLeft");
    const btnEl = $("tagExpandBtn");
    if (!barEl || !leftEl || !btnEl || !barEl.classList.contains("visible")) return;

    const badges = Array.from(leftEl.querySelectorAll(".hashtag-badge"));
    badges.forEach((b,i)=>b.style.display = isTagsExpanded || i<4 || b.classList.contains("active") ? "inline-flex":"none");
    btnEl.style.display = badges.length>4 ? "flex":"none";
    btnEl.textContent = isTagsExpanded ? "접기 ⌃" : "더보기 ＋";
  }

  function filterByTag(tag, mode = "consult") {
    const cleanTag = String(tag || "").replace(/＃/g, "#").trim().replace(/^#+/, "");
    if (!cleanTag) return;
    const ctx = getSearchContext(mode);
    const targetVal = `#${cleanTag}`;

    if (ctx.input.value.trim().toLowerCase() === targetVal.toLowerCase()) {
      ctx.input.value = "";
      ctx.clearBtn?.classList.remove("visible");
    } else {
      ctx.input.value = targetVal;
      ctx.clearBtn?.classList.add("visible");
    }
    if (mode === "consult") {
      renderPopularTags();
      syncSelectedConsultQuestion();
    } else {
      ctx.renderFn();
    }
    updateFilterResetButtons();
  }

  function getSearchContext(mode) {
    const isConsult = mode === "consult";
    return {
      input: isConsult ? searchInputEl : manageSearchInputEl,
      clearBtn: $(isConsult ? "clearSearchBtnConsult" : "clearSearchBtnManage"),
      renderFn: isConsult ? syncSelectedConsultQuestion : renderManageTable,
      toastText: isConsult ? "기존 검색어가 초기화되었습니다." : "관리 검색어가 초기화되었습니다."
    };
  }

  function handleSearchClick(mode) {
    const ctx = getSearchContext(mode);
    if (ctx.input.value.trim() !== "") {
      ctx.input.value = "";
      ctx.clearBtn?.classList.remove("visible");
      ctx.renderFn();
      if (mode === "consult") renderPopularTags();
      updateFilterResetButtons();
      showToast(ctx.toastText);
    }
  }

  function handleSearchInput(mode) {
    const ctx = getSearchContext(mode);
    ctx.clearBtn?.classList.toggle("visible", ctx.input.value.length > 0);
    ctx.renderFn();
    if (mode === "consult") renderPopularTags();
    updateFilterResetButtons();
  }

  function clearSearch(mode) {
    const ctx = getSearchContext(mode);
    ctx.input.value = "";
    ctx.clearBtn?.classList.remove("visible");
    ctx.renderFn();
    if (mode === "consult") renderPopularTags();
    updateFilterResetButtons();
    ctx.input.focus();
  }

  function matchesKeywordOrTag(item, rawKeyword, includeCategory = false) {
    if (!rawKeyword) return true;
    const normalized = String(rawKeyword)
      .replace(/＃/g, "#")
      .replace(/#\s+/g, "#")
      .trim()
      .toLowerCase()
      .normalize("NFC");
    if (!normalized) return true;

    const tokens = normalized.split(/[\s,]+/).filter(Boolean);
    if (tokens.length === 0) return true;

    const tags = parseTagsInput(item.tags).map(t => t.toLowerCase().normalize("NFC"));
    const qText = String(item.question || "").toLowerCase().normalize("NFC");
    const aText = String(item.answer || "").toLowerCase().normalize("NFC");
    const pText = String(item.product || "공통").toLowerCase().normalize("NFC");
    const cText = String(item.category || "").toLowerCase().normalize("NFC");

    return tokens.every(token => {
      if (token.startsWith("#")) {
        const tagQuery = token.replace(/^#+/, "");
        if (!tagQuery) return tags.length > 0;
        return tags.some(t => t.includes(tagQuery));
      }
      return (
        qText.includes(token) ||
        aText.includes(token) ||
        pText.includes(token) ||
        tags.some(t => t.includes(token)) ||
        (includeCategory && cText.includes(token))
      );
    });
  }

  // 제품 카테고리 집계 및 UI 렌더링
  function getProductCountMap() {
    const map = { "공통": 0 };
    qaData.forEach(item => {
      const p = String(item.product || "").trim() || "공통";
      if (p !== "공통" && !productsData.includes(p)) {
        productsData.push(p);
        ensureProductExists(p);
      }
      map[p] = (map[p] || 0) + 1;
    });
    return map;
  }

  function renderProductsUI() {
    const prodCountMap = getProductCountMap();
    const allProductChoices = ["전체", "공통", ...productsData];
    if (!allProductChoices.includes(currentProduct)) currentProduct = "전체";

    const consultSelect = $("consultProductSelect");
    if (consultSelect) {
      consultSelect.innerHTML = [
        `<option value="전체">전체 제품 카테고리 (${qaData.length})</option>`,
        `<option value="공통">공통·전제품 (${prodCountMap["공통"] || 0})</option>`,
        ...productsData.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)} (${prodCountMap[p] || 0})</option>`)
      ].join("");
      consultSelect.value = currentProduct;
      if (currentProduct !== "전체") {
        consultSelect.setAttribute("style", getProductBadgeStyle(currentProduct, false));
      } else {
        consultSelect.removeAttribute("style");
      }
    }

    const manageSelect = $("manageProductFilter");
    if (manageSelect) {
      const prevVal = manageSelect.value || "전체";
      manageSelect.innerHTML = [
        `<option value="전체">전체 제품 카테고리</option>`,
        `<option value="공통">공통·전제품 (${prodCountMap["공통"] || 0})</option>`,
        ...productsData.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)} (${prodCountMap[p] || 0})</option>`)
      ].join("");
      manageSelect.value = allProductChoices.includes(prevVal) ? prevVal : "전체";
    }

    const prodDatalist = $("productOptions");
    if (prodDatalist) {
      prodDatalist.innerHTML = ["공통", ...productsData].map(p => `<option value="${escapeHtml(p)}"></option>`).join("");
    }

    const quickChipsHtml = ["공통", ...productsData].map(p =>
      `<button type="button" class="quick-model-chip" style="${getProductBadgeStyle(p, false)}" data-prod="${escapeHtml(p)}" onclick="selectQuickModelInModal(this.dataset.prod)">${escapeHtml(p)}</button>`
    ).join("");
    if ($("modalQuickModelChips")) $("modalQuickModelChips").innerHTML = quickChipsHtml;

    const bulkChipsHtml = ["공통", ...productsData].map(p =>
      `<button type="button" class="quick-model-chip" style="${getProductBadgeStyle(p, false)}" data-prod="${escapeHtml(p)}" onclick="document.getElementById('bulkProductInput').value = this.dataset.prod">${escapeHtml(p)}</button>`
    ).join("");
    if ($("bulkQuickModelChips")) $("bulkQuickModelChips").innerHTML = bulkChipsHtml;

    updateBadges();
  }

  function selectQuickModelInModal(prodName) {
    const input = $("inputProduct");
    if (input) input.value = prodName;
  }

  function setProductFilter(prodName) {
    currentProduct = prodName || "전체";
    renderProductsUI();
    renderCategories();
    renderPopularTags();
    syncSelectedConsultQuestion();
    updateFilterResetButtons();
  }

  // 새 제품 추가 시 색상 동기화 및 자동 추천
  function syncNewProductColorFromPicker(hexVal) {
    const rgbInput = $("modalNewProductRgb");
    if (rgbInput) rgbInput.value = formatHexToRgbText(hexVal);
  }

  function syncNewProductColorFromText(textVal) {
    const parsedHex = parseColorStringToHex(textVal);
    const picker = $("modalNewProductPicker");
    if (parsedHex && picker) picker.value = parsedHex;
  }

  