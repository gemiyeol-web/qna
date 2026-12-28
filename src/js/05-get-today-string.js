function getTodayString() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  function downloadBlob(content, mimeType, fileName) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function triggerFileInput(inputId) {
    const el = $(inputId);
    if (el) {
      el.value = "";
      el.click();
    }
  }

  {{shared:toast.js}}


  function saveToStorage() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(qaData));
      localStorage.setItem(CATEGORY_STORAGE_KEY, JSON.stringify(categoriesData));
      localStorage.setItem(PRODUCT_STORAGE_KEY, JSON.stringify(productsData));
      localStorage.setItem(PRODUCT_COLOR_STORAGE_KEY, JSON.stringify(productColorsData));
    } catch (e) {}
    updateBadges();
  }

  function refreshAllViews() {
    saveToStorage();
    renderProductsUI();
    renderCategories();
    renderPopularTags();
    syncSelectedConsultQuestion();
    renderManageTable();
    updateFilterResetButtons();
  }

  function ensureCategoryExists(catName) {
    const trimmed = String(catName || "").trim();
    if (trimmed && !categoriesData.includes(trimmed)) {
      categoriesData.push(trimmed);
    }
  }

  function ensureProductExists(prodName, customColorHex = null) {
    const trimmed = String(prodName || "").trim();
    if (!trimmed || trimmed === "전체") return;
    if (trimmed !== "공통" && !productsData.includes(trimmed)) {
      productsData.push(trimmed);
    }
    if (customColorHex && parseColorStringToHex(customColorHex)) {
      productColorsData[trimmed] = parseColorStringToHex(customColorHex);
    } else if (!productColorsData[trimmed]) {
      productColorsData[trimmed] = BASE_DEFAULT_PRODUCT_COLORS[trimmed] || pickNextAutoColor(productColorsData);
    }
  }

  function updateBadges() {
    $("totalCountBadge1").textContent = qaData.length;
    $("careStars").textContent = qaData.filter(item => item.isFavorite).length.toLocaleString() + "건";
    $("careCopies").textContent = qaData.reduce((sum, item) => sum + (Number(item.copyCount) || 0), 0).toLocaleString() + "회";
    if ($("tileSubProducts")) {
      $("tileSubProducts").textContent = `현재 ${productsData.length}개 제품 카테고리 (색상 자동·RGB 지정)`;
    }
    if ($("tileSubCategories")) {
      $("tileSubCategories").textContent = `현재 ${categoriesData.length}개 문의 카테고리 설정됨`;
    }
  }

  function switchView(viewName) {
    activeView = viewName;
    $("careTitle").textContent = {consult:"상담 조회", manage:"질문 관리", storage:"설정"}[viewName];
    $("careAdd").hidden = viewName !== "manage";
    document.querySelector(".care-keys").hidden = viewName !== "consult";
    if (innerWidth < 750) document.documentElement.classList.add("care-mini");
    $("careFold").setAttribute("aria-expanded", String(!document.documentElement.classList.contains("care-mini")));
    window.scrollTo(0, 0);
    const views = ["consult", "manage", "storage"];
    views.forEach(v => {
      const cap = v.charAt(0).toUpperCase() + v.slice(1);
      $(`tabBtn${cap}`).classList.toggle("active", v === viewName);
      $(`view${cap}`).classList.toggle("active", v === viewName);
    });

    if (viewName === "manage") {
      renderProductsUI();
      renderCategories();
      renderManageTable();
    } else if (viewName === "consult") {
      renderProductsUI();
      renderCategories();
      renderPopularTags();
      syncSelectedConsultQuestion();
    } else if (viewName === "storage") {
      updateBadges();
    }
    updateFilterResetButtons();
  }

  // [v2.6] 필터 활성화 여부 판별 및 초기화 버튼 상태 동기화
  function hasActiveConsultFilter() {
    return (
      currentProduct !== "전체" ||
      currentCategory !== "전체" ||
      filterFavoriteOnly ||
      searchInputEl.value.trim() !== ""
    );
  }

  function hasActiveManageFilter() {
    const prodVal = $("manageProductFilter")?.value || "전체";
    const catVal = $("manageCategoryFilter")?.value || "전체";
    const kw = (manageSearchInputEl?.value || "").trim();
    return prodVal !== "전체" || catVal !== "전체" || kw !== "";
  }

  function updateFilterResetButtons() {
    const consultBtn = $("consultResetFilterBtn");
    if (consultBtn) {
      const active = hasActiveConsultFilter();
      consultBtn.classList.toggle("active", active);
      consultBtn.disabled = !active;
    }
    const manageBtn = $("manageResetFilterBtn");
    if (manageBtn) {
      const active = hasActiveManageFilter();
      manageBtn.classList.toggle("active", active);
      manageBtn.disabled = !active;
    }
  }

  function onManageFilterChange() {
    renderManageTable();
    updateFilterResetButtons();
  }

  // [v2.6] 상담 탭 필터 일괄 초기화 + 검색창 자동 포커스
  function resetConsultFilters(silent = false) {
    const wasActive = hasActiveConsultFilter();
    currentProduct = "전체";
    currentCategory = "전체";
    filterFavoriteOnly = false;
    searchInputEl.value = "";
    $("clearSearchBtnConsult")?.classList.remove("visible");
    $("favOnlyBtn")?.classList.remove("active");

    renderProductsUI();
    renderCategories();
    renderPopularTags();
    syncSelectedConsultQuestion();
    updateFilterResetButtons();

    searchInputEl.focus();
    if (!silent && wasActive) {
      showToast("모든 필터와 검색어가 초기화되었습니다.");
    }
  }

  // [v2.6] 관리 탭 필터 일괄 초기화 (기존 체크박스 선택은 유지)
  function resetManageFilters(silent = false) {
    const wasActive = hasActiveManageFilter();
    if ($("manageProductFilter")) $("manageProductFilter").value = "전체";
    if ($("manageCategoryFilter")) $("manageCategoryFilter").value = "전체";
    if (manageSearchInputEl) manageSearchInputEl.value = "";
    $("clearSearchBtnManage")?.classList.remove("visible");

    renderManageTable();
    updateFilterResetButtons();
    manageSearchInputEl?.focus();

    if (!silent && wasActive) {
      showToast("관리 페이지 필터가 초기화되었습니다.");
    }
  }

  // [v2.6] 검색 결과 0건일 때 전체 제품·카테고리에서 현재 검색어 다시 검색
  