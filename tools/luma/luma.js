(() => {
  // ===== Colour Conversion & WCAG 2.2 Math =====
  function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function rgbToHex(r, g, b) {
    const h = (n) => clampByte(n).toString(16).padStart(2, "0").toUpperCase();
    return `#${h(r)}${h(g)}${h(b)}`;
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (d !== 0) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      else if (max === gn) h = ((bn - rn) / d + 2) / 6;
      else h = ((rn - gn) / d + 4) / 6;
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  }

  function formatRgb(c) {
    return `rgb(${clampByte(c.r)}, ${clampByte(c.g)}, ${clampByte(c.b)})`;
  }

  function formatHsl(c) {
    const hsl = rgbToHsl(c.r, c.g, c.b);
    return `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
  }

  function parseHex(raw) {
    const s = String(raw || "").trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(s)) {
      return {
        r: parseInt(s[0] + s[0], 16),
        g: parseInt(s[1] + s[1], 16),
        b: parseInt(s[2] + s[2], 16),
      };
    }
    if (/^[0-9a-f]{6}$/i.test(s)) {
      return {
        r: parseInt(s.slice(0, 2), 16),
        g: parseInt(s.slice(2, 4), 16),
        b: parseInt(s.slice(4, 6), 16),
      };
    }
    return null;
  }

  function parseRgb(raw) {
    const m = String(raw || "").trim().match(
      /^(?:rgba?\s*\(\s*)?(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)?$/i
    );
    if (!m) return null;
    const r = Number(m[1]);
    const g = Number(m[2]);
    const b = Number(m[3]);
    if (r > 255 || g > 255 || b > 255) return null;
    return { r, g, b };
  }

  // Official WCAG 2.2 relative luminance (sRGB linearization threshold: 0.04045)
  function linearizeChannel(byteVal) {
    const c = clampByte(byteVal) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function relativeLuminance(c) {
    return (
      0.2126 * linearizeChannel(c.r) +
      0.7152 * linearizeChannel(c.g) +
      0.0722 * linearizeChannel(c.b)
    );
  }

  function getContrastRatio(c1, c2) {
    const l1 = relativeLuminance(c1);
    const l2 = relativeLuminance(c2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  // Floor to 2 decimals so e.g. 4.499 never displays as 4.50:1 while failing 4.5:1
  function formatRatio(ratio) {
    return `${(Math.floor(ratio * 100 + 1e-9) / 100).toFixed(2)}:1`;
  }

  // ===== Roles & WCAG 2.2 Thresholds =====
  const ROLES = [
    { id: "heading", label: "Heading", kind: "fg", category: "large" },
    { id: "large-text", label: "Large text", kind: "fg", category: "large" },
    { id: "normal-text", label: "Normal text", kind: "fg", category: "normal" },
    { id: "background", label: "Background", kind: "bg", category: null },
    { id: "ui-element", label: "UI element", kind: "fg", category: "ui" },
    { id: "custom-fg", label: "Custom foreground", kind: "fg", category: "normal" },
    { id: "custom-bg", label: "Custom background", kind: "bg", category: null },
  ];

  const STANDARDS = {
    normal: { label: "Normal text", aa: 4.5, aaa: 7.0 },
    large: { label: "Large text", aa: 3.0, aaa: 4.5 },
    ui: { label: "UI element (SC 1.4.11)", aa: 3.0, aaa: null },
  };

  function getRoleObj(id) {
    return ROLES.find((r) => r.id === id) || ROLES[2];
  }

  function evaluateWcag(ratio, category) {
    const std = STANDARDS[category] || STANDARDS.normal;
    return {
      std,
      aaPass: ratio >= std.aa,
      aaaPass: std.aaa === null ? null : ratio >= std.aaa,
    };
  }

  // ===== Clipboard Helper =====
  async function copyText(text, btn, statusTarget) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    const orig = btn.textContent;
    btn.textContent = "Copied";
    btn.classList.add("is-copied");
    if (statusTarget) {
      statusTarget.textContent = `Copied ${text}`;
      statusTarget.classList.remove("is-error");
    }
    setTimeout(() => {
      btn.textContent = orig;
      btn.classList.remove("is-copied");
    }, 1100);
  }

  function renderCopyRows(container, color, statusTarget) {
    container.innerHTML = "";
    const entries = [
      { label: "HEX", text: rgbToHex(color.r, color.g, color.b) },
      { label: "RGB", text: formatRgb(color) },
      { label: "HSL", text: formatHsl(color) },
    ];
    for (const entry of entries) {
      const row = document.createElement("div");
      row.className = "cl-value-row";

      const span = document.createElement("span");
      span.className = "cl-value-text";
      span.textContent = entry.text;
      span.title = `${entry.label}: ${entry.text}`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cl-copy-btn";
      btn.textContent = "Copy";
      btn.setAttribute("aria-label", `Copy ${entry.label} ${entry.text}`);
      btn.addEventListener("click", () => copyText(entry.text, btn, statusTarget));

      row.append(span, btn);
      container.appendChild(row);
    }
  }

  // ===== Session-Only State =====
  const state = {
    activeTab: "image",
    imageUrl: null,
    samplerCanvas: null,
    samplerCtx: null,
    imgW: 0,
    imgH: 0,
    activePoint: 1,
    draggingPoint: null,
    points: {
      1: { r: 244, g: 244, b: 245, nx: 0.3, ny: 0.35, role: "normal-text", source: "Manual" },
      2: { r: 24, g: 24, b: 27, nx: 0.68, ny: 0.62, role: "background", source: "Manual" },
    },
    previewFilter: "all",
    previewScale: "standard",
    paletteNextId: 1,
    palette: [],
  };

  // ===== DOM References =====
  const tabBtnImage = document.getElementById("lm-tab-btn-image");
  const tabBtnPalette = document.getElementById("lm-tab-btn-palette");
  const panelImage = document.getElementById("lm-panel-image");
  const panelPalette = document.getElementById("lm-panel-palette");

  // Image checker elements
  const fileInput = document.getElementById("lm-file-input");
  const dropzone = document.getElementById("lm-dropzone");
  const canvasStage = document.getElementById("lm-canvas-stage");
  const imageWrap = document.getElementById("lm-image-wrap");
  const previewImg = document.getElementById("lm-preview-img");
  const imageMeta = document.getElementById("lm-image-meta");
  const changeBtn = document.getElementById("lm-change-btn");
  const clearBtn = document.getElementById("lm-clear-btn");

  const pin1 = document.getElementById("lm-pin-1");
  const pin2 = document.getElementById("lm-pin-2");
  const pinCore1 = document.getElementById("lm-pin-core-1");
  const pinCore2 = document.getElementById("lm-pin-core-2");

  // Inspector elements
  const standardMeta = document.getElementById("lm-standard-meta");
  const ratioValue = document.getElementById("lm-ratio-value");
  const pairSummary = document.getElementById("lm-pair-summary");
  const pairBg = document.getElementById("lm-pair-bg");
  const pairFg = document.getElementById("lm-pair-fg");
  const aaBox = document.getElementById("lm-aa-box");
  const aaBadge = document.getElementById("lm-aa-badge");
  const aaReq = document.getElementById("lm-aa-req");
  const aaaBox = document.getElementById("lm-aaa-box");
  const aaaBadge = document.getElementById("lm-aaa-badge");
  const aaaReq = document.getElementById("lm-aaa-req");
  const roleNote = document.getElementById("lm-role-note");

  const pointCard1 = document.getElementById("lm-point-card-1");
  const pointCard2 = document.getElementById("lm-point-card-2");
  const selectP1Btn = document.getElementById("lm-select-p1");
  const selectP2Btn = document.getElementById("lm-select-p2");
  const p1Source = document.getElementById("lm-p1-source");
  const p2Source = document.getElementById("lm-p2-source");
  const p1Swatch = document.getElementById("lm-p1-swatch");
  const p2Swatch = document.getElementById("lm-p2-swatch");
  const p1Role = document.getElementById("lm-p1-role");
  const p2Role = document.getElementById("lm-p2-role");
  const p1Hex = document.getElementById("lm-p1-hex");
  const p1Rgb = document.getElementById("lm-p1-rgb");
  const p2Hex = document.getElementById("lm-p2-hex");
  const p2Rgb = document.getElementById("lm-p2-rgb");
  const p1Info = document.getElementById("lm-p1-info");
  const p2Info = document.getElementById("lm-p2-info");
  const swapBtn = document.getElementById("lm-swap-btn");
  const statusEl = document.getElementById("lm-status");

  // Preview elements
  const previewFilters = document.getElementById("lm-preview-filters");
  const sizeScale = document.getElementById("lm-size-scale");
  const previewCanvas = document.getElementById("lm-preview-canvas");
  const tagLh = document.getElementById("lm-tag-lh");
  const tagSh = document.getElementById("lm-tag-sh");
  const tagP = document.getElementById("lm-tag-p");
  const tagSm = document.getElementById("lm-tag-sm");
  const pvSolidBtn = document.getElementById("lm-pv-solid-btn");
  const pvOutlineBtn = document.getElementById("lm-pv-outline-btn");

  // Palette checker elements
  const palCount = document.getElementById("lm-pal-count");
  const addHexInput = document.getElementById("lm-add-hex");
  const addRgbInput = document.getElementById("lm-add-rgb");
  const addBtn = document.getElementById("lm-add-btn");
  const palStatus = document.getElementById("lm-pal-status");
  const palList = document.getElementById("lm-pal-list");
  const pairSummaryMeta = document.getElementById("lm-pair-summary-meta");
  const palCategory = document.getElementById("lm-pal-category");
  const palFilter = document.getElementById("lm-pal-filter");
  const palSort = document.getElementById("lm-pal-sort");
  const pairTbody = document.getElementById("lm-pair-tbody");

  // ===== Helpers =====
  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", isError);
  }

  function setPalStatus(msg, isError = false) {
    palStatus.textContent = msg;
    palStatus.classList.toggle("is-error", isError);
  }

  function switchTab(tab) {
    state.activeTab = tab;
    const isImage = tab === "image";
    tabBtnImage.classList.toggle("active", isImage);
    tabBtnImage.setAttribute("aria-selected", String(isImage));
    tabBtnPalette.classList.toggle("active", !isImage);
    tabBtnPalette.setAttribute("aria-selected", String(!isImage));
    panelImage.hidden = !isImage;
    panelPalette.hidden = isImage;
  }

  function resolveComparison() {
    const p1 = state.points[1];
    const p2 = state.points[2];
    const r1 = getRoleObj(p1.role);
    const r2 = getRoleObj(p2.role);

    let fgId = 1;
    let bgId = 2;
    let category = "normal";
    let note = "";

    if (r1.kind === "fg" && r2.kind === "bg") {
      fgId = 1; bgId = 2; category = r1.category;
    } else if (r2.kind === "fg" && r1.kind === "bg") {
      fgId = 2; bgId = 1; category = r2.category;
    } else if (r1.kind === "fg" && r2.kind === "fg") {
      fgId = 1; bgId = 2; category = r1.category;
      note = "Both points are foreground roles. Comparing Point 1 over Point 2 using Point 1's standard.";
    } else {
      fgId = 1; bgId = 2; category = "normal";
      note = "Both points are background roles. Comparing Point 1 over Point 2 using Normal text thresholds.";
    }

    if (category === "large" && state.points[fgId].role === "heading") {
      note = note
        ? `${note} Headings below 18pt regular / 14pt bold require Normal text contrast (4.5:1 AA / 7:1 AAA).`
        : "Using Large text rules (18pt regular or 14pt bold). Smaller headings require 4.5:1 AA / 7:1 AAA.";
    }

    return {
      fgId,
      bgId,
      fg: state.points[fgId],
      bg: state.points[bgId],
      category,
      note,
    };
  }

  function applyGradeBox(box, badge, reqEl, stateKey, reqText) {
    box.classList.remove("is-pass", "is-fail", "is-na");
    badge.classList.remove("is-pass", "is-fail", "is-na");

    if (stateKey === "na") {
      box.classList.add("is-na");
      badge.classList.add("is-na");
      badge.textContent = "N/A";
    } else if (stateKey === "pass") {
      box.classList.add("is-pass");
      badge.classList.add("is-pass");
      badge.textContent = "PASS";
    } else {
      box.classList.add("is-fail");
      badge.classList.add("is-fail");
      badge.textContent = "FAIL";
    }
    reqEl.textContent = reqText;
  }

  function renderImageChecker(skipInputsFor = null) {
    const p1 = state.points[1];
    const p2 = state.points[2];
    const hex1 = rgbToHex(p1.r, p1.g, p1.b);
    const hex2 = rgbToHex(p2.r, p2.g, p2.b);

    // Pins
    pin1.style.left = `${p1.nx * 100}%`;
    pin1.style.top = `${p1.ny * 100}%`;
    pinCore1.style.backgroundColor = hex1;
    pin1.classList.toggle("is-active", state.activePoint === 1);

    pin2.style.left = `${p2.nx * 100}%`;
    pin2.style.top = `${p2.ny * 100}%`;
    pinCore2.style.backgroundColor = hex2;
    pin2.classList.toggle("is-active", state.activePoint === 2);

    // Point cards
    pointCard1.classList.toggle("is-active", state.activePoint === 1);
    pointCard2.classList.toggle("is-active", state.activePoint === 2);
    p1Source.textContent = p1.source;
    p2Source.textContent = p2.source;
    p1Swatch.style.backgroundColor = hex1;
    p2Swatch.style.backgroundColor = hex2;
    p1Role.value = p1.role;
    p2Role.value = p2.role;

    if (skipInputsFor !== "p1-hex" && document.activeElement !== p1Hex) {
      p1Hex.value = hex1;
    }
    if (skipInputsFor !== "p1-rgb" && document.activeElement !== p1Rgb) {
      p1Rgb.value = `${p1.r}, ${p1.g}, ${p1.b}`;
    }
    if (skipInputsFor !== "p2-hex" && document.activeElement !== p2Hex) {
      p2Hex.value = hex2;
    }
    if (skipInputsFor !== "p2-rgb" && document.activeElement !== p2Rgb) {
      p2Rgb.value = `${p2.r}, ${p2.g}, ${p2.b}`;
    }

    renderCopyRows(p1Info, p1, statusEl);
    renderCopyRows(p2Info, p2, statusEl);

    // Contrast calculation & badges
    const comp = resolveComparison();
    const ratio = getContrastRatio(comp.fg, comp.bg);
    const evalRes = evaluateWcag(ratio, comp.category);
    const fgHex = rgbToHex(comp.fg.r, comp.fg.g, comp.fg.b);
    const bgHex = rgbToHex(comp.bg.r, comp.bg.g, comp.bg.b);

    standardMeta.textContent = evalRes.std.label;
    ratioValue.textContent = formatRatio(ratio);
    pairSummary.textContent =
      `Point ${comp.fgId} (${getRoleObj(comp.fg.role).label}) on Point ${comp.bgId} (${getRoleObj(comp.bg.role).label})`;
    pairBg.style.backgroundColor = bgHex;
    pairFg.style.color = fgHex;

    applyGradeBox(
      aaBox,
      aaBadge,
      aaReq,
      evalRes.aaPass ? "pass" : "fail",
      `Requires ${evalRes.std.aa.toFixed(1)}:1`
    );

    if (evalRes.aaaPass === null) {
      applyGradeBox(aaaBox, aaaBadge, aaaReq, "na", "No AAA rule (SC 1.4.11)");
    } else {
      applyGradeBox(
        aaaBox,
        aaaBadge,
        aaaReq,
        evalRes.aaaPass ? "pass" : "fail",
        `Requires ${evalRes.std.aaa.toFixed(1)}:1`
      );
    }

    if (comp.note) {
      roleNote.hidden = false;
      roleNote.textContent = comp.note;
    } else {
      roleNote.hidden = true;
      roleNote.textContent = "";
    }

    // Live text preview
    previewCanvas.style.backgroundColor = bgHex;
    previewCanvas.style.color = fgHex;
    pvSolidBtn.style.backgroundColor = fgHex;
    pvSolidBtn.style.color = bgHex;
    pvSolidBtn.style.borderColor = fgHex;
    pvOutlineBtn.style.backgroundColor = "transparent";
    pvOutlineBtn.style.color = fgHex;
    pvOutlineBtn.style.borderColor = fgHex;
  }

  function updatePreviewScaleTags() {
    previewCanvas.classList.remove("scale-compact", "scale-standard", "scale-large");
    previewCanvas.classList.add(`scale-${state.previewScale}`);

    const labels = {
      compact: {
        lh: "Large heading · 20px (15pt)",
        sh: "Small heading · 16px (12pt) Bold",
        p: "Normal paragraph · 14px (10.5pt)",
        sm: "Small text · 12px (9pt)",
      },
      standard: {
        lh: "Large heading · 24px (18pt)",
        sh: "Small heading · 18.7px (14pt) Bold",
        p: "Normal paragraph · 16px (12pt)",
        sm: "Small text · 13px (9.75pt)",
      },
      large: {
        lh: "Large heading · 32px (24pt)",
        sh: "Small heading · 22px (16.5pt) Bold",
        p: "Normal paragraph · 18px (13.5pt)",
        sm: "Small text · 14px (10.5pt)",
      },
    };
    const chosen = labels[state.previewScale] || labels.standard;
    tagLh.textContent = chosen.lh;
    tagSh.textContent = chosen.sh;
    tagP.textContent = chosen.p;
    tagSm.textContent = chosen.sm;
  }

  function applyPreviewFilter() {
    const items = previewCanvas.querySelectorAll(".lm-preview-item");
    for (const item of items) {
      const elName = item.dataset.el;
      item.hidden = state.previewFilter !== "all" && elName !== state.previewFilter;
    }
  }

  // ===== Image Upload & Pixel Sampling =====
  function samplePointFromImage(pointId) {
    if (!state.samplerCtx || !state.imgW || !state.imgH) return;
    const p = state.points[pointId];
    const x = Math.max(0, Math.min(state.imgW - 1, Math.round(p.nx * (state.imgW - 1))));
    const y = Math.max(0, Math.min(state.imgH - 1, Math.round(p.ny * (state.imgH - 1))));
    const px = state.samplerCtx.getImageData(x, y, 1, 1).data;
    p.r = px[0];
    p.g = px[1];
    p.b = px[2];
    p.source = "Sampled";
  }

  function loadImageFile(file) {
    if (!file) return;
    const validMime = ["image/png", "image/jpeg", "image/webp"].includes(file.type);
    const validExt = /\.(png|jpe?g|webp)$/i.test(file.name || "");
    if (!validMime && !validExt) {
      setStatus("Please choose a PNG, JPG, JPEG, or WEBP image.", true);
      return;
    }

    if (state.imageUrl) {
      URL.revokeObjectURL(state.imageUrl);
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.imageUrl = url;
      state.imgW = img.naturalWidth;
      state.imgH = img.naturalHeight;

      const off = document.createElement("canvas");
      off.width = img.naturalWidth;
      off.height = img.naturalHeight;
      const ctx = off.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      state.samplerCanvas = off;
      state.samplerCtx = ctx;

      previewImg.src = url;
      dropzone.hidden = true;
      canvasStage.hidden = false;
      changeBtn.hidden = false;
      clearBtn.hidden = false;
      imageMeta.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;

      samplePointFromImage(1);
      samplePointFromImage(2);
      renderImageChecker();
      setStatus("Image loaded. Drag Point 1 or Point 2 to inspect contrast.");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("Could not load that image.", true);
    };
    img.src = url;
  }

  function movePinToPointer(pointId, clientX, clientY) {
    const rect = previewImg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    state.points[pointId].nx = nx;
    state.points[pointId].ny = ny;
    samplePointFromImage(pointId);
    renderImageChecker();
  }

  // ===== Populate Role Dropdowns =====
  for (const role of ROLES) {
    const o1 = document.createElement("option");
    o1.value = role.id;
    o1.textContent = role.label;
    p1Role.appendChild(o1);

    const o2 = document.createElement("option");
    o2.value = role.id;
    o2.textContent = role.label;
    p2Role.appendChild(o2);
  }

  // ===== Wire Up Image Checker Events =====
  tabBtnImage.addEventListener("click", () => switchTab("image"));
  tabBtnPalette.addEventListener("click", () => switchTab("palette"));

  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });
  changeBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files?.[0]) loadImageFile(fileInput.files[0]);
    fileInput.value = "";
  });

  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files?.[0]) loadImageFile(e.dataTransfer.files[0]);
  });

  clearBtn.addEventListener("click", () => {
    if (state.imageUrl) {
      URL.revokeObjectURL(state.imageUrl);
      state.imageUrl = null;
    }
    state.samplerCanvas = null;
    state.samplerCtx = null;
    state.imgW = 0;
    state.imgH = 0;
    previewImg.removeAttribute("src");
    dropzone.hidden = false;
    canvasStage.hidden = true;
    changeBtn.hidden = true;
    clearBtn.hidden = true;
    imageMeta.textContent = "PNG, JPG, JPEG, WEBP";
    state.points[1].source = "Manual";
    state.points[2].source = "Manual";
    renderImageChecker();
    setStatus("Image cleared. You can still enter HEX or RGB values manually.");
  });

  function startPinDrag(pointId, e) {
    e.preventDefault();
    e.stopPropagation();
    state.activePoint = pointId;
    state.draggingPoint = pointId;
    imageWrap.setPointerCapture(e.pointerId);
    renderImageChecker();
  }

  pin1.addEventListener("pointerdown", (e) => startPinDrag(1, e));
  pin2.addEventListener("pointerdown", (e) => startPinDrag(2, e));

  imageWrap.addEventListener("pointerdown", (e) => {
    if (!state.samplerCtx) return;
    if (e.target.closest(".lm-pin")) return;
    state.draggingPoint = state.activePoint;
    imageWrap.setPointerCapture(e.pointerId);
    movePinToPointer(state.activePoint, e.clientX, e.clientY);
  });

  imageWrap.addEventListener("pointermove", (e) => {
    if (!state.draggingPoint) return;
    movePinToPointer(state.draggingPoint, e.clientX, e.clientY);
  });

  function stopPinDrag() {
    state.draggingPoint = null;
  }
  imageWrap.addEventListener("pointerup", stopPinDrag);
  imageWrap.addEventListener("pointercancel", stopPinDrag);

  selectP1Btn.addEventListener("click", () => {
    state.activePoint = 1;
    renderImageChecker();
  });
  selectP2Btn.addEventListener("click", () => {
    state.activePoint = 2;
    renderImageChecker();
  });

  p1Role.addEventListener("change", () => {
    state.points[1].role = p1Role.value;
    renderImageChecker();
  });
  p2Role.addEventListener("change", () => {
    state.points[2].role = p2Role.value;
    renderImageChecker();
  });

  swapBtn.addEventListener("click", () => {
    const a = state.points[1];
    const b = state.points[2];
    const tmp = { r: a.r, g: a.g, b: a.b, nx: a.nx, ny: a.ny, source: a.source };
    a.r = b.r; a.g = b.g; a.b = b.b; a.nx = b.nx; a.ny = b.ny; a.source = b.source;
    b.r = tmp.r; b.g = tmp.g; b.b = tmp.b; b.nx = tmp.nx; b.ny = tmp.ny; b.source = tmp.source;
    renderImageChecker();
    setStatus("Swapped Point 1 and Point 2 colours.");
  });

  function wireManualInputs(pointId, hexEl, rgbEl, hexTag, rgbTag) {
    hexEl.addEventListener("input", () => {
      const parsed = parseHex(hexEl.value);
      if (!parsed) return;
      const p = state.points[pointId];
      p.r = parsed.r; p.g = parsed.g; p.b = parsed.b;
      p.source = "Manual";
      renderImageChecker(hexTag);
      rgbEl.value = `${parsed.r}, ${parsed.g}, ${parsed.b}`;
    });
    hexEl.addEventListener("blur", () => {
      const p = state.points[pointId];
      hexEl.value = rgbToHex(p.r, p.g, p.b);
    });

    rgbEl.addEventListener("input", () => {
      const parsed = parseRgb(rgbEl.value);
      if (!parsed) return;
      const p = state.points[pointId];
      p.r = parsed.r; p.g = parsed.g; p.b = parsed.b;
      p.source = "Manual";
      renderImageChecker(rgbTag);
      hexEl.value = rgbToHex(parsed.r, parsed.g, parsed.b);
    });
    rgbEl.addEventListener("blur", () => {
      const p = state.points[pointId];
      rgbEl.value = `${p.r}, ${p.g}, ${p.b}`;
    });
  }

  wireManualInputs(1, p1Hex, p1Rgb, "p1-hex", "p1-rgb");
  wireManualInputs(2, p2Hex, p2Rgb, "p2-hex", "p2-rgb");

  previewFilters.addEventListener("click", (e) => {
    const btn = e.target.closest(".lm-chip");
    if (!btn) return;
    state.previewFilter = btn.dataset.filter || "all";
    for (const chip of previewFilters.querySelectorAll(".lm-chip")) {
      chip.classList.toggle("active", chip === btn);
    }
    applyPreviewFilter();
  });

  sizeScale.addEventListener("change", () => {
    state.previewScale = sizeScale.value;
    updatePreviewScaleTags();
  });

  // ==================== PALETTE CHECKER ====================
  function makeStatusPill(stateKey) {
    const pill = document.createElement("span");
    pill.className = `lm-status-pill is-${stateKey}`;
    pill.textContent = stateKey === "pass" ? "PASS" : stateKey === "fail" ? "FAIL" : "N/A";
    return pill;
  }

  function renderPaletteList() {
    palList.innerHTML = "";
    const count = state.palette.length;
    palCount.textContent = `${count} ${count === 1 ? "colour" : "colours"}`;

    state.palette.forEach((col, idx) => {
      const row = document.createElement("div");
      row.className = "lm-pal-row";

      const swatch = document.createElement("span");
      swatch.className = "lm-pal-swatch";
      swatch.style.backgroundColor = rgbToHex(col.r, col.g, col.b);

      const label = document.createElement("span");
      label.className = "lm-pal-idx";
      label.textContent = `#${idx + 1}`;

      const hexField = document.createElement("input");
      hexField.type = "text";
      hexField.className = "text-input lm-pal-hex";
      hexField.value = rgbToHex(col.r, col.g, col.b);
      hexField.setAttribute("aria-label", `Colour ${idx + 1} HEX`);

      const rgbField = document.createElement("input");
      rgbField.type = "text";
      rgbField.className = "text-input lm-pal-rgb";
      rgbField.value = `${col.r}, ${col.g}, ${col.b}`;
      rgbField.setAttribute("aria-label", `Colour ${idx + 1} RGB`);

      const hslChip = document.createElement("span");
      hslChip.className = "lm-pal-hsl";
      hslChip.textContent = formatHsl(col);

      const copyHexBtn = document.createElement("button");
      copyHexBtn.type = "button";
      copyHexBtn.className = "cl-copy-btn";
      copyHexBtn.textContent = "Copy HEX";
      copyHexBtn.addEventListener("click", () => copyText(rgbToHex(col.r, col.g, col.b), copyHexBtn, palStatus));

      const copyRgbBtn = document.createElement("button");
      copyRgbBtn.type = "button";
      copyRgbBtn.className = "cl-copy-btn";
      copyRgbBtn.textContent = "Copy RGB";
      copyRgbBtn.addEventListener("click", () => copyText(formatRgb(col), copyRgbBtn, palStatus));

      const copyHslBtn = document.createElement("button");
      copyHslBtn.type = "button";
      copyHslBtn.className = "cl-copy-btn";
      copyHslBtn.textContent = "Copy HSL";
      copyHslBtn.addEventListener("click", () => copyText(formatHsl(col), copyHslBtn, palStatus));

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "btn lm-btn-compact lm-remove-btn";
      removeBtn.textContent = "Remove";
      removeBtn.disabled = state.palette.length <= 2;
      removeBtn.addEventListener("click", () => {
        state.palette = state.palette.filter((p) => p.id !== col.id);
        setPalStatus("Colour removed.");
        renderPaletteChecker();
      });

      hexField.addEventListener("input", () => {
        const parsed = parseHex(hexField.value);
        if (!parsed) return;
        col.r = parsed.r; col.g = parsed.g; col.b = parsed.b;
        swatch.style.backgroundColor = rgbToHex(col.r, col.g, col.b);
        rgbField.value = `${col.r}, ${col.g}, ${col.b}`;
        hslChip.textContent = formatHsl(col);
        renderPairTable();
      });
      hexField.addEventListener("blur", () => {
        hexField.value = rgbToHex(col.r, col.g, col.b);
      });

      rgbField.addEventListener("input", () => {
        const parsed = parseRgb(rgbField.value);
        if (!parsed) return;
        col.r = parsed.r; col.g = parsed.g; col.b = parsed.b;
        swatch.style.backgroundColor = rgbToHex(col.r, col.g, col.b);
        hexField.value = rgbToHex(col.r, col.g, col.b);
        hslChip.textContent = formatHsl(col);
        renderPairTable();
      });
      rgbField.addEventListener("blur", () => {
        rgbField.value = `${col.r}, ${col.g}, ${col.b}`;
      });

      const copies = document.createElement("div");
      copies.className = "lm-pal-copies";
      copies.append(copyHexBtn, copyRgbBtn, copyHslBtn);

      row.append(swatch, label, hexField, rgbField, hslChip, copies, removeBtn);
      palList.appendChild(row);
    });
  }

  function renderPairTable() {
    const category = palCategory.value;
    const isUi = category === "ui";

    const aaaOpt = palFilter.querySelector('option[value="aaa-pass"]');
    if (aaaOpt) aaaOpt.disabled = isUi;
    if (isUi && palFilter.value === "aaa-pass") {
      palFilter.value = "all";
    }

    const pairs = [];
    for (let i = 0; i < state.palette.length; i++) {
      for (let j = i + 1; j < state.palette.length; j++) {
        const a = state.palette[i];
        const b = state.palette[j];
        const ratio = getContrastRatio(a, b);
        const evalRes = evaluateWcag(ratio, category);
        pairs.push({ a, b, ratio, evalRes });
      }
    }

    const aaPassCount = pairs.filter((p) => p.evalRes.aaPass).length;
    const aaaPassCount = pairs.filter((p) => p.evalRes.aaaPass === true).length;
    pairSummaryMeta.textContent = isUi
      ? `${pairs.length} ${pairs.length === 1 ? "pair" : "pairs"} · ${aaPassCount} AA pass`
      : `${pairs.length} ${pairs.length === 1 ? "pair" : "pairs"} · ${aaPassCount} AA pass · ${aaaPassCount} AAA pass`;

    let filtered = pairs.slice();
    if (palFilter.value === "aa-pass") {
      filtered = filtered.filter((p) => p.evalRes.aaPass);
    } else if (palFilter.value === "aaa-pass") {
      filtered = filtered.filter((p) => p.evalRes.aaaPass === true);
    }

    if (palSort.value === "desc") {
      filtered.sort((x, y) => y.ratio - x.ratio);
    } else if (palSort.value === "asc") {
      filtered.sort((x, y) => x.ratio - y.ratio);
    }

    pairTbody.innerHTML = "";
    if (!filtered.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 6;
      td.className = "lm-empty-cell";
      td.textContent = "No colour pairs match this filter.";
      tr.appendChild(td);
      pairTbody.appendChild(tr);
      return;
    }

    for (const pair of filtered) {
      const hexA = rgbToHex(pair.a.r, pair.a.g, pair.a.b);
      const hexB = rgbToHex(pair.b.r, pair.b.g, pair.b.b);
      const tr = document.createElement("tr");
      if (pair.evalRes.aaPass) tr.classList.add("is-passing-row");

      const makeColorCell = (hex, col) => {
        const td = document.createElement("td");
        const wrap = document.createElement("div");
        wrap.className = "lm-tbl-color";
        const sw = document.createElement("span");
        sw.className = "lm-tbl-swatch";
        sw.style.backgroundColor = hex;
        const meta = document.createElement("div");
        const hx = document.createElement("div");
        hx.className = "lm-tbl-hex";
        hx.textContent = hex;
        const rg = document.createElement("div");
        rg.className = "lm-tbl-rgb";
        rg.textContent = formatRgb(col);
        meta.append(hx, rg);
        wrap.append(sw, meta);
        td.appendChild(wrap);
        return td;
      };

      const tdSample = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = "lm-sample-chip";
      pill.style.backgroundColor = hexB;
      pill.style.color = hexA;
      pill.textContent = "Aa";
      tdSample.appendChild(pill);

      const tdRatio = document.createElement("td");
      tdRatio.className = "lm-tbl-ratio";
      tdRatio.textContent = formatRatio(pair.ratio);

      const tdAa = document.createElement("td");
      tdAa.appendChild(makeStatusPill(pair.evalRes.aaPass ? "pass" : "fail"));

      const tdAaa = document.createElement("td");
      const aaaKey = pair.evalRes.aaaPass === null ? "na" : pair.evalRes.aaaPass ? "pass" : "fail";
      tdAaa.appendChild(makeStatusPill(aaaKey));

      tr.append(makeColorCell(hexA, pair.a), makeColorCell(hexB, pair.b), tdSample, tdRatio, tdAa, tdAaa);
      pairTbody.appendChild(tr);
    }
  }

  function renderPaletteChecker() {
    renderPaletteList();
    renderPairTable();
  }

  function addPaletteColour() {
    const hexRaw = addHexInput.value.trim();
    const rgbRaw = addRgbInput.value.trim();
    let parsed = null;

    if (hexRaw) {
      parsed = parseHex(hexRaw);
      if (!parsed) {
        setPalStatus("Enter a valid HEX colour (e.g. #2563EB or #26E).", true);
        return;
      }
    } else if (rgbRaw) {
      parsed = parseRgb(rgbRaw);
      if (!parsed) {
        setPalStatus("Enter a valid RGB colour (e.g. 37, 99, 235).", true);
        return;
      }
    } else {
      setPalStatus("Enter a HEX or RGB value to add a colour.", true);
      return;
    }

    state.palette.push({ id: state.paletteNextId++, r: parsed.r, g: parsed.g, b: parsed.b });
    addHexInput.value = "";
    addRgbInput.value = "";
    setPalStatus(`Added ${rgbToHex(parsed.r, parsed.g, parsed.b)}.`);
    renderPaletteChecker();
  }

  addBtn.addEventListener("click", addPaletteColour);
  addHexInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPaletteColour();
  });
  addRgbInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") addPaletteColour();
  });

  palCategory.addEventListener("change", renderPairTable);
  palFilter.addEventListener("change", renderPairTable);
  palSort.addEventListener("change", renderPairTable);

  // ===== Initialize Default State =====
  state.palette = [
    { id: state.paletteNextId++, r: 24, g: 24, b: 27 },     // #18181B
    { id: state.paletteNextId++, r: 244, g: 244, b: 245 },  // #F4F4F5
    { id: state.paletteNextId++, r: 37, g: 99, b: 235 },    // #2563EB
    { id: state.paletteNextId++, r: 245, g: 158, b: 11 },   // #F59E0B
  ];

  updatePreviewScaleTags();
  applyPreviewFilter();
  renderImageChecker();
  renderPaletteChecker();
  setStatus("Upload an image or edit HEX/RGB values manually.");
})();
