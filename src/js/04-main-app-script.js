
  const STORAGE_KEY = "beurer_qa_dataset_v2_clean";
  const CATEGORY_STORAGE_KEY = "beurer_qa_categories_v2_clean";
  const PRODUCT_STORAGE_KEY = "beurer_qa_products_v23";
  const PRODUCT_COLOR_STORAGE_KEY = "beurer_qa_product_colors_v25";
  const LEGACY_PURGE_KEY = "beurer_qa_legacy_purged_v2";

  const BASE_DEFAULT_PRODUCTS = ["전기요", "전기담요", "히팅패드", "풋워머", "메디컬", "가습기", "전동칫솔"];

  const BASE_DEFAULT_PRODUCT_COLORS = {
    "공통": "#475569",
    "전기요": "#ea580c",
    "전기담요": "#9333ea",
    "히팅패드": "#e11d48",
    "풋워머": "#d97706",
    "메디컬": "#059669",
    "가습기": "#0284c7",
    "전동칫솔": "#4f46e5"
  };

  const AUTO_COLOR_PALETTE = [
    "#ea580c", "#9333ea", "#e11d48", "#d97706", "#059669",
    "#0284c7", "#4f46e5", "#0d9488", "#db2777", "#65a30d",
    "#7c3aed", "#c026d3", "#2563eb", "#ca8a04", "#dc2626"
  ];

  /* DEFAULT_QA_DATA_START */
  const defaultProducts = ["전기요", "전기담요", "히팅패드", "풋워머", "메디컬", "가습기", "전동칫솔"];
  const defaultProductColors = {
    "공통": "#475569",
    "전기요": "#ea580c",
    "전기담요": "#9333ea",
    "히팅패드": "#e11d48",
    "풋워머": "#d97706",
    "메디컬": "#059669",
    "가습기": "#0284c7",
    "전동칫솔": "#4f46e5"
  };
  const defaultCategories = [];
  const defaultQaData = [];
  /* DEFAULT_QA_DATA_END */

  const $ = id => document.getElementById(id);

  // 색상 변환 유틸리티
  function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
  }

  function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map(v => clampByte(v).toString(16).padStart(2, "0")).join("");
  }

  function hexToRgbObj(hex) {
    const clean = String(hex || "").trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      const r = parseInt(clean[0] + clean[0], 16);
      const g = parseInt(clean[1] + clean[1], 16);
      const b = parseInt(clean[2] + clean[2], 16);
      return { r, g, b };
    }
    if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      const r = parseInt(clean.slice(0, 2), 16);
      const g = parseInt(clean.slice(2, 4), 16);
      const b = parseInt(clean.slice(4, 6), 16);
      return { r, g, b };
    }
    return null;
  }

  function parseColorStringToHex(raw) {
    if (!raw) return null;
    const str = String(raw).trim();
    const hexMatch = hexToRgbObj(str);
    if (hexMatch) return rgbToHex(hexMatch.r, hexMatch.g, hexMatch.b);
    const nums = str.match(/\d+/g);
    if (nums && nums.length >= 3) {
      return rgbToHex(nums[0], nums[1], nums[2]);
    }
    return null;
  }

  function formatHexToRgbText(hex) {
    const rgb = hexToRgbObj(hex) || { r: 71, g: 85, b: 105 };
    return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  function pickNextAutoColor(existingColorMap) {
    const usedHexes = new Set(Object.values(existingColorMap || {}).map(c => String(c).toLowerCase()));
    for (const candidate of AUTO_COLOR_PALETTE) {
      if (!usedHexes.has(candidate.toLowerCase())) return candidate;
    }
    const count = usedHexes.size;
    const hue = (count * 137.508) % 360;
    return hslToHex(hue, 72, 44);
  }

  function hslToHex(h, s, l) {
    s /= 100;
    l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return rgbToHex(Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4)));
  }

  function getProductHexColor(prodName) {
    const key = String(prodName || "").trim() || "공통";
    if (productColorsData[key]) return productColorsData[key];
    if (BASE_DEFAULT_PRODUCT_COLORS[key]) {
      productColorsData[key] = BASE_DEFAULT_PRODUCT_COLORS[key];
      return productColorsData[key];
    }
    const autoHex = pickNextAutoColor(productColorsData);
    productColorsData[key] = autoHex;
    return autoHex;
  }

  function getProductBadgeStyle(prodName, isSelectedRow = false) {
    const hex = getProductHexColor(prodName);
    const rgb = hexToRgbObj(hex) || { r: 71, g: 85, b: 105 };
    if (isSelectedRow) {
      const ink = rgb.r * .299 + rgb.g * .587 + rgb.b * .114 > 148 ? "#172236" : "#fff";
      return `background: rgb(${rgb.r}, ${rgb.g}, ${rgb.b}); color: ${ink}; border-color: rgb(${rgb.r}, ${rgb.g}, ${rgb.b});`;
    }
    return `background: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.13); color: color-mix(in srgb, rgb(${rgb.r}, ${rgb.g}, ${rgb.b}) 54%, var(--text)); border-color: rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.34);`;
  }

  function parseTagsInput(raw) {
    if (!raw) return [];
    const tokens = (Array.isArray(raw) ? raw : [raw])
      .flatMap(entry => String(entry || "").replace(/＃/g, "#").split(/[,#\s]+/));
    const seen = new Set();
    const result = [];
    tokens.forEach(t => {
      const clean = String(t || "").trim().replace(/^#+/, "").normalize("NFC");
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        result.push(clean);
      }
    });
    return result;
  }

  function formatTagsString(tags) {
    return parseTagsInput(tags).map(t => `#${t}`).join(" ");
  }

  function normalizeQaItem(item, fallbackId = 1) {
    return {
      ...item,
      id: typeof item.id === "number" ? item.id : fallbackId,
      product: String(item.product || "").trim() || "공통",
      category: String(item.category || "").trim() || "기타",
      question: String(item.question || "").trim(),
      answer: String(item.answer || "").trim(),
      tags: parseTagsInput(item.tags),
      isFavorite: Boolean(item.isFavorite),
      copyCount: Math.max(0, Number(item.copyCount) || 0)
    };
  }

  (function purgeLegacyStorageOnce() {
    try {
      if (!localStorage.getItem(LEGACY_PURGE_KEY)) {
        ["beurer_qa_dataset", "beurer_qa_dataset_v1", "beurer_qa_dataset_v2", "beurer_qa_categories_v2"]
          .forEach(k => localStorage.removeItem(k));
        localStorage.setItem(LEGACY_PURGE_KEY, "1");
      }
    } catch (e) {}
  })();

  function loadDataFromStorage() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((item, idx) => normalizeQaItem(item, idx + 1));
        }
      }
    } catch (e) {}
    return defaultQaData.map((item, idx) => normalizeQaItem(item, idx + 1));
  }

  function loadCategoriesFromStorage(initialQaList) {
    let baseCats = [...defaultCategories];
    try {
      const saved = localStorage.getItem(CATEGORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          baseCats = parsed.map(c => String(c || "").trim()).filter(Boolean);
        }
      }
    } catch (e) {}
    initialQaList.forEach(item => {
      const c = String(item.category || "").trim();
      if (c && !baseCats.includes(c)) baseCats.push(c);
    });
    return baseCats;
  }

  function loadProductsFromStorage(initialQaList) {
    let baseProds = [...defaultProducts];
    try {
      const saved = localStorage.getItem(PRODUCT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          baseProds = parsed.map(p => String(p || "").trim()).filter(Boolean);
        }
      }
    } catch (e) {}
    if (baseProds.length === 0) {
      baseProds = [...BASE_DEFAULT_PRODUCTS];
    }
    initialQaList.forEach(item => {
      const p = String(item.product || "").trim();
      if (p && p !== "공통" && !baseProds.includes(p)) baseProds.push(p);
    });
    return baseProds;
  }

  function loadProductColorsFromStorage(productList) {
    let colorMap = { ...BASE_DEFAULT_PRODUCT_COLORS, ...(typeof defaultProductColors === "object" ? defaultProductColors : {}) };
    try {
      const saved = localStorage.getItem(PRODUCT_COLOR_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          Object.entries(parsed).forEach(([k, v]) => {
            const validHex = parseColorStringToHex(v);
            if (validHex) colorMap[k] = validHex;
          });
        }
      }
    } catch (e) {}
    if (!colorMap["공통"]) colorMap["공통"] = "#475569";
    productList.forEach(p => {
      if (!colorMap[p]) {
        colorMap[p] = BASE_DEFAULT_PRODUCT_COLORS[p] || pickNextAutoColor(colorMap);
      }
    });
    return colorMap;
  }

  let qaData = loadDataFromStorage();
  let categoriesData = loadCategoriesFromStorage(qaData);
  let productsData = loadProductsFromStorage(qaData);
  let productColorsData = loadProductColorsFromStorage(productsData);
  let activeView = "consult";
  let currentCategory = "전체";
  let currentProduct = "전체";
  let filterFavoriteOnly = false;
  let consultSortMode = "fav_default";
  let isTagsExpanded = false;
  let selectedId = qaData.length > 0 ? qaData[0].id : null;
  let modalMode = "add";
  let editingTargetId = null;
  let inlineEditingId = null;
  let editingCategoryName = null;
  let editingProductName = null;
  let selectedIds = new Set();
  let pendingImportData = null;
  let pendingImportCategories = null;
  let pendingImportProducts = null;
  let pendingImportProductColors = null;
  let pendingConfirmCallback = null;
  
  let copyBtnTimer = null;

  const categoryTabsEl = $("categoryTabs");
  const questionListEl = $("questionList");
  const searchInputEl = $("searchInput");
  const manageSearchInputEl = $("manageSearchInput");
  const modalEl = $("qaModal");
  const productManagerModalEl = $("productManagerModal");
  const categoryManagerModalEl = $("categoryManagerModal");
  const excelManagerModalEl = $("excelManagerModal");
  const backupManagerModalEl = $("backupManagerModal");
  const htmlSaveModalEl = $("htmlSaveModal");
  const importModalEl = $("importModal");
  const bulkProductModalEl = $("bulkProductModal");
  const bulkCategoryModalEl = $("bulkCategoryModal");
  const confirmModalEl = $("confirmModal");

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // 검색어 형광펜 하이라이트 HTML 생성 (XSS 안전, #태그 제외 일반 키워드 다중 하이라이트)
  function highlightText(text, rawKeyword) {
    const safeText = escapeHtml(text);
    const normalized = String(rawKeyword || "").replace(/＃/g, "#").replace(/#\s+/g, "#").trim();
    if (!normalized) return safeText;
    const plainKeywords = normalized
      .split(/[\s,]+/)
      .map(t => t.trim())
      .filter(t => t && !t.startsWith("#"));
    if (plainKeywords.length === 0) return safeText;
    try {
      const pattern = plainKeywords.map(escapeRegExp).join("|");
      const regex = new RegExp(`(${pattern})`, "gi");
      return safeText.replace(regex, `<mark class="search-highlight">$1</mark>`);
    } catch (e) {
      return safeText;
    }
  }

  