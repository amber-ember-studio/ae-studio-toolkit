// ===== AE Flux: Classic CSS/SVG Gradients & Draggable Oklab Gradient Mesh =====
(() => {
  // Mode & Header
  const modeClassicBtn = document.getElementById("fx-mode-classic-btn");
  const modeMeshBtn = document.getElementById("fx-mode-mesh-btn");
  const guidesBtn = document.getElementById("fx-guides-btn");
  const randomizeBtn = document.getElementById("fx-randomize-btn");

  // Stage & Readouts
  const previewStage = document.getElementById("fx-preview-stage");
  const previewFrame = document.getElementById("fx-preview-frame");
  const mainCanvas = document.getElementById("fx-canvas");
  const guideCanvas = document.getElementById("fx-guide-canvas");
  const stageHintEl = document.getElementById("fx-stage-hint");

  const cssBar = document.getElementById("fx-css-bar");
  const cssCodeEl = document.getElementById("fx-css-code");
  const copyCssBtn = document.getElementById("fx-copy-css-btn");

  const infoDimsEl = document.getElementById("fx-info-dims");
  const infoModeEl = document.getElementById("fx-info-mode");
  const infoExportEl = document.getElementById("fx-info-export");

  // Presets & Classic Controls
  const presetsGroup = document.getElementById("fx-presets-group");
  const classicGroup = document.getElementById("fx-classic-group");
  const classicTypeSelect = document.getElementById("fx-classic-type");
  const angleGroup = document.getElementById("fx-angle-group");
  const angleInput = document.getElementById("fx-angle");
  const angleValueEl = document.getElementById("fx-angle-value");
  const anglePresets = document.getElementById("fx-angle-presets");

  const centerGroup = document.getElementById("fx-center-group");
  const centerXInput = document.getElementById("fx-center-x");
  const centerXValueEl = document.getElementById("fx-center-x-value");
  const centerYInput = document.getElementById("fx-center-y");
  const centerYValueEl = document.getElementById("fx-center-y-value");

  const stopsListEl = document.getElementById("fx-stops-list");
  const addStopBtn = document.getElementById("fx-add-stop-btn");
  const reverseStopsBtn = document.getElementById("fx-reverse-stops-btn");

  // Mesh Controls
  const meshGroup = document.getElementById("fx-mesh-group");
  const meshRowsSelect = document.getElementById("fx-mesh-rows");
  const meshColsSelect = document.getElementById("fx-mesh-cols");
  const meshBlendInput = document.getElementById("fx-mesh-blend");
  const meshBlendValueEl = document.getElementById("fx-mesh-blend-value");
  const nodeLabelEl = document.getElementById("fx-node-label");
  const nodeColorInput = document.getElementById("fx-node-color");
  const nodeHexEl = document.getElementById("fx-node-hex");
  const resetGridBtn = document.getElementById("fx-reset-grid-btn");

  // Shared Texture & Export Controls
  const grainInput = document.getElementById("fx-grain");
  const grainValueEl = document.getElementById("fx-grain-value");
  const outWInput = document.getElementById("fx-out-w");
  const outHInput = document.getElementById("fx-out-h");
  const sizePresets = document.getElementById("fx-size-presets");
  const formatSelect = document.getElementById("fx-format");
  const formatHintEl = document.getElementById("fx-format-hint");
  const qualityGroup = document.getElementById("fx-quality-group");
  const qualityInput = document.getElementById("fx-quality");
  const qualityValueEl = document.getElementById("fx-quality-value");
  const downloadBtn = document.getElementById("fx-download-btn");
  const statusEl = document.getElementById("fx-status");

  // ===== Presets =====
  const CLASSIC_PRESETS = [
    {
      name: "Sunset",
      type: "linear",
      angle: 135,
      stops: [
        { color: "#ff5f6d", pos: 0 },
        { color: "#ffc371", pos: 100 },
      ],
    },
    {
      name: "Ocean",
      type: "linear",
      angle: 120,
      stops: [
        { color: "#0f2027", pos: 0 },
        { color: "#2c5364", pos: 50 },
        { color: "#4facfe", pos: 100 },
      ],
    },
    {
      name: "Aurora",
      type: "linear",
      angle: 135,
      stops: [
        { color: "#00c9ff", pos: 0 },
        { color: "#7b61ff", pos: 52 },
        { color: "#ff4ecd", pos: 100 },
      ],
    },
    {
      name: "Ember",
      type: "radial",
      centerX: 35,
      centerY: 35,
      stops: [
        { color: "#ffb347", pos: 0 },
        { color: "#ff5e3a", pos: 45 },
        { color: "#1c1218", pos: 100 },
      ],
    },
    {
      name: "Prism",
      type: "conic",
      angle: 45,
      centerX: 50,
      centerY: 50,
      stops: [
        { color: "#ff5f6d", pos: 0 },
        { color: "#ffc371", pos: 25 },
        { color: "#36d1dc", pos: 55 },
        { color: "#7b61ff", pos: 80 },
        { color: "#ff5f6d", pos: 100 },
      ],
    },
  ];

  const MESH_PRESETS = [
    {
      name: "Nebula",
      colors: ["#0d102b", "#2a2e8c", "#ff5e7e", "#1d4ed8", "#7b61ff", "#ffb86c", "#0f172a", "#06b6d4", "#ff7722"],
    },
    {
      name: "Citrus",
      colors: ["#ff6b6b", "#ffa94d", "#ffe066", "#f06595", "#fff3bf", "#a9e34b", "#e64980", "#ffd43b", "#63e6be"],
    },
    {
      name: "Arctic",
      colors: ["#0b132b", "#1c2541", "#3a506b", "#1d4e89", "#5bc0be", "#e0fbfc", "#0f172a", "#38bdf8", "#a5f3fc"],
    },
    {
      name: "Studio",
      colors: ["#1a1a1d", "#2d2d34", "#4a4e69", "#2f7cf6", "#ff7722", "#1f2937", "#111827", "#3b82f6", "#f59e0b"],
    },
  ];

  // ===== Constants & Default State =====
  const MAX_DIM = 8000;
  const MIN_DIM = 16;
  const NODE_HIT_PX = 14;
  const HANDLE_PAD = 18; // Allow nodes slightly outside preview borders

  let stopIdSeq = 1;
  let state = {
    mode: "classic", // "classic" | "mesh"
    classicType: "linear", // "linear" | "radial" | "conic"
    angle: 135,
    centerX: 50,
    centerY: 50,
    stops: [
      { id: stopIdSeq++, color: "#00c9ff", pos: 0 },
      { id: stopIdSeq++, color: "#7b61ff", pos: 52 },
      { id: stopIdSeq++, color: "#ff4ecd", pos: 100 },
    ],
    meshRows: 3,
    meshCols: 3,
    meshBlend: 50,
    meshNodes: [],
    selectedRow: 1,
    selectedCol: 1,
    showGuides: true,
    grain: 0,
    outW: 1920,
    outH: 1080,
    format: "image/png",
    quality: 92,
  };

  let meshBufferCanvas = document.createElement("canvas");
  let activeDrag = null; // null | { kind: "node", row, col } | { kind: "classic" }
  let renderRaf = 0;
  let saveTimer = null;
  let isRestoring = false;

  // ===== Helpers =====
  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function setStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
  }

  function isValidHex(str) {
    return /^#[0-9a-f]{6}$/i.test(String(str || ""));
  }

  function hexToRgb(hex) {
    const clean = isValidHex(hex) ? hex.slice(1) : "000000";
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }

  function randomHex() {
    const h = Math.floor(Math.random() * 360);
    const s = 68 + Math.floor(Math.random() * 28);
    const l = 42 + Math.floor(Math.random() * 30);
    return hslToHex(h, s, l);
  }

  function hslToHex(h, s, l) {
    const sn = s / 100;
    const ln = l / 100;
    const a = sn * Math.min(ln, 1 - ln);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      const color = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color)
        .toString(16)
        .padStart(2, "0");
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  // ===== Oklab Color Space (clean, non-muddy mesh blending) =====
  function srgbToLinear(c) {
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  function linearToSrgb(c) {
    const clamped = clamp(c, 0, 1);
    return clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  }

  function rgbToOklab(r8, g8, b8) {
    const r = srgbToLinear(r8 / 255);
    const g = srgbToLinear(g8 / 255);
    const b = srgbToLinear(b8 / 255);

    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  }

  function oklabToRgb8(L, a, b) {
    const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = L - 0.0894841775 * a - 1.291485548 * b;

    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;

    const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

    return [
      Math.round(linearToSrgb(r) * 255),
      Math.round(linearToSrgb(g) * 255),
      Math.round(linearToSrgb(bl) * 255),
    ];
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [r, g, b]
        .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0"))
        .join("")
    );
  }

  // ===== Mesh Grid Helpers =====
  function buildMeshNodes(rows, cols, paletteColors) {
    const grid = [];
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      const rowArr = [];
      const y = rows === 1 ? 0.5 : r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const x = cols === 1 ? 0.5 : c / (cols - 1);
        const color = paletteColors
          ? paletteColors[idx % paletteColors.length]
          : randomHex();
        rowArr.push({ x, y, color: color.toLowerCase() });
        idx++;
      }
      grid.push(rowArr);
    }
    return grid;
  }

  function sampleMeshColorAt(u, v, preparedNodes, falloff, power, aspectX, aspectY) {
    let wSum = 0;
    let L = 0;
    let A = 0;
    let B = 0;
    for (let i = 0; i < preparedNodes.length; i++) {
      const n = preparedNodes[i];
      const dx = (u - n.x) * aspectX;
      const dy = (v - n.y) * aspectY;
      const w = 1 / Math.pow(dx * dx + dy * dy + falloff, power);
      wSum += w;
      L += n.L * w;
      A += n.A * w;
      B += n.B * w;
    }
    if (wSum === 0) return "#000000";
    const [r, g, b] = oklabToRgb8(L / wSum, A / wSum, B / wSum);
    return rgbToHex(r, g, b);
  }

  function prepareMeshNodes() {
    const out = [];
    for (let r = 0; r < state.meshNodes.length; r++) {
      for (let c = 0; c < state.meshNodes[r].length; c++) {
        const n = state.meshNodes[r][c];
        const [r8, g8, b8] = hexToRgb(n.color);
        const [L, A, B] = rgbToOklab(r8, g8, b8);
        out.push({ x: n.x, y: n.y, L, A, B });
      }
    }
    return out;
  }

  function getMeshParams() {
    const spread = clamp(Number(state.meshBlend) || 0, 0, 100) / 100;
    return {
      falloff: 0.01 + spread * 0.14,
      power: 2.3 - spread * 0.9,
    };
  }

  // Initialize default 3×3 Nebula mesh
  state.meshNodes = buildMeshNodes(3, 3, MESH_PRESETS[0].colors);

  // ===== Sorted Classic Stops & CSS =====
  function getSortedStops() {
    return [...state.stops]
      .map((s) => ({
        color: isValidHex(s.color) ? s.color.toLowerCase() : "#000000",
        pos: clamp(Number(s.pos) || 0, 0, 100),
      }))
      .sort((a, b) => a.pos - b.pos);
  }

  function buildCssString() {
    const stops = getSortedStops();
    const stopsStr = stops.map((s) => `${s.color} ${Math.round(s.pos * 10) / 10}%`).join(", ");
    if (state.classicType === "linear") {
      return `background: linear-gradient(${state.angle}deg, ${stopsStr});`;
    }
    if (state.classicType === "radial") {
      return `background: radial-gradient(circle farthest-corner at ${state.centerX}% ${state.centerY}%, ${stopsStr});`;
    }
    return `background: conic-gradient(from ${state.angle}deg at ${state.centerX}% ${state.centerY}%, ${stopsStr});`;
  }

  function getLinearEndpoints(W, H, angleDeg) {
    const rad = (angleDeg * Math.PI) / 180;
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const halfLen = (Math.abs(W * dx) + Math.abs(H * dy)) / 2;
    return {
      x1: W / 2 - dx * halfLen,
      y1: H / 2 - dy * halfLen,
      x2: W / 2 + dx * halfLen,
      y2: H / 2 + dy * halfLen,
    };
  }

  function getFarthestCornerRadius(cx, cy, W, H) {
    return Math.max(
      Math.hypot(cx, cy),
      Math.hypot(W - cx, cy),
      Math.hypot(cx, H - cy),
      Math.hypot(W - cx, H - cy)
    );
  }

  // ===== Export Format Compatibility =====
  function supportsSvgExport() {
    return (
      state.mode === "classic" &&
      (state.classicType === "linear" || state.classicType === "radial")
    );
  }

  function syncFormatOptions() {
    const svgAllowed = supportsSvgExport();
    const desired = state.format;

    formatSelect.innerHTML = "";
    const options = [
      { value: "image/png", label: "PNG (.png)" },
      { value: "image/jpeg", label: "JPG (.jpg)" },
    ];
    if (svgAllowed) {
      options.push({ value: "image/svg+xml", label: "SVG (.svg — Vector)" });
    }

    for (const opt of options) {
      const el = document.createElement("option");
      el.value = opt.value;
      el.textContent = opt.label;
      formatSelect.appendChild(el);
    }

    if (options.some((o) => o.value === desired)) {
      formatSelect.value = desired;
    } else {
      state.format = "image/png";
      formatSelect.value = "image/png";
    }

    const isJpg = state.format === "image/jpeg";
    const isSvg = state.format === "image/svg+xml";
    qualityGroup.hidden = !isJpg;

    const btnLabels = {
      "image/png": "Download PNG",
      "image/jpeg": "Download JPG",
      "image/svg+xml": "Download SVG",
    };
    downloadBtn.textContent = btnLabels[state.format] || "Download";

    if (state.mode === "mesh") {
      formatHintEl.textContent =
        "SVG does not support mesh gradients in browsers, so Mesh exports as PNG or JPG.";
      infoExportEl.textContent = "PNG · JPG only";
    } else if (state.classicType === "conic") {
      formatHintEl.textContent =
        "SVG lacks native conic gradients, so Conic exports as PNG or JPG (or Copy CSS).";
      infoExportEl.textContent = "PNG · JPG only";
    } else if (isSvg && state.grain > 0) {
      formatHintEl.textContent =
        "SVG exports clean vector gradients (Grain applies to PNG and JPG).";
      infoExportEl.textContent = "PNG · JPG · SVG";
    } else {
      formatHintEl.textContent = "Linear and radial gradients export as crisp vector SVG, PNG, or JPG.";
      infoExportEl.textContent = "PNG · JPG · SVG";
    }
  }

  // ===== Grain / Noise (deterministic so sliders never flicker) =====
  function applyGrain(ctx, w, h, grainPct) {
    if (grainPct <= 0) return;
    const amp = (grainPct / 100) * 52;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;
    const total = w * h;

    for (let i = 0; i < total; i++) {
      // Fast integer hash → [-1, 1]
      let seed = (i * 374761393 + 668265263) | 0;
      seed = ((seed ^ (seed >> 13)) * 1274126177) | 0;
      seed = seed ^ (seed >> 16);
      const n = ((seed & 0xffff) / 32767.5 - 1) * amp;

      const idx = i * 4;
      d[idx] = clamp(d[idx] + n, 0, 255);
      d[idx + 1] = clamp(d[idx + 1] + n, 0, 255);
      d[idx + 2] = clamp(d[idx + 2] + n, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  // ===== Gradient Rendering Engine =====
  function renderGradientToCanvas(targetCanvas, outW, outH, isDragging = false, forExport = false) {
    targetCanvas.width = outW;
    targetCanvas.height = outH;
    const ctx = targetCanvas.getContext("2d");
    if (!ctx) return false;

    if (state.mode === "classic") {
      const stops = getSortedStops();
      let grad = null;

      if (state.classicType === "linear") {
        const { x1, y1, x2, y2 } = getLinearEndpoints(outW, outH, state.angle);
        grad = ctx.createLinearGradient(x1, y1, x2, y2);
      } else if (state.classicType === "radial") {
        const cx = (state.centerX / 100) * outW;
        const cy = (state.centerY / 100) * outH;
        const r = Math.max(1, getFarthestCornerRadius(cx, cy, outW, outH));
        grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      } else {
        if (typeof ctx.createConicGradient !== "function") {
          setStatus("Your browser does not support conic canvas gradients.", true);
          return false;
        }
        const cx = (state.centerX / 100) * outW;
        const cy = (state.centerY / 100) * outH;
        const startRad = ((state.angle - 90) * Math.PI) / 180;
        grad = ctx.createConicGradient(startRad, cx, cy);
      }

      for (const s of stops) {
        grad.addColorStop(clamp(s.pos / 100, 0, 1), s.color);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, outW, outH);
    } else {
      // Mesh mode: compute smoothly in Oklab on an adaptive offscreen buffer, then upscale smoothly
      const maxBuf = forExport ? 640 : isDragging ? 180 : 320;
      const scale = Math.min(1, maxBuf / Math.max(outW, outH));
      const bw = Math.max(24, Math.round(outW * scale));
      const bh = Math.max(24, Math.round(outH * scale));

      meshBufferCanvas.width = bw;
      meshBufferCanvas.height = bh;
      const bctx = meshBufferCanvas.getContext("2d");
      if (!bctx) return false;

      const img = bctx.createImageData(bw, bh);
      const data = img.data;
      const prepared = prepareMeshNodes();
      const nCount = prepared.length;
      const { falloff, power } = getMeshParams();
      const aspectX = outW >= outH ? outW / outH : 1;
      const aspectY = outH > outW ? outH / outW : 1;

      for (let py = 0; py < bh; py++) {
        const v = (py + 0.5) / bh;
        for (let px = 0; px < bw; px++) {
          const u = (px + 0.5) / bw;
          let wSum = 0;
          let L = 0;
          let A = 0;
          let B = 0;

          for (let i = 0; i < nCount; i++) {
            const node = prepared[i];
            const dx = (u - node.x) * aspectX;
            const dy = (v - node.y) * aspectY;
            const w = 1 / Math.pow(dx * dx + dy * dy + falloff, power);
            wSum += w;
            L += node.L * w;
            A += node.A * w;
            B += node.B * w;
          }

          const [r, g, b] = wSum > 0 ? oklabToRgb8(L / wSum, A / wSum, B / wSum) : [0, 0, 0];
          const idx = (py * bw + px) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }

      bctx.putImageData(img, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(meshBufferCanvas, 0, 0, outW, outH);
    }

    if (state.grain > 0 && (!forExport || outW * outH <= 8500000)) {
      applyGrain(ctx, outW, outH, state.grain);
    }

    return true;
  }

  // ===== Preview Frame Sizing & Guide Overlay =====
  function layoutPreviewFrame() {
    const stageRect = previewStage.getBoundingClientRect();
    const maxW = Math.max(200, stageRect.width - 32);
    const maxH = 420;
    const aspect = state.outW / state.outH;

    let dispW = maxW;
    let dispH = dispW / aspect;
    if (dispH > maxH) {
      dispH = maxH;
      dispW = dispH * aspect;
    }

    previewFrame.style.width = `${Math.max(80, Math.round(dispW))}px`;
    previewFrame.style.height = `${Math.max(80, Math.round(dispH))}px`;
  }

  function traceSmoothPolyline(ctx, pts) {
    if (pts.length < 2) return;
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[Math.min(pts.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  }

  function drawGuides() {
    const rect = previewFrame.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const dpr = window.devicePixelRatio || 1;

    guideCanvas.width = Math.round(w * dpr);
    guideCanvas.height = Math.round(h * dpr);
    const ctx = guideCanvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (!state.showGuides) return;

    if (state.mode === "classic") {
      if (state.classicType === "linear") {
        const { x1, y1, x2, y2 } = getLinearEndpoints(w, h, state.angle);
        // Clamp line inside box visually for clean direction preview
        const mx = w / 2;
        const my = h / 2;
        const rad = (state.angle * Math.PI) / 180;
        const span = Math.min(w, h) * 0.36;
        const sx = mx - Math.sin(rad) * span;
        const sy = my + Math.cos(rad) * span;
        const ex = mx + Math.sin(rad) * span;
        const ey = my - Math.cos(rad) * span;

        ctx.strokeStyle = "rgba(0,0,0,0.45)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255,255,255,0.9)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Start & end dots
        [
          { x: sx, y: sy, r: 5 },
          { x: ex, y: ey, r: 7 },
        ].forEach((dot) => {
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(255,255,255,0.95)";
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.6)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        });
        void x1; void y1; void x2; void y2;
      } else {
        const cx = (state.centerX / 100) * w;
        const cy = (state.centerY / 100) * h;

        if (state.classicType === "conic") {
          const rad = ((state.angle - 90) * Math.PI) / 180;
          const len = Math.min(w, h) * 0.25;
          ctx.strokeStyle = "rgba(0,0,0,0.45)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(rad) * len, cy + Math.sin(rad) * len);
          ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255,0.9)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(rad) * len, cy + Math.sin(rad) * len);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.65)";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      return;
    }

    // Mesh mode: draw curved grid lines + draggable node handles
    const rows = state.meshNodes.length;
    const cols = rows ? state.meshNodes[0].length : 0;

    ctx.lineCap = "round";
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.72)";
      ctx.lineWidth = pass === 0 ? 2.5 : 1.2;
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        traceSmoothPolyline(
          ctx,
          state.meshNodes[r].map((n) => ({ x: n.x * w, y: n.y * h }))
        );
      }
      for (let c = 0; c < cols; c++) {
        const colPts = [];
        for (let r = 0; r < rows; r++) {
          colPts.push({ x: state.meshNodes[r][c].x * w, y: state.meshNodes[r][c].y * h });
        }
        traceSmoothPolyline(ctx, colPts);
      }
      ctx.stroke();
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const n = state.meshNodes[r][c];
        const px = n.x * w;
        const py = n.y * h;
        const isSelected = r === state.selectedRow && c === state.selectedCol;

        if (isSelected) {
          ctx.beginPath();
          ctx.arc(px, py, 12, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(0,0,0,0.55)";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.8;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 8 : 6.5, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  function renderPreview(isDragging = false) {
    layoutPreviewFrame();
    const rect = previewFrame.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.max(80, Math.round(rect.width * dpr));
    const ph = Math.max(80, Math.round(rect.height * dpr));

    renderGradientToCanvas(mainCanvas, pw, ph, isDragging, false);
    drawGuides();

    if (state.mode === "classic") {
      cssCodeEl.textContent = buildCssString();
    }

    infoDimsEl.textContent = `${state.outW} × ${state.outH} px`;
    infoModeEl.textContent =
      state.mode === "mesh"
        ? `Mesh (${state.meshRows}×${state.meshCols})`
        : state.classicType.charAt(0).toUpperCase() + state.classicType.slice(1);
  }

  function scheduleRender(isDragging = false) {
    if (renderRaf) cancelAnimationFrame(renderRaf);
    renderRaf = requestAnimationFrame(() => {
      renderRaf = 0;
      renderPreview(isDragging);
    });
  }

  // ===== UI Builders & Sync =====
  function renderPresetChips() {
    presetsGroup.innerHTML = "";
    const list = state.mode === "classic" ? CLASSIC_PRESETS : MESH_PRESETS;
    for (const preset of list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "rz-chip";
      btn.textContent = preset.name;
      btn.addEventListener("click", () => {
        if (state.mode === "classic") {
          state.classicType = preset.type;
          if (preset.angle !== undefined) state.angle = preset.angle;
          if (preset.centerX !== undefined) state.centerX = preset.centerX;
          if (preset.centerY !== undefined) state.centerY = preset.centerY;
          state.stops = preset.stops.map((s) => ({
            id: stopIdSeq++,
            color: s.color,
            pos: s.pos,
          }));
          syncClassicControls();
        } else {
          state.meshNodes = buildMeshNodes(state.meshRows, state.meshCols, preset.colors);
          syncMeshControls();
        }
        syncFormatOptions();
        scheduleRender(false);
        scheduleSave();
      });
      presetsGroup.appendChild(btn);
    }
  }

  function renderStopsList() {
    stopsListEl.innerHTML = "";
    const canRemove = state.stops.length > 2;

    state.stops.forEach((stop) => {
      const row = document.createElement("div");
      row.className = "fx-stop-row";

      const colorInput = document.createElement("input");
      colorInput.type = "color";
      colorInput.className = "fx-stop-color";
      colorInput.value = isValidHex(stop.color) ? stop.color : "#000000";
      colorInput.setAttribute("aria-label", "Stop color");

      const rangeInput = document.createElement("input");
      rangeInput.type = "range";
      rangeInput.className = "range-control";
      rangeInput.min = "0";
      rangeInput.max = "100";
      rangeInput.step = "1";
      rangeInput.value = String(stop.pos);
      rangeInput.setAttribute("aria-label", "Stop position");

      const posInput = document.createElement("input");
      posInput.type = "number";
      posInput.className = "text-input fx-stop-pos";
      posInput.min = "0";
      posInput.max = "100";
      posInput.step = "1";
      posInput.value = String(Math.round(stop.pos));
      posInput.setAttribute("aria-label", "Stop position percentage");

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "fx-stop-remove";
      removeBtn.textContent = "×";
      removeBtn.disabled = !canRemove;
      removeBtn.title = "Remove color stop";
      removeBtn.setAttribute("aria-label", "Remove color stop");

      colorInput.addEventListener("input", () => {
        stop.color = colorInput.value;
        scheduleRender(false);
        scheduleSave();
      });

      rangeInput.addEventListener("input", () => {
        stop.pos = Number(rangeInput.value);
        posInput.value = String(stop.pos);
        scheduleRender(false);
        scheduleSave();
      });

      posInput.addEventListener("input", () => {
        const val = clamp(Number(posInput.value) || 0, 0, 100);
        stop.pos = val;
        rangeInput.value = String(val);
        scheduleRender(false);
        scheduleSave();
      });

      removeBtn.addEventListener("click", () => {
        if (state.stops.length <= 2) return;
        state.stops = state.stops.filter((s) => s.id !== stop.id);
        renderStopsList();
        scheduleRender(false);
        scheduleSave();
      });

      row.append(colorInput, rangeInput, posInput, removeBtn);
      stopsListEl.appendChild(row);
    });
  }

  function syncClassicControls() {
    classicTypeSelect.value = state.classicType;
    angleInput.value = String(state.angle);
    angleValueEl.textContent = `${state.angle}°`;
    centerXInput.value = String(state.centerX);
    centerXValueEl.textContent = `${state.centerX}%`;
    centerYInput.value = String(state.centerY);
    centerYValueEl.textContent = `${state.centerY}%`;

    angleGroup.hidden = state.classicType === "radial";
    centerGroup.hidden = state.classicType === "linear";

    anglePresets.querySelectorAll(".rz-chip").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.angle) === state.angle);
    });

    if (state.mode === "classic") {
      stageHintEl.textContent =
        state.classicType === "linear"
          ? "Drag on the canvas to aim the linear angle."
          : "Drag on the canvas to move the center point.";
    }

    renderStopsList();
  }

  function syncMeshControls() {
    state.selectedRow = clamp(state.selectedRow, 0, state.meshRows - 1);
    state.selectedCol = clamp(state.selectedCol, 0, state.meshCols - 1);
    meshRowsSelect.value = String(state.meshRows);
    meshColsSelect.value = String(state.meshCols);
    meshBlendInput.value = String(state.meshBlend);
    meshBlendValueEl.textContent = `${state.meshBlend}%`;

    const sel = state.meshNodes[state.selectedRow]?.[state.selectedCol];
    if (sel) {
      nodeLabelEl.textContent = `Row ${state.selectedRow + 1}, Col ${state.selectedCol + 1}`;
      nodeColorInput.value = isValidHex(sel.color) ? sel.color : "#7b61ff";
      nodeHexEl.textContent = nodeColorInput.value.toUpperCase();
    }

    if (state.mode === "mesh") {
      stageHintEl.textContent = "Click any node to pick its color, or drag nodes to bend the gradient mesh.";
    }
  }

  function syncModeUI() {
    const isClassic = state.mode === "classic";
    modeClassicBtn.classList.toggle("active", isClassic);
    modeClassicBtn.setAttribute("aria-selected", String(isClassic));
    modeMeshBtn.classList.toggle("active", !isClassic);
    modeMeshBtn.setAttribute("aria-selected", String(!isClassic));

    classicGroup.hidden = !isClassic;
    meshGroup.hidden = isClassic;
    cssBar.hidden = !isClassic;
    guideCanvas.classList.toggle("is-mesh", !isClassic);

    guidesBtn.textContent = state.showGuides ? "Hide Guides" : "Show Guides";
    guidesBtn.setAttribute("aria-pressed", String(state.showGuides));

    outWInput.value = String(state.outW);
    outHInput.value = String(state.outH);
    grainInput.value = String(state.grain);
    grainValueEl.textContent = `${state.grain}%`;
    qualityInput.value = String(state.quality);
    qualityValueEl.textContent = `${state.quality}%`;

    sizePresets.querySelectorAll(".rz-chip").forEach((btn) => {
      const match =
        Number(btn.dataset.w) === state.outW && Number(btn.dataset.h) === state.outH;
      btn.classList.toggle("active", match);
    });

    renderPresetChips();
    syncClassicControls();
    syncMeshControls();
    syncFormatOptions();
  }

  // ===== Vector SVG Builder (Linear & Radial only) =====
  function buildSvgString() {
    const W = state.outW;
    const H = state.outH;
    const stops = getSortedStops();
    const stopXml = stops
      .map((s) => `      <stop offset="${Math.round(s.pos * 10) / 10}%" stop-color="${s.color}"/>`)
      .join("\n");

    let gradDef = "";
    if (state.classicType === "linear") {
      const { x1, y1, x2, y2 } = getLinearEndpoints(W, H, state.angle);
      gradDef = [
        `    <linearGradient id="ae-flux-grad" gradientUnits="userSpaceOnUse" x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}">`,
        stopXml,
        `    </linearGradient>`,
      ].join("\n");
    } else {
      const cx = (state.centerX / 100) * W;
      const cy = (state.centerY / 100) * H;
      const r = getFarthestCornerRadius(cx, cy, W, H);
      gradDef = [
        `    <radialGradient id="ae-flux-grad" gradientUnits="userSpaceOnUse" cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}">`,
        stopXml,
        `    </radialGradient>`,
      ].join("\n");
    }

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`,
      `  <defs>`,
      gradDef,
      `  </defs>`,
      `  <rect x="0" y="0" width="${W}" height="${H}" fill="url(#ae-flux-grad)"/>`,
      `</svg>`,
    ].join("\n");
  }

  // ===== Export Download =====
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function handleDownload() {
    const label = state.mode === "mesh" ? "mesh" : state.classicType;
    if (state.format === "image/svg+xml" && supportsSvgExport()) {
      const svg = buildSvgString();
      const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      const filename = `ae-flux-${label}-${state.outW}x${state.outH}.svg`;
      triggerDownload(blob, filename);
      setStatus(`Downloaded ${filename} (${(blob.size / 1024).toFixed(1)} KB).`);
      return;
    }

    setStatus("Rendering export...");
    downloadBtn.disabled = true;

    requestAnimationFrame(() => {
      const exportCanvas = document.createElement("canvas");
      const ok = renderGradientToCanvas(exportCanvas, state.outW, state.outH, false, true);
      if (!ok) {
        downloadBtn.disabled = false;
        return;
      }

      const isJpg = state.format === "image/jpeg";
      const ext = isJpg ? "jpg" : "png";
      const q = isJpg ? state.quality / 100 : undefined;
      const filename = `ae-flux-${label}-${state.outW}x${state.outH}.${ext}`;

      exportCanvas.toBlob(
        (blob) => {
          downloadBtn.disabled = false;
          if (!blob) {
            setStatus("Export failed. Try smaller dimensions or another format.", true);
            return;
          }
          triggerDownload(blob, filename);
          setStatus(`Downloaded ${filename} (${(blob.size / 1024).toFixed(1)} KB).`);
        },
        state.format,
        q
      );
    });
  }

  // ===== Interactive Canvas Pointer Dragging =====
  function getNormPointer(event) {
    const rect = guideCanvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / Math.max(1, rect.width),
      y: (event.clientY - rect.top) / Math.max(1, rect.height),
      px: event.clientX - rect.left,
      py: event.clientY - rect.top,
      w: rect.width,
      h: rect.height,
    };
  }

  guideCanvas.addEventListener("pointerdown", (event) => {
    const p = getNormPointer(event);
    event.preventDefault();

    if (state.mode === "mesh") {
      let best = null;
      let bestDist = NODE_HIT_PX;
      for (let r = 0; r < state.meshNodes.length; r++) {
        for (let c = 0; c < state.meshNodes[r].length; c++) {
          const n = state.meshNodes[r][c];
          const d = Math.hypot(p.px - n.x * p.w, p.py - n.y * p.h);
          if (d < bestDist) {
            bestDist = d;
            best = { row: r, col: c };
          }
        }
      }
      if (!best) return;

      state.selectedRow = best.row;
      state.selectedCol = best.col;
      syncMeshControls();
      activeDrag = { kind: "node", row: best.row, col: best.col, pointerId: event.pointerId };
      guideCanvas.classList.add("is-dragging");
      try {
        guideCanvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore
      }
      drawGuides();
      return;
    }

    // Classic drag: aim linear angle or reposition radial/conic center
    activeDrag = { kind: "classic", pointerId: event.pointerId };
    guideCanvas.classList.add("is-dragging");
    try {
      guideCanvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore
    }
    updateClassicFromPointer(p);
  });

  function updateClassicFromPointer(p) {
    if (state.classicType === "linear") {
      const dx = p.x - 0.5;
      const dy = p.y - 0.5;
      if (Math.hypot(dx, dy) < 0.02) return;
      let deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      state.angle = Math.round(deg) % 360;
      syncClassicControls();
    } else {
      state.centerX = Math.round(clamp(p.x * 100, 0, 100));
      state.centerY = Math.round(clamp(p.y * 100, 0, 100));
      syncClassicControls();
    }
    scheduleRender(true);
  }

  guideCanvas.addEventListener("pointermove", (event) => {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const p = getNormPointer(event);

    if (activeDrag.kind === "node") {
      const padX = HANDLE_PAD / Math.max(1, p.w);
      const padY = HANDLE_PAD / Math.max(1, p.h);
      const node = state.meshNodes[activeDrag.row]?.[activeDrag.col];
      if (!node) return;
      node.x = clamp(p.x, -padX, 1 + padX);
      node.y = clamp(p.y, -padY, 1 + padY);
      scheduleRender(true);
    } else {
      updateClassicFromPointer(p);
    }
  });

  function endDrag(event) {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const wasMesh = activeDrag.kind === "node";
    activeDrag = null;
    guideCanvas.classList.remove("is-dragging");
    try {
      guideCanvas.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore
    }
    if (wasMesh) scheduleRender(false);
    scheduleSave();
  }

  guideCanvas.addEventListener("pointerup", endDrag);
  guideCanvas.addEventListener("pointercancel", endDrag);

  // ===== Control Listeners =====
  modeClassicBtn.addEventListener("click", () => {
    if (state.mode === "classic") return;
    state.mode = "classic";
    syncModeUI();
    scheduleRender(false);
    scheduleSave();
  });

  modeMeshBtn.addEventListener("click", () => {
    if (state.mode === "mesh") return;
    state.mode = "mesh";
    syncModeUI();
    scheduleRender(false);
    scheduleSave();
  });

  guidesBtn.addEventListener("click", () => {
    state.showGuides = !state.showGuides;
    guidesBtn.textContent = state.showGuides ? "Hide Guides" : "Show Guides";
    guidesBtn.setAttribute("aria-pressed", String(state.showGuides));
    drawGuides();
    scheduleSave();
  });

  randomizeBtn.addEventListener("click", () => {
    if (state.mode === "classic") {
      state.stops.forEach((s) => {
        s.color = randomHex();
      });
      if (state.classicType === "linear" || state.classicType === "conic") {
        state.angle = Math.floor(Math.random() * 360);
      }
      syncClassicControls();
    } else {
      for (const row of state.meshNodes) {
        for (const n of row) {
          n.color = randomHex();
        }
      }
      syncMeshControls();
    }
    scheduleRender(false);
    scheduleSave();
  });

  classicTypeSelect.addEventListener("change", () => {
    state.classicType = classicTypeSelect.value;
    syncClassicControls();
    syncFormatOptions();
    scheduleRender(false);
    scheduleSave();
  });

  angleInput.addEventListener("input", () => {
    state.angle = Number(angleInput.value);
    syncClassicControls();
    scheduleRender(false);
    scheduleSave();
  });

  anglePresets.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-angle]");
    if (!btn) return;
    state.angle = Number(btn.dataset.angle);
    syncClassicControls();
    scheduleRender(false);
    scheduleSave();
  });

  centerXInput.addEventListener("input", () => {
    state.centerX = Number(centerXInput.value);
    centerXValueEl.textContent = `${state.centerX}%`;
    scheduleRender(false);
    scheduleSave();
  });

  centerYInput.addEventListener("input", () => {
    state.centerY = Number(centerYInput.value);
    centerYValueEl.textContent = `${state.centerY}%`;
    scheduleRender(false);
    scheduleSave();
  });

  addStopBtn.addEventListener("click", () => {
    if (state.stops.length >= 10) {
      setStatus("Maximum 10 color stops.", true);
      return;
    }
    const sorted = getSortedStops();
    const midColor = randomHex();
    let bestGap = -1;
    let insertPos = 50;
    for (let i = 0; i < sorted.length - 1; i++) {
      const gap = sorted[i + 1].pos - sorted[i].pos;
      if (gap > bestGap) {
        bestGap = gap;
        insertPos = Math.round((sorted[i].pos + sorted[i + 1].pos) / 2);
      }
    }
    state.stops.push({ id: stopIdSeq++, color: midColor, pos: insertPos });
    renderStopsList();
    scheduleRender(false);
    scheduleSave();
  });

  reverseStopsBtn.addEventListener("click", () => {
    state.stops.forEach((s) => {
      s.pos = 100 - s.pos;
    });
    state.stops.reverse();
    renderStopsList();
    scheduleRender(false);
    scheduleSave();
  });

  function resizeMeshGrid() {
    const newRows = clamp(parseInt(meshRowsSelect.value, 10) || 3, 2, 5);
    const newCols = clamp(parseInt(meshColsSelect.value, 10) || 3, 2, 5);
    const prepared = prepareMeshNodes();
    const { falloff, power } = getMeshParams();
    const aspectX = state.outW >= state.outH ? state.outW / state.outH : 1;
    const aspectY = state.outH > state.outW ? state.outH / state.outW : 1;

    const nextGrid = [];
    for (let r = 0; r < newRows; r++) {
      const rowArr = [];
      const y = newRows === 1 ? 0.5 : r / (newRows - 1);
      for (let c = 0; c < newCols; c++) {
        const x = newCols === 1 ? 0.5 : c / (newCols - 1);
        const color = sampleMeshColorAt(x, y, prepared, falloff, power, aspectX, aspectY);
        rowArr.push({ x, y, color });
      }
      nextGrid.push(rowArr);
    }

    state.meshRows = newRows;
    state.meshCols = newCols;
    state.meshNodes = nextGrid;
    syncMeshControls();
    scheduleRender(false);
    scheduleSave();
  }

  meshRowsSelect.addEventListener("change", resizeMeshGrid);
  meshColsSelect.addEventListener("change", resizeMeshGrid);

  meshBlendInput.addEventListener("input", () => {
    state.meshBlend = Number(meshBlendInput.value);
    meshBlendValueEl.textContent = `${state.meshBlend}%`;
    scheduleRender(true);
    scheduleSave();
  });

  meshBlendInput.addEventListener("change", () => scheduleRender(false));

  nodeColorInput.addEventListener("input", () => {
    const sel = state.meshNodes[state.selectedRow]?.[state.selectedCol];
    if (!sel) return;
    sel.color = nodeColorInput.value;
    nodeHexEl.textContent = nodeColorInput.value.toUpperCase();
    scheduleRender(false);
    scheduleSave();
  });

  resetGridBtn.addEventListener("click", () => {
    const rows = state.meshNodes.length;
    const cols = rows ? state.meshNodes[0].length : 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        state.meshNodes[r][c].x = cols === 1 ? 0.5 : c / (cols - 1);
        state.meshNodes[r][c].y = rows === 1 ? 0.5 : r / (rows - 1);
      }
    }
    scheduleRender(false);
    scheduleSave();
  });

  grainInput.addEventListener("input", () => {
    state.grain = clamp(Number(grainInput.value) || 0, 0, 30);
    grainValueEl.textContent = `${state.grain}%`;
    syncFormatOptions();
    scheduleRender(false);
    scheduleSave();
  });

  function commitDimensions() {
    state.outW = clamp(Math.round(Number(outWInput.value) || 1920), MIN_DIM, MAX_DIM);
    state.outH = clamp(Math.round(Number(outHInput.value) || 1080), MIN_DIM, MAX_DIM);
    outWInput.value = String(state.outW);
    outHInput.value = String(state.outH);
    sizePresets.querySelectorAll(".rz-chip").forEach((btn) => {
      const match =
        Number(btn.dataset.w) === state.outW && Number(btn.dataset.h) === state.outH;
      btn.classList.toggle("active", match);
    });
    scheduleRender(false);
    scheduleSave();
  }

  outWInput.addEventListener("change", commitDimensions);
  outHInput.addEventListener("change", commitDimensions);

  sizePresets.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-w]");
    if (!btn) return;
    outWInput.value = btn.dataset.w;
    outHInput.value = btn.dataset.h;
    commitDimensions();
  });

  formatSelect.addEventListener("change", () => {
    state.format = formatSelect.value;
    syncFormatOptions();
    scheduleSave();
  });

  qualityInput.addEventListener("input", () => {
    state.quality = clamp(Number(qualityInput.value) || 92, 10, 100);
    qualityValueEl.textContent = `${state.quality}%`;
    scheduleSave();
  });

  copyCssBtn.addEventListener("click", async () => {
    const text = buildCssString();
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Copied CSS to clipboard.");
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        setStatus("Copied CSS to clipboard.");
      } catch {
        setStatus("Select the CSS text manually to copy.", true);
      }
      document.body.removeChild(ta);
    }
  });

  downloadBtn.addEventListener("click", handleDownload);

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => scheduleRender(false)).observe(previewStage);
  } else {
    window.addEventListener("resize", () => scheduleRender(false));
  }

  // ===== Persist Progress (IndexedDB via AEStore) =====
  function scheduleSave() {
    if (isRestoring || !window.AEStore) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      window.AEStore.saveState("flux", {
        mode: state.mode,
        classicType: state.classicType,
        angle: state.angle,
        centerX: state.centerX,
        centerY: state.centerY,
        stops: state.stops.map((s) => ({ color: s.color, pos: s.pos })),
        meshRows: state.meshRows,
        meshCols: state.meshCols,
        meshBlend: state.meshBlend,
        meshNodes: state.meshNodes.map((row) =>
          row.map((n) => ({ x: n.x, y: n.y, color: n.color }))
        ),
        selectedRow: state.selectedRow,
        selectedCol: state.selectedCol,
        showGuides: state.showGuides,
        grain: state.grain,
        outW: state.outW,
        outH: state.outH,
        format: state.format,
        quality: state.quality,
      });
    }, 150);
  }

  async function restoreState() {
    if (!window.AEStore) return;
    const saved = await window.AEStore.loadState("flux");
    if (!saved || typeof saved !== "object") return;

    isRestoring = true;
    if (saved.mode === "classic" || saved.mode === "mesh") state.mode = saved.mode;
    if (["linear", "radial", "conic"].includes(saved.classicType)) {
      state.classicType = saved.classicType;
    }
    if (Number.isFinite(Number(saved.angle))) state.angle = clamp(Number(saved.angle), 0, 360);
    if (Number.isFinite(Number(saved.centerX))) state.centerX = clamp(Number(saved.centerX), 0, 100);
    if (Number.isFinite(Number(saved.centerY))) state.centerY = clamp(Number(saved.centerY), 0, 100);
    if (Array.isArray(saved.stops) && saved.stops.length >= 2) {
      state.stops = saved.stops.slice(0, 10).map((s) => ({
        id: stopIdSeq++,
        color: isValidHex(s.color) ? s.color : "#7b61ff",
        pos: clamp(Number(s.pos) || 0, 0, 100),
      }));
    }
    if (Array.isArray(saved.meshNodes) && saved.meshNodes.length >= 2 && Array.isArray(saved.meshNodes[0]) && saved.meshNodes[0].length >= 2) {
      state.meshRows = clamp(saved.meshNodes.length, 2, 5);
      state.meshCols = clamp(saved.meshNodes[0].length, 2, 5);
      state.meshNodes = saved.meshNodes.slice(0, state.meshRows).map((row) =>
        row.slice(0, state.meshCols).map((n) => ({
          x: clamp(Number(n.x) || 0, -0.3, 1.3),
          y: clamp(Number(n.y) || 0, -0.3, 1.3),
          color: isValidHex(n.color) ? n.color : "#7b61ff",
        }))
      );
    }
    if (Number.isFinite(Number(saved.meshBlend))) state.meshBlend = clamp(Number(saved.meshBlend), 0, 100);
    if (Number.isFinite(Number(saved.selectedRow))) state.selectedRow = Number(saved.selectedRow);
    if (Number.isFinite(Number(saved.selectedCol))) state.selectedCol = Number(saved.selectedCol);
    if (typeof saved.showGuides === "boolean") state.showGuides = saved.showGuides;
    if (Number.isFinite(Number(saved.grain))) state.grain = clamp(Number(saved.grain), 0, 30);
    if (Number.isFinite(Number(saved.outW))) state.outW = clamp(Math.round(Number(saved.outW)), MIN_DIM, MAX_DIM);
    if (Number.isFinite(Number(saved.outH))) state.outH = clamp(Math.round(Number(saved.outH)), MIN_DIM, MAX_DIM);
    if (["image/png", "image/jpeg", "image/svg+xml"].includes(saved.format)) {
      state.format = saved.format;
    }
    if (Number.isFinite(Number(saved.quality))) state.quality = clamp(Number(saved.quality), 10, 100);

    syncModeUI();
    renderPreview(false);
    isRestoring = false;
  }

  // Initialize UI & restore session
  syncModeUI();
  renderPreview(false);
  restoreState();
})();
