// ===== AE Pixl: Local Custom-Shape Pixelator with Vector Editor & SVG Export =====
(() => {
  // Main Workspace Elements
  const dropzone = document.getElementById("px-dropzone");
  const fileInput = document.getElementById("px-file-input");
  const clearBtn = document.getElementById("px-clear-btn");

  const workspaceArea = document.getElementById("px-workspace-area");
  const previewCanvas = document.getElementById("px-canvas");
  const fileNameEl = document.getElementById("px-file-name");
  const origDimsEl = document.getElementById("px-orig-dims");
  const gridDimsEl = document.getElementById("px-grid-dims");
  const shapeCountEl = document.getElementById("px-shape-count");

  const cellWInput = document.getElementById("px-cell-w");
  const cellHInput = document.getElementById("px-cell-h");
  const lockSquareInput = document.getElementById("px-lock-square");
  const gapInput = document.getElementById("px-gap");
  const gapValueEl = document.getElementById("px-gap-value");

  const shapeThumb = document.getElementById("px-shape-thumb");
  const shapeLabelEl = document.getElementById("px-shape-label");
  const openEditorBtn = document.getElementById("px-open-editor-btn");
  const resetShapeBtn = document.getElementById("px-reset-shape-btn");

  const renderModeSelect = document.getElementById("px-render-mode");
  const strokeGroup = document.getElementById("px-stroke-group");
  const strokeWidthInput = document.getElementById("px-stroke-width");
  const strokeWidthValueEl = document.getElementById("px-stroke-width-value");

  const bgTransparentWrap = document.getElementById("px-bg-transparent-wrap");
  const bgTransparentInput = document.getElementById("px-bg-transparent");
  const bgColorRow = document.getElementById("px-bg-color-row");
  const bgColorInput = document.getElementById("px-bg-color");
  const bgHexEl = document.getElementById("px-bg-hex");

  const formatSelect = document.getElementById("px-format");
  const scaleGroup = document.getElementById("px-scale-group");
  const exportScaleSelect = document.getElementById("px-export-scale");
  const qualityGroup = document.getElementById("px-quality-group");
  const qualityInput = document.getElementById("px-quality");
  const qualityValueEl = document.getElementById("px-quality-value");
  const downloadBtn = document.getElementById("px-download-btn");
  const statusEl = document.getElementById("px-status");

  // Shape Editor Modal Elements
  const editorModal = document.getElementById("px-editor-modal");
  const editorCloseBtn = document.getElementById("px-editor-close-btn");
  const toolPenBtn = document.getElementById("px-tool-pen");
  const toolPencilBtn = document.getElementById("px-tool-pencil");
  const toolSelectBtn = document.getElementById("px-tool-select");
  const edClosePathBtn = document.getElementById("px-ed-close-path");
  const edUndoBtn = document.getElementById("px-ed-undo");
  const edRedoBtn = document.getElementById("px-ed-redo");
  const edClearBtn = document.getElementById("px-ed-clear");
  const edPresets = document.getElementById("px-ed-presets");
  const edSnapInput = document.getElementById("px-ed-snap");
  const edAutoCloseInput = document.getElementById("px-ed-autoclose");
  const edCanvas = document.getElementById("px-ed-canvas");
  const edHintEl = document.getElementById("px-ed-hint");
  const edTilePreview = document.getElementById("px-ed-tile-preview");
  const edDimsInfoEl = document.getElementById("px-ed-dims-info");
  const edPathInfoEl = document.getElementById("px-ed-path-info");
  const edCancelBtn = document.getElementById("px-ed-cancel-btn");
  const edApplyBtn = document.getElementById("px-ed-apply-btn");

  // ===== Constants =====
  const MAX_CANVAS_CELLS = 35000;
  const MAX_SVG_CELLS = 20000;
  const ARTBOARD_PAD = 28;
  const GRID_DIVS = 8;
  const HIT_RADIUS_PX = 9;
  const KAPPA = 0.55228475;

  const MIME_TO_EXT = {
    "image/svg+xml": "svg",
    "image/png": "png",
    "image/webp": "webp",
    "image/jpeg": "jpg",
  };

  // ===== Shape Data Helpers =====
  function makeCornerNode(x, y) {
    return { x, y, inX: x, inY: y, outX: x, outY: y };
  }

  function cloneShapes(shapes) {
    return shapes.map((s) => ({
      closed: Boolean(s.closed),
      nodes: s.nodes.map((n) => ({
        x: n.x,
        y: n.y,
        inX: n.inX,
        inY: n.inY,
        outX: n.outX,
        outY: n.outY,
      })),
    }));
  }

  function createPresetShapes(presetName) {
    switch (presetName) {
      case "circle": {
        const r = 0.5;
        const c = 0.5;
        const k = r * KAPPA;
        return [
          {
            closed: true,
            nodes: [
              { x: c, y: 0, inX: c - k, inY: 0, outX: c + k, outY: 0 },
              { x: 1, y: c, inX: 1, inY: c - k, outX: 1, outY: c + k },
              { x: c, y: 1, inX: c + k, inY: 1, outX: c - k, outY: 1 },
              { x: 0, y: c, inX: 0, inY: c + k, outX: 0, outY: c - k },
            ],
          },
        ];
      }
      case "rounded": {
        const r = 0.24;
        const k = r * KAPPA;
        return [
          {
            closed: true,
            nodes: [
              { x: r, y: 0, inX: r - k, inY: 0, outX: r, outY: 0 },
              { x: 1 - r, y: 0, inX: 1 - r, inY: 0, outX: 1 - r + k, outY: 0 },
              { x: 1, y: r, inX: 1, inY: r - k, outX: 1, outY: r },
              { x: 1, y: 1 - r, inX: 1, inY: 1 - r, outX: 1, outY: 1 - r + k },
              { x: 1 - r, y: 1, inX: 1 - r + k, inY: 1, outX: 1 - r, outY: 1 },
              { x: r, y: 1, inX: r, inY: 1, outX: r - k, outY: 1 },
              { x: 0, y: 1 - r, inX: 0, inY: 1 - r + k, outX: 0, outY: 1 - r },
              { x: 0, y: r, inX: 0, inY: r, outX: 0, outY: r - k },
            ],
          },
        ];
      }
      case "diamond":
        return [
          {
            closed: true,
            nodes: [
              makeCornerNode(0.5, 0),
              makeCornerNode(1, 0.5),
              makeCornerNode(0.5, 1),
              makeCornerNode(0, 0.5),
            ],
          },
        ];
      case "triangle":
        return [
          {
            closed: true,
            nodes: [
              makeCornerNode(0.5, 0.04),
              makeCornerNode(0.98, 0.96),
              makeCornerNode(0.02, 0.96),
            ],
          },
        ];
      case "star": {
        const nodes = [];
        const spikes = 5;
        const outerR = 0.49;
        const innerR = 0.21;
        for (let i = 0; i < spikes * 2; i++) {
          const r = i % 2 === 0 ? outerR : innerR;
          const angle = -Math.PI / 2 + (i * Math.PI) / spikes;
          nodes.push(makeCornerNode(0.5 + Math.cos(angle) * r, 0.52 + Math.sin(angle) * r));
        }
        return [{ closed: true, nodes }];
      }
      case "square":
      default:
        return [
          {
            closed: true,
            nodes: [
              makeCornerNode(0, 0),
              makeCornerNode(1, 0),
              makeCornerNode(1, 1),
              makeCornerNode(0, 1),
            ],
          },
        ];
    }
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function fmt(n) {
    const rounded = Math.round(n * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      [r, g, b]
        .map((v) => clamp(v, 0, 255).toString(16).padStart(2, "0"))
        .join("")
    );
  }

  function isAlmostSamePoint(ax, ay, bx, by, eps = 1e-4) {
    return Math.abs(ax - bx) < eps && Math.abs(ay - by) < eps;
  }

  function shapeToSvgPathD(shape, offsetX, offsetY, w, h) {
    const { nodes, closed } = shape;
    if (!nodes || nodes.length === 0) return "";
    const sx = (nx) => offsetX + nx * w;
    const sy = (ny) => offsetY + ny * h;

    let d = `M ${fmt(sx(nodes[0].x))} ${fmt(sy(nodes[0].y))}`;
    if (nodes.length === 1) {
      d += ` L ${fmt(sx(nodes[0].x) + 0.01)} ${fmt(sy(nodes[0].y))}`;
      return d;
    }

    const segCount = closed ? nodes.length : nodes.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = nodes[i];
      const b = nodes[(i + 1) % nodes.length];
      const isLine =
        isAlmostSamePoint(a.outX, a.outY, a.x, a.y) &&
        isAlmostSamePoint(b.inX, b.inY, b.x, b.y);
      if (isLine) {
        d += ` L ${fmt(sx(b.x))} ${fmt(sy(b.y))}`;
      } else {
        d += ` C ${fmt(sx(a.outX))} ${fmt(sy(a.outY))}, ${fmt(sx(b.inX))} ${fmt(sy(b.inY))}, ${fmt(sx(b.x))} ${fmt(sy(b.y))}`;
      }
    }
    if (closed) d += " Z";
    return d;
  }

  function shapesToSvgD(shapes, offsetX, offsetY, w, h) {
    return shapes
      .filter((s) => s.nodes && s.nodes.length >= 2)
      .map((s) => shapeToSvgPathD(s, offsetX, offsetY, w, h))
      .join(" ");
  }

  function buildPath2D(shapes, offsetX, offsetY, w, h) {
    const d = shapesToSvgD(shapes, offsetX, offsetY, w, h);
    if (!d) return null;
    try {
      return new Path2D(d);
    } catch {
      return null;
    }
  }

  function traceShapeOnCtx(ctx, shape, ox, oy, w, h) {
    const { nodes, closed } = shape;
    if (!nodes || nodes.length === 0) return;
    const sx = (nx) => ox + nx * w;
    const sy = (ny) => oy + ny * h;

    ctx.moveTo(sx(nodes[0].x), sy(nodes[0].y));
    if (nodes.length === 1) {
      ctx.lineTo(sx(nodes[0].x) + 0.01, sy(nodes[0].y));
      return;
    }
    const segCount = closed ? nodes.length : nodes.length - 1;
    for (let i = 0; i < segCount; i++) {
      const a = nodes[i];
      const b = nodes[(i + 1) % nodes.length];
      ctx.bezierCurveTo(
        sx(a.outX),
        sy(a.outY),
        sx(b.inX),
        sy(b.inY),
        sx(b.x),
        sy(b.y)
      );
    }
    if (closed) ctx.closePath();
  }

  // ===== Pencil Freehand Smoothing (RDP + Catmull-Rom to Bezier) =====
  function perpDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  function rdpSimplify(pts, eps) {
    if (pts.length <= 2) return pts.slice();
    let maxDist = 0;
    let index = 0;
    const first = pts[0];
    const last = pts[pts.length - 1];
    for (let i = 1; i < pts.length - 1; i++) {
      const d = perpDist(pts[i], first, last);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }
    if (maxDist > eps) {
      const left = rdpSimplify(pts.slice(0, index + 1), eps);
      const right = rdpSimplify(pts.slice(index), eps);
      return left.slice(0, -1).concat(right);
    }
    return [first, last];
  }

  function pointsToSmoothShape(rawPts, autoClose) {
    let pts = rdpSimplify(rawPts, 0.016);
    const shouldClose = autoClose && pts.length >= 3;

    if (shouldClose) {
      const f = pts[0];
      const l = pts[pts.length - 1];
      if (Math.hypot(l.x - f.x, l.y - f.y) < 0.045) {
        pts = pts.slice(0, -1);
      }
    }

    if (pts.length < 2) return null;

    const closed = shouldClose && pts.length >= 3;
    const n = pts.length;
    const nodes = pts.map((p, i) => {
      const prev = closed ? pts[(i - 1 + n) % n] : pts[Math.max(0, i - 1)];
      const next = closed ? pts[(i + 1) % n] : pts[Math.min(n - 1, i + 1)];
      const tx = (next.x - prev.x) / 6;
      const ty = (next.y - prev.y) / 6;
      return {
        x: p.x,
        y: p.y,
        inX: p.x - tx,
        inY: p.y - ty,
        outX: p.x + tx,
        outY: p.y + ty,
      };
    });

    return { closed, nodes };
  }

  // ===== Application State =====
  let sourceFile = null;
  let sourceWidth = 0;
  let sourceHeight = 0;
  let sourceImageData = null;
  let sampledCells = [];
  let gridCols = 0;
  let gridRows = 0;

  let activeShapes = createPresetShapes("square");
  let activeShapeName = "Square (default)";
  let isDefaultSquare = true;
  let renderTimer = null;

  // Modal Editor State
  let draftShapes = [];
  let draftShapeName = "Custom";
  let draftIsDefaultSquare = false;
  let editorTool = "pen"; // "pen" | "pencil" | "select"
  let activePathIdx = -1; // Open pen path currently being drawn
  let selectedNodeRef = null; // { shapeIdx, nodeIdx }
  let undoStack = [];
  let redoStack = [];
  let edArtboard = { x: ARTBOARD_PAD, y: ARTBOARD_PAD, w: 280, h: 280 };
  let edCssW = 336;
  let edCssH = 336;
  let edPointerPos = null; // normalized cursor for rubber-band preview
  let edHoverFirst = false;
  let edDrag = null; // active pen / pencil / node / handle drag

  // ===== Helpers =====
  function setStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
  }

  function getCellDimensions() {
    const cw = clamp(Math.round(Number(cellWInput.value) || 24), 2, 500);
    const ch = lockSquareInput.checked
      ? cw
      : clamp(Math.round(Number(cellHInput.value) || 24), 2, 500);
    return { cw, ch };
  }

  function getGapMetrics(cw, ch) {
    const gapPct = clamp(Number(gapInput.value) || 0, 0, 40);
    const gapPx = (gapPct / 100) * Math.min(cw, ch);
    const drawW = Math.max(0.5, cw - gapPx);
    const drawH = Math.max(0.5, ch - gapPx);
    const padX = (cw - drawW) / 2;
    const padY = (ch - drawH) / 2;
    return { gapPct, gapPx, drawW, drawH, padX, padY };
  }

  function updateControlVisibility() {
    const format = formatSelect.value;
    const isSvg = format === "image/svg+xml";
    const isJpeg = format === "image/jpeg";
    const isPng = format === "image/png";
    const mode = renderModeSelect.value;

    strokeGroup.hidden = mode === "fill";
    scaleGroup.hidden = isSvg;
    qualityGroup.hidden = isSvg || isPng;

    bgTransparentWrap.hidden = isJpeg;
    bgColorRow.hidden = !isJpeg && bgTransparentInput.checked;

    const labels = {
      "image/svg+xml": "Download SVG",
      "image/png": "Download PNG",
      "image/webp": "Download WebP",
      "image/jpeg": "Download JPEG",
    };
    downloadBtn.textContent = labels[format] || "Download";
  }

  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      bg: cs.getPropertyValue("--bg").trim() || "#1b1b1b",
      bgSecondary: cs.getPropertyValue("--bg-secondary").trim() || "#252525",
      border: cs.getPropertyValue("--border").trim() || "#3f3f3f",
      text: cs.getPropertyValue("--text").trim() || "#e8e8e8",
      textMuted: cs.getPropertyValue("--text-muted").trim() || "#8d8d8d",
      accent: cs.getPropertyValue("--accent").trim() || "#2f7cf6",
    };
  }

  // ===== Shape Thumbnail in Inspector =====
  function renderShapeThumb() {
    const ctx = shapeThumb.getContext("2d");
    if (!ctx) return;

    const theme = getThemeColors();
    const { cw, ch } = getCellDimensions();
    const size = 52;
    const dpr = window.devicePixelRatio || 1;
    shapeThumb.width = size * dpr;
    shapeThumb.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const pad = 8;
    const box = size - pad * 2;
    const scale = Math.min(box / cw, box / ch);
    const dw = cw * scale;
    const dh = ch * scale;
    const ox = (size - dw) / 2;
    const oy = (size - dh) / 2;

    // Subtle cell outline
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 0.5, oy + 0.5, dw - 1, dh - 1);

    const mode = renderModeSelect.value;
    const strokePx = Math.max(1, (Number(strokeWidthInput.value) / 100) * Math.min(dw, dh));

    ctx.beginPath();
    for (const s of activeShapes) {
      traceShapeOnCtx(ctx, s, ox, oy, dw, dh);
    }
    if (mode === "fill" || mode === "both") {
      ctx.fillStyle = theme.accent;
      ctx.fill();
    }
    if (mode === "stroke" || mode === "both") {
      ctx.strokeStyle = mode === "both" ? theme.text : theme.accent;
      ctx.lineWidth = strokePx;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    shapeLabelEl.textContent = activeShapeName;
  }

  // ===== Pixel Grid Sampling =====
  function sampleImageGrid(cw, ch) {
    if (!sourceImageData) {
      sampledCells = [];
      gridCols = 0;
      gridRows = 0;
      return;
    }

    const cols = Math.ceil(sourceWidth / cw);
    const rows = Math.ceil(sourceHeight / ch);
    gridCols = cols;
    gridRows = rows;

    if (cols * rows > MAX_CANVAS_CELLS) {
      sampledCells = [];
      return;
    }

    const data = sourceImageData.data;
    const cells = [];

    for (let row = 0; row < rows; row++) {
      const sy = row * ch;
      const sh = Math.min(ch, sourceHeight - sy);
      for (let col = 0; col < cols; col++) {
        const sx = col * cw;
        const sw = Math.min(cw, sourceWidth - sx);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let aSum = 0;
        let count = 0;

        for (let py = sy; py < sy + sh; py++) {
          let idx = (py * sourceWidth + sx) * 4;
          for (let px = 0; px < sw; px++) {
            const a = data[idx + 3];
            if (a > 0) {
              rSum += data[idx] * a;
              gSum += data[idx + 1] * a;
              bSum += data[idx + 2] * a;
            }
            aSum += a;
            count++;
            idx += 4;
          }
        }

        if (count === 0 || aSum === 0) continue;

        const r = Math.round(rSum / aSum);
        const g = Math.round(gSum / aSum);
        const b = Math.round(bSum / aSum);
        const alpha = aSum / (count * 255);

        cells.push({
          x: sx,
          y: sy,
          r,
          g,
          b,
          alpha,
          hex: rgbToHex(r, g, b),
        });
      }
    }

    sampledCells = cells;
  }

  // ===== Render onto a Canvas (Preview or High-Res Export) =====
  function renderToCanvas(targetCanvas, scale = 1, forceOpaque = false) {
    const { cw, ch } = getCellDimensions();
    const { drawW, drawH, padX, padY } = getGapMetrics(cw, ch);
    const mode = renderModeSelect.value;
    const strokePct = Number(strokeWidthInput.value) || 10;

    const outW = Math.max(1, Math.round(sourceWidth * scale));
    const outH = Math.max(1, Math.round(sourceHeight * scale));
    targetCanvas.width = outW;
    targetCanvas.height = outH;

    const ctx = targetCanvas.getContext("2d");
    if (!ctx) return false;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, outW, outH);

    if (forceOpaque || !bgTransparentInput.checked) {
      ctx.fillStyle = bgColorInput.value || "#141414";
      ctx.fillRect(0, 0, outW, outH);
    }

    ctx.scale(scale, scale);

    const isSimpleRect = isDefaultSquare && mode === "fill";
    const localPath = isSimpleRect ? null : buildPath2D(activeShapes, padX, padY, drawW, drawH);
    const strokePx = Math.max(0.5, (strokePct / 100) * Math.min(drawW, drawH));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = strokePx;

    for (let i = 0; i < sampledCells.length; i++) {
      const cell = sampledCells[i];
      const color =
        cell.alpha >= 0.995
          ? cell.hex
          : `rgba(${cell.r}, ${cell.g}, ${cell.b}, ${cell.alpha.toFixed(3)})`;

      if (isSimpleRect) {
        ctx.fillStyle = color;
        ctx.fillRect(cell.x + padX, cell.y + padY, drawW, drawH);
        continue;
      }

      if (!localPath) continue;
      ctx.save();
      ctx.translate(cell.x, cell.y);
      if (mode === "fill" || mode === "both") {
        ctx.fillStyle = color;
        ctx.fill(localPath);
      }
      if (mode === "stroke" || mode === "both") {
        ctx.strokeStyle = color;
        ctx.stroke(localPath);
      }
      ctx.restore();
    }

    return true;
  }

  function refreshMainPreview() {
    renderShapeThumb();
    if (!sourceImageData) {
      downloadBtn.disabled = true;
      return;
    }

    const { cw, ch } = getCellDimensions();
    sampleImageGrid(cw, ch);

    const totalCells = gridCols * gridRows;
    gridDimsEl.textContent = `${gridCols} × ${gridRows}`;

    if (totalCells > MAX_CANVAS_CELLS) {
      shapeCountEl.textContent = `${totalCells.toLocaleString()} (too many)`;
      downloadBtn.disabled = true;
      setStatus(
        `Grid has ${totalCells.toLocaleString()} cells — increase pixel Width/Height to stay under ${MAX_CANVAS_CELLS.toLocaleString()}.`,
        true
      );
      return;
    }

    shapeCountEl.textContent = sampledCells.length.toLocaleString();
    const forceOpaque = formatSelect.value === "image/jpeg";
    renderToCanvas(previewCanvas, 1, forceOpaque);

    const isSvg = formatSelect.value === "image/svg+xml";
    if (isSvg && sampledCells.length > MAX_SVG_CELLS) {
      downloadBtn.disabled = true;
      setStatus(
        `SVG export is capped at ${MAX_SVG_CELLS.toLocaleString()} shapes (${sampledCells.length.toLocaleString()} current). Increase pixel size or export as PNG.`,
        true
      );
    } else {
      downloadBtn.disabled = sampledCells.length === 0;
      const modeText = cw === ch ? `${cw}×${ch} px` : `${cw}×${ch} px rect`;
      setStatus(`Ready — ${sampledCells.length.toLocaleString()} ${modeText} shapes.`);
    }
    savePixlState();
  }

  function scheduleRender(delay = 110) {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(refreshMainPreview, delay);
  }

  // ===== SVG Export Builder =====
  function buildSvgString() {
    const { cw, ch } = getCellDimensions();
    const { drawW, drawH, padX, padY } = getGapMetrics(cw, ch);
    const mode = renderModeSelect.value;
    const strokePx = Math.max(0.5, (Number(strokeWidthInput.value) / 100) * Math.min(drawW, drawH));

    const lines = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sourceWidth} ${sourceHeight}" width="${sourceWidth}" height="${sourceHeight}">`,
    ];

    if (!bgTransparentInput.checked) {
      lines.push(
        `  <rect x="0" y="0" width="${sourceWidth}" height="${sourceHeight}" fill="${bgColorInput.value || "#141414"}"/>`
      );
    }

    const useRect = isDefaultSquare && mode === "fill";
    const fillAttr = (c) =>
      c.alpha < 0.995 ? `fill="${c.hex}" fill-opacity="${c.alpha.toFixed(3)}"` : `fill="${c.hex}"`;
    const strokeAttr = (c) =>
      c.alpha < 0.995
        ? `stroke="${c.hex}" stroke-opacity="${c.alpha.toFixed(3)}"`
        : `stroke="${c.hex}"`;

    if (useRect) {
      const rw = fmt(drawW);
      const rh = fmt(drawH);
      for (const cell of sampledCells) {
        lines.push(
          `  <rect x="${fmt(cell.x + padX)}" y="${fmt(cell.y + padY)}" width="${rw}" height="${rh}" ${fillAttr(cell)}/>`
        );
      }
    } else {
      const localD = shapesToSvgD(activeShapes, padX, padY, drawW, drawH);
      const strokeProps =
        mode === "stroke" || mode === "both"
          ? ` stroke-width="${fmt(strokePx)}" stroke-linecap="round" stroke-linejoin="round"`
          : "";

      for (const cell of sampledCells) {
        const tx = fmt(cell.x);
        const ty = fmt(cell.y);
        if (mode === "fill") {
          lines.push(`  <path d="${localD}" transform="translate(${tx},${ty})" ${fillAttr(cell)}/>`);
        } else if (mode === "stroke") {
          lines.push(
            `  <path d="${localD}" transform="translate(${tx},${ty})" fill="none" ${strokeAttr(cell)}${strokeProps}/>`
          );
        } else {
          lines.push(
            `  <path d="${localD}" transform="translate(${tx},${ty})" ${fillAttr(cell)} ${strokeAttr(cell)}${strokeProps}/>`
          );
        }
      }
    }

    lines.push("</svg>");
    return lines.join("\n");
  }

  // ===== Download Handler =====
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
    if (!sourceFile || !sourceImageData || sampledCells.length === 0) return;

    const format = formatSelect.value;
    const ext = MIME_TO_EXT[format] || "png";
    const baseName = sourceFile.name.replace(/\.[^/.]+$/, "") || "image";
    const filename = `${baseName}-pixl.${ext}`;

    if (format === "image/svg+xml") {
      if (sampledCells.length > MAX_SVG_CELLS) {
        setStatus(`Too many shapes for SVG (${sampledCells.length.toLocaleString()}).`, true);
        return;
      }
      const svgText = buildSvgString();
      const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
      triggerDownload(blob, filename);
      setStatus(`Downloaded ${filename} (${(blob.size / 1024).toFixed(1)} KB).`);
      return;
    }

    const scale = clamp(Number(exportScaleSelect.value) || 1, 1, 4);
    const maxDim = Math.max(sourceWidth, sourceHeight) * scale;
    if (maxDim > 12000) {
      setStatus("Output dimensions would exceed 12,000 px — pick a lower Raster Scale.", true);
      return;
    }

    const exportCanvas = document.createElement("canvas");
    const forceOpaque = format === "image/jpeg";
    renderToCanvas(exportCanvas, scale, forceOpaque);
    const q = format === "image/png" ? undefined : Number(qualityInput.value) / 100;

    exportCanvas.toBlob(
      (blob) => {
        if (!blob) {
          setStatus("Export failed. Try a lower Raster Scale or different format.", true);
          return;
        }
        triggerDownload(blob, filename);
        setStatus(`Downloaded ${filename} (${(blob.size / 1024).toFixed(1)} KB).`);
      },
      format,
      q
    );
  }

  // ===== File Loading & Reset =====
  let pxSession = 0;

  function loadImageFile(file, shouldSave = true, restoredState = null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Please choose a valid image file (PNG, JPEG, WebP, GIF, or BMP).", true);
      return;
    }

    const mySession = ++pxSession;
    setStatus("Loading image...");
    const tempUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      if (mySession !== pxSession) {
        URL.revokeObjectURL(tempUrl);
        return;
      }

      sourceFile = file;
      sourceWidth = img.naturalWidth;
      sourceHeight = img.naturalHeight;

      const offscreen = document.createElement("canvas");
      offscreen.width = sourceWidth;
      offscreen.height = sourceHeight;
      const ctx = offscreen.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        URL.revokeObjectURL(tempUrl);
        setStatus("Canvas is not available in this browser.", true);
        return;
      }
      ctx.drawImage(img, 0, 0);
      sourceImageData = ctx.getImageData(0, 0, sourceWidth, sourceHeight);
      URL.revokeObjectURL(tempUrl);

      if (restoredState && restoredState.cellW && restoredState.cellH) {
        cellWInput.value = String(restoredState.cellW);
        cellHInput.value = lockSquareInput.checked
          ? String(restoredState.cellW)
          : String(restoredState.cellH);
      } else {
        // Pick a responsive starting pixel size (~48 cells across) so it previews immediately
        const suggested = clamp(Math.round(sourceWidth / 48), 8, 120);
        cellWInput.value = String(suggested);
        cellHInput.value = lockSquareInput.checked ? String(suggested) : String(suggested);
      }

      fileNameEl.textContent = file.name;
      fileNameEl.title = file.name;
      origDimsEl.textContent = `${sourceWidth} × ${sourceHeight} px`;

      dropzone.hidden = true;
      workspaceArea.hidden = false;
      clearBtn.hidden = false;

      refreshMainPreview();

      if (shouldSave && window.AEStore) {
        window.AEStore.saveFile("pixl", file);
        savePixlState();
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      if (mySession !== pxSession) return;
      setStatus("Could not read this image. Your browser may not support its format.", true);
    };

    img.src = tempUrl;
  }

  function clearWorkspace() {
    pxSession += 1;
    clearTimeout(renderTimer);
    sourceFile = null;
    sourceWidth = 0;
    sourceHeight = 0;
    sourceImageData = null;
    sampledCells = [];
    gridCols = 0;
    gridRows = 0;

    fileInput.value = "";
    const ctx = previewCanvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);

    dropzone.hidden = false;
    workspaceArea.hidden = true;
    clearBtn.hidden = true;
    fileNameEl.textContent = "—";
    origDimsEl.textContent = "—";
    gridDimsEl.textContent = "—";
    shapeCountEl.textContent = "—";
    downloadBtn.disabled = true;
    setStatus("");

    if (window.AEStore) {
      window.AEStore.saveFile("pixl", null);
    }
  }

  // ===== Vector Shape Editor Modal =====
  function pushUndo() {
    undoStack.push({
      shapes: cloneShapes(draftShapes),
      name: draftShapeName,
      isDefaultSquare: draftIsDefaultSquare,
      activePathIdx,
    });
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
    updateEditorButtons();
  }

  function updateEditorButtons() {
    edUndoBtn.disabled = undoStack.length === 0;
    edRedoBtn.disabled = redoStack.length === 0;
    edClearBtn.disabled = draftShapes.length === 0;
    const activeShape = draftShapes[activePathIdx];
    edClosePathBtn.disabled = !(activeShape && !activeShape.closed && activeShape.nodes.length >= 2);
    edApplyBtn.disabled = !draftShapes.some((s) => s.nodes.length >= 2);

    const closedCount = draftShapes.filter((s) => s.closed).length;
    const nodeTotal = draftShapes.reduce((sum, s) => sum + s.nodes.length, 0);
    edPathInfoEl.textContent =
      draftShapes.length === 0
        ? "No shape drawn yet."
        : `${draftShapes.length} path${draftShapes.length > 1 ? "s" : ""} (${closedCount} closed) · ${nodeTotal} nodes`;
  }

  function setEditorTool(tool) {
    editorTool = tool;
    toolPenBtn.classList.toggle("active", tool === "pen");
    toolPencilBtn.classList.toggle("active", tool === "pencil");
    toolSelectBtn.classList.toggle("active", tool === "select");
    edCanvas.classList.toggle("is-select", tool === "select");

    const hints = {
      pen: "Click for sharp corners · click & drag for Bezier curves · click the first dot or press Enter to close.",
      pencil: "Click & drag freehand to draw a smooth editable shape.",
      select: "Drag any node to move it · drag handles to bend curves (hold Alt to break symmetry) · Del removes selected node.",
    };
    edHintEl.textContent = hints[tool] || "";
    drawEditorCanvas();
  }

  function setupEditorCanvasSize() {
    const { cw, ch } = getCellDimensions();
    const maxArtW = 420;
    const maxArtH = 260;
    const scale = Math.min(maxArtW / cw, maxArtH / ch);
    const artW = Math.max(60, Math.round(cw * scale));
    const artH = Math.max(60, Math.round(ch * scale));

    edArtboard = { x: ARTBOARD_PAD, y: ARTBOARD_PAD, w: artW, h: artH };
    edCssW = artW + ARTBOARD_PAD * 2;
    edCssH = artH + ARTBOARD_PAD * 2;

    const dpr = window.devicePixelRatio || 1;
    edCanvas.width = edCssW * dpr;
    edCanvas.height = edCssH * dpr;
    edCanvas.style.width = `${edCssW}px`;
    edCanvas.style.height = `${edCssH}px`;
    edDimsInfoEl.textContent = `Cell ratio: ${cw} × ${ch} px`;
  }

  function getEditorPointerNorm(event, applySnap = false) {
    const rect = edCanvas.getBoundingClientRect();
    const scaleX = edCssW / rect.width;
    const scaleY = edCssH / rect.height;
    const cx = (event.clientX - rect.left) * scaleX;
    const cy = (event.clientY - rect.top) * scaleY;

    let nx = (cx - edArtboard.x) / edArtboard.w;
    let ny = (cy - edArtboard.y) / edArtboard.h;

    if (applySnap && edSnapInput.checked) {
      nx = Math.round(nx * GRID_DIVS) / GRID_DIVS;
      ny = Math.round(ny * GRID_DIVS) / GRID_DIVS;
    }

    return {
      nx: clamp(nx, -0.25, 1.25),
      ny: clamp(ny, -0.25, 1.25),
      cx,
      cy,
    };
  }

  function normToEdPx(nx, ny) {
    return {
      x: edArtboard.x + nx * edArtboard.w,
      y: edArtboard.y + ny * edArtboard.h,
    };
  }

  function renderTilePreview() {
    const ctx = edTilePreview.getContext("2d");
    if (!ctx) return;

    const { cw, ch } = getCellDimensions();
    const dpr = window.devicePixelRatio || 1;
    const cssW = 144;
    const cssH = 108;
    edTilePreview.width = cssW * dpr;
    edTilePreview.height = cssH * dpr;
    edTilePreview.style.width = `${cssW}px`;
    edTilePreview.style.height = `${cssH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    if (!bgTransparentInput.checked) {
      ctx.fillStyle = bgColorInput.value || "#141414";
      ctx.fillRect(0, 0, cssW, cssH);
    }

    const cols = 4;
    const rows = 3;
    const scale = Math.min((cssW - 12) / (cols * cw), (cssH - 12) / (rows * ch));
    const drawCellW = cw * scale;
    const drawCellH = ch * scale;
    const startX = (cssW - drawCellW * cols) / 2;
    const startY = (cssH - drawCellH * rows) / 2;
    const gapPct = clamp(Number(gapInput.value) || 0, 0, 40);
    const gapPx = (gapPct / 100) * Math.min(drawCellW, drawCellH);
    const innerW = Math.max(1, drawCellW - gapPx);
    const innerH = Math.max(1, drawCellH - gapPx);
    const pX = (drawCellW - innerW) / 2;
    const pY = (drawCellH - innerH) / 2;

    const fallbackPalette = [
      "#e85d3f", "#f29e4c", "#f4d35e", "#4ea8de",
      "#5e60ce", "#43aa8b", "#f77f00", "#90be6d",
      "#f94144", "#277da1", "#f8961e", "#577590",
    ];

    const colors = [];
    if (sampledCells.length > 0) {
      const step = Math.max(1, Math.floor(sampledCells.length / (cols * rows)));
      for (let i = 0; i < cols * rows; i++) {
        const cell = sampledCells[Math.min(i * step, sampledCells.length - 1)];
        colors.push(cell.hex);
      }
    } else {
      colors.push(...fallbackPalette);
    }

    const mode = renderModeSelect.value;
    const strokePx = Math.max(0.75, (Number(strokeWidthInput.value) / 100) * Math.min(innerW, innerH));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = strokePx;

    const validShapes = draftShapes.filter((s) => s.nodes.length >= 2);
    if (!validShapes.length) return;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = startX + c * drawCellW + pX;
        const y = startY + r * drawCellH + pY;
        const color = colors[(r * cols + c) % colors.length];
        ctx.beginPath();
        for (const s of validShapes) {
          traceShapeOnCtx(ctx, s, x, y, innerW, innerH);
        }
        if (mode === "fill" || mode === "both") {
          ctx.fillStyle = color;
          ctx.fill();
        }
        if (mode === "stroke" || mode === "both") {
          ctx.strokeStyle = color;
          ctx.stroke();
        }
      }
    }
  }

  function drawEditorCanvas() {
    const ctx = edCanvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, edCssW, edCssH);

    const theme = getThemeColors();
    const { x: ax, y: ay, w: aw, h: ah } = edArtboard;

    // Outer margin fill
    ctx.fillStyle = theme.bgSecondary;
    ctx.fillRect(0, 0, edCssW, edCssH);

    // Artboard (pixel cell) background
    ctx.fillStyle = theme.bg;
    ctx.fillRect(ax, ay, aw, ah);

    // Subtle 8×8 grid inside cell
    ctx.strokeStyle = "rgba(128, 128, 128, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < GRID_DIVS; i++) {
      const gx = ax + (aw * i) / GRID_DIVS;
      const gy = ay + (ah * i) / GRID_DIVS;
      ctx.moveTo(gx, ay);
      ctx.lineTo(gx, ay + ah);
      ctx.moveTo(ax, gy);
      ctx.lineTo(ax + aw, gy);
    }
    ctx.stroke();

    // Dashed cell boundary outline
    ctx.save();
    ctx.strokeStyle = theme.textMuted;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(ax + 0.5, ay + 0.5, aw - 1, ah - 1);
    ctx.restore();

    // Render all draft shapes
    for (let si = 0; si < draftShapes.length; si++) {
      const shape = draftShapes[si];
      if (!shape.nodes.length) continue;

      ctx.beginPath();
      traceShapeOnCtx(ctx, shape, ax, ay, aw, ah);

      if (shape.closed && shape.nodes.length >= 3) {
        ctx.fillStyle = "rgba(47, 124, 246, 0.22)";
        if (document.documentElement.getAttribute("data-theme") === "orange") {
          ctx.fillStyle = "rgba(255, 119, 34, 0.24)";
        }
        ctx.fill();
      }
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // Active Pencil raw freehand preview
    if (edDrag && edDrag.type === "pencil" && edDrag.rawPts.length >= 2) {
      ctx.beginPath();
      const p0 = normToEdPx(edDrag.rawPts[0].x, edDrag.rawPts[0].y);
      ctx.moveTo(p0.x, p0.y);
      for (let i = 1; i < edDrag.rawPts.length; i++) {
        const pi = normToEdPx(edDrag.rawPts[i].x, edDrag.rawPts[i].y);
        ctx.lineTo(pi.x, pi.y);
      }
      ctx.strokeStyle = theme.accent;
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();
    }

    // Active Pen rubber-band curve to cursor
    if (editorTool === "pen" && !edDrag && edPointerPos && activePathIdx >= 0) {
      const activeShape = draftShapes[activePathIdx];
      if (activeShape && !activeShape.closed && activeShape.nodes.length > 0) {
        const last = activeShape.nodes[activeShape.nodes.length - 1];
        const first = activeShape.nodes[0];
        const target = edHoverFirst ? { nx: first.x, ny: first.y } : edPointerPos;
        const pLast = normToEdPx(last.x, last.y);
        const pOut = normToEdPx(last.outX, last.outY);
        const pTarget = normToEdPx(target.nx, target.ny);
        ctx.save();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pLast.x, pLast.y);
        ctx.bezierCurveTo(pOut.x, pOut.y, pTarget.x, pTarget.y, pTarget.x, pTarget.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Draw Bezier handles and anchor points
    const showHandles = editorTool === "select" || editorTool === "pen";
    for (let si = 0; si < draftShapes.length; si++) {
      const shape = draftShapes[si];
      const isActivePen = editorTool === "pen" && si === activePathIdx;

      for (let ni = 0; ni < shape.nodes.length; ni++) {
        const n = shape.nodes[ni];
        const pn = normToEdPx(n.x, n.y);
        const pIn = normToEdPx(n.inX, n.inY);
        const pOut = normToEdPx(n.outX, n.outY);

        if (showHandles) {
          const hasIn = !isAlmostSamePoint(n.inX, n.inY, n.x, n.y);
          const hasOut = !isAlmostSamePoint(n.outX, n.outY, n.x, n.y);
          const showForNode =
            editorTool === "select" ||
            (isActivePen && (ni === shape.nodes.length - 1 || hasIn || hasOut));

          if (showForNode && (hasIn || hasOut)) {
            ctx.strokeStyle = theme.textMuted;
            ctx.lineWidth = 1;
            ctx.beginPath();
            if (hasIn) {
              ctx.moveTo(pn.x, pn.y);
              ctx.lineTo(pIn.x, pIn.y);
            }
            if (hasOut) {
              ctx.moveTo(pn.x, pn.y);
              ctx.lineTo(pOut.x, pOut.y);
            }
            ctx.stroke();

            if (hasIn) {
              ctx.beginPath();
              ctx.arc(pIn.x, pIn.y, 4, 0, Math.PI * 2);
              ctx.fillStyle = theme.bg;
              ctx.fill();
              ctx.strokeStyle = theme.accent;
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
            if (hasOut) {
              ctx.beginPath();
              ctx.arc(pOut.x, pOut.y, 4, 0, Math.PI * 2);
              ctx.fillStyle = theme.bg;
              ctx.fill();
              ctx.strokeStyle = theme.accent;
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
          }
        }

        const isSelected =
          selectedNodeRef && selectedNodeRef.shapeIdx === si && selectedNodeRef.nodeIdx === ni;
        const isFirstCloseTarget = isActivePen && ni === 0 && edHoverFirst;

        if (isFirstCloseTarget) {
          ctx.beginPath();
          ctx.arc(pn.x, pn.y, 8, 0, Math.PI * 2);
          ctx.strokeStyle = theme.accent;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.fillStyle = isSelected ? theme.accent : "#ffffff";
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        ctx.rect(pn.x - 4, pn.y - 4, 8, 8);
        ctx.fill();
        ctx.stroke();
      }
    }

    renderTilePreview();
    updateEditorButtons();
  }

  function finishActivePenPath(closeIt = true) {
    if (activePathIdx < 0) return false;
    const shape = draftShapes[activePathIdx];
    if (!shape) {
      activePathIdx = -1;
      return false;
    }
    if (shape.nodes.length < 2) {
      draftShapes.splice(activePathIdx, 1);
    } else if (closeIt && shape.nodes.length >= 3) {
      shape.closed = true;
    }
    activePathIdx = -1;
    edHoverFirst = false;
    drawEditorCanvas();
    return true;
  }

  function findHitTarget(cx, cy) {
    // Check handles first in Select mode
    for (let si = draftShapes.length - 1; si >= 0; si--) {
      const shape = draftShapes[si];
      for (let ni = shape.nodes.length - 1; ni >= 0; ni--) {
        const n = shape.nodes[ni];
        if (!isAlmostSamePoint(n.inX, n.inY, n.x, n.y)) {
          const pIn = normToEdPx(n.inX, n.inY);
          if (Math.hypot(cx - pIn.x, cy - pIn.y) <= HIT_RADIUS_PX) {
            return { kind: "handle", side: "in", shapeIdx: si, nodeIdx: ni };
          }
        }
        if (!isAlmostSamePoint(n.outX, n.outY, n.x, n.y)) {
          const pOut = normToEdPx(n.outX, n.outY);
          if (Math.hypot(cx - pOut.x, cy - pOut.y) <= HIT_RADIUS_PX) {
            return { kind: "handle", side: "out", shapeIdx: si, nodeIdx: ni };
          }
        }
      }
    }
    // Check anchor nodes
    for (let si = draftShapes.length - 1; si >= 0; si--) {
      const shape = draftShapes[si];
      for (let ni = shape.nodes.length - 1; ni >= 0; ni--) {
        const n = shape.nodes[ni];
        const pn = normToEdPx(n.x, n.y);
        if (Math.hypot(cx - pn.x, cy - pn.y) <= HIT_RADIUS_PX) {
          return { kind: "node", shapeIdx: si, nodeIdx: ni };
        }
      }
    }
    return null;
  }

  function deleteSelectedNode() {
    if (!selectedNodeRef) return;
    const { shapeIdx, nodeIdx } = selectedNodeRef;
    const shape = draftShapes[shapeIdx];
    if (!shape) return;
    pushUndo();
    shape.nodes.splice(nodeIdx, 1);
    if (shape.nodes.length < 2) {
      draftShapes.splice(shapeIdx, 1);
      if (activePathIdx === shapeIdx) activePathIdx = -1;
    }
    selectedNodeRef = null;
    draftShapeName = "Custom shape";
    draftIsDefaultSquare = false;
    drawEditorCanvas();
  }

  function openShapeEditor() {
    draftShapes = cloneShapes(activeShapes);
    draftShapeName = activeShapeName;
    draftIsDefaultSquare = isDefaultSquare;
    activePathIdx = -1;
    selectedNodeRef = null;
    undoStack = [];
    redoStack = [];
    edPointerPos = null;
    edHoverFirst = false;
    edDrag = null;

    editorModal.hidden = false;
    setupEditorCanvasSize();
    setEditorTool(editorTool);
  }

  function closeShapeEditor() {
    edDrag = null;
    editorModal.hidden = true;
    openEditorBtn.focus();
  }

  function applyDraftShape() {
    finishActivePenPath(true);
    const valid = draftShapes.filter((s) => s.nodes.length >= 2);
    if (valid.length === 0) return;

    activeShapes = cloneShapes(valid);
    activeShapeName = draftShapeName;
    isDefaultSquare = draftIsDefaultSquare;

    closeShapeEditor();
    refreshMainPreview();
  }

  // ===== Editor Pointer Events =====
  edCanvas.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    const snap = editorTool === "pen" || editorTool === "select";
    const pt = getEditorPointerNorm(event, snap);
    const rawPt = getEditorPointerNorm(event, false);

    try {
      edCanvas.setPointerCapture(event.pointerId);
    } catch {
      // Ignore
    }

    if (editorTool === "pen") {
      // Check if closing the active pen path
      if (activePathIdx >= 0) {
        const shape = draftShapes[activePathIdx];
        if (shape && !shape.closed && shape.nodes.length >= 2) {
          const pFirst = normToEdPx(shape.nodes[0].x, shape.nodes[0].y);
          if (Math.hypot(rawPt.cx - pFirst.x, rawPt.cy - pFirst.y) <= HIT_RADIUS_PX + 3) {
            pushUndo();
            shape.closed = true;
            activePathIdx = -1;
            edHoverFirst = false;
            draftShapeName = "Custom shape";
            draftIsDefaultSquare = false;
            drawEditorCanvas();
            return;
          }
        }
      }

      pushUndo();
      if (activePathIdx < 0 || !draftShapes[activePathIdx] || draftShapes[activePathIdx].closed) {
        draftShapes.push({ closed: false, nodes: [] });
        activePathIdx = draftShapes.length - 1;
      }

      const clampedX = clamp(pt.nx, 0, 1);
      const clampedY = clamp(pt.ny, 0, 1);
      const newNode = makeCornerNode(clampedX, clampedY);
      const targetShape = draftShapes[activePathIdx];
      targetShape.nodes.push(newNode);
      const ni = targetShape.nodes.length - 1;

      selectedNodeRef = { shapeIdx: activePathIdx, nodeIdx: ni };
      draftShapeName = "Custom shape";
      draftIsDefaultSquare = false;

      edDrag = {
        pointerId: event.pointerId,
        type: "pen-handle",
        shapeIdx: activePathIdx,
        nodeIdx: ni,
      };
      drawEditorCanvas();
      return;
    }

    if (editorTool === "pencil") {
      if (activePathIdx >= 0) finishActivePenPath(true);
      edDrag = {
        pointerId: event.pointerId,
        type: "pencil",
        rawPts: [{ x: clamp(rawPt.nx, 0, 1), y: clamp(rawPt.ny, 0, 1) }],
      };
      drawEditorCanvas();
      return;
    }

    if (editorTool === "select") {
      const hit = findHitTarget(rawPt.cx, rawPt.cy);
      if (!hit) {
        selectedNodeRef = null;
        drawEditorCanvas();
        return;
      }
      pushUndo();
      selectedNodeRef = { shapeIdx: hit.shapeIdx, nodeIdx: hit.nodeIdx };
      const node = draftShapes[hit.shapeIdx].nodes[hit.nodeIdx];
      edDrag = {
        pointerId: event.pointerId,
        type: hit.kind,
        side: hit.side,
        shapeIdx: hit.shapeIdx,
        nodeIdx: hit.nodeIdx,
        startNode: { ...node },
      };
      drawEditorCanvas();
    }
  });

  edCanvas.addEventListener("pointermove", (event) => {
    const rawPt = getEditorPointerNorm(event, false);
    edPointerPos = { nx: rawPt.nx, ny: rawPt.ny };

    if (!edDrag) {
      if (editorTool === "pen" && activePathIdx >= 0) {
        const shape = draftShapes[activePathIdx];
        if (shape && !shape.closed && shape.nodes.length >= 2) {
          const pFirst = normToEdPx(shape.nodes[0].x, shape.nodes[0].y);
          edHoverFirst = Math.hypot(rawPt.cx - pFirst.x, rawPt.cy - pFirst.y) <= HIT_RADIUS_PX + 3;
        } else {
          edHoverFirst = false;
        }
        drawEditorCanvas();
      }
      return;
    }

    if (event.pointerId !== edDrag.pointerId) return;

    if (edDrag.type === "pen-handle") {
      const node = draftShapes[edDrag.shapeIdx]?.nodes[edDrag.nodeIdx];
      if (!node) return;
      const dist = Math.hypot(rawPt.nx - node.x, rawPt.ny - node.y);
      if (dist > 0.015) {
        node.outX = rawPt.nx;
        node.outY = rawPt.ny;
        node.inX = 2 * node.x - rawPt.nx;
        node.inY = 2 * node.y - rawPt.ny;
      }
      drawEditorCanvas();
      return;
    }

    if (edDrag.type === "pencil") {
      const nx = clamp(rawPt.nx, 0, 1);
      const ny = clamp(rawPt.ny, 0, 1);
      const last = edDrag.rawPts[edDrag.rawPts.length - 1];
      if (Math.hypot(nx - last.x, ny - last.y) >= 0.012) {
        edDrag.rawPts.push({ x: nx, y: ny });
        drawEditorCanvas();
      }
      return;
    }

    if (edDrag.type === "node") {
      const pt = getEditorPointerNorm(event, true);
      const node = draftShapes[edDrag.shapeIdx]?.nodes[edDrag.nodeIdx];
      if (!node) return;
      const nx = clamp(pt.nx, 0, 1);
      const ny = clamp(pt.ny, 0, 1);
      const dx = nx - edDrag.startNode.x;
      const dy = ny - edDrag.startNode.y;
      node.x = nx;
      node.y = ny;
      node.inX = edDrag.startNode.inX + dx;
      node.inY = edDrag.startNode.inY + dy;
      node.outX = edDrag.startNode.outX + dx;
      node.outY = edDrag.startNode.outY + dy;
      draftShapeName = "Custom shape";
      draftIsDefaultSquare = false;
      drawEditorCanvas();
      return;
    }

    if (edDrag.type === "handle") {
      const node = draftShapes[edDrag.shapeIdx]?.nodes[edDrag.nodeIdx];
      if (!node) return;
      if (edDrag.side === "out") {
        node.outX = rawPt.nx;
        node.outY = rawPt.ny;
        if (!event.altKey) {
          const dx = rawPt.nx - node.x;
          const dy = rawPt.ny - node.y;
          const inLen = Math.hypot(edDrag.startNode.inX - node.x, edDrag.startNode.inY - node.y);
          const outLen = Math.hypot(dx, dy);
          if (outLen > 1e-4 && inLen > 1e-4) {
            node.inX = node.x - (dx / outLen) * inLen;
            node.inY = node.y - (dy / outLen) * inLen;
          }
        }
      } else {
        node.inX = rawPt.nx;
        node.inY = rawPt.ny;
        if (!event.altKey) {
          const dx = rawPt.nx - node.x;
          const dy = rawPt.ny - node.y;
          const outLen = Math.hypot(edDrag.startNode.outX - node.x, edDrag.startNode.outY - node.y);
          const inLen = Math.hypot(dx, dy);
          if (inLen > 1e-4 && outLen > 1e-4) {
            node.outX = node.x - (dx / inLen) * outLen;
            node.outY = node.y - (dy / inLen) * outLen;
          }
        }
      }
      draftShapeName = "Custom shape";
      draftIsDefaultSquare = false;
      drawEditorCanvas();
    }
  });

  function onEdPointerUp(event) {
    if (!edDrag || event.pointerId !== edDrag.pointerId) return;
    const ended = edDrag;
    edDrag = null;

    try {
      edCanvas.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore
    }

    if (ended.type === "pencil" && ended.rawPts.length >= 2) {
      const shape = pointsToSmoothShape(ended.rawPts, edAutoCloseInput.checked);
      if (shape) {
        pushUndo();
        draftShapes.push(shape);
        draftShapeName = "Custom shape";
        draftIsDefaultSquare = false;
      }
    }

    drawEditorCanvas();
  }

  edCanvas.addEventListener("pointerup", onEdPointerUp);
  edCanvas.addEventListener("pointercancel", onEdPointerUp);

  edCanvas.addEventListener("pointerleave", () => {
    edPointerPos = null;
    edHoverFirst = false;
    if (!edDrag) drawEditorCanvas();
  });

  edCanvas.addEventListener("dblclick", () => {
    if (editorTool === "pen" && activePathIdx >= 0) {
      pushUndo();
      finishActivePenPath(true);
    }
  });

  // ===== Editor Toolbar & Keyboard Shortcuts =====
  toolPenBtn.addEventListener("click", () => setEditorTool("pen"));
  toolPencilBtn.addEventListener("click", () => {
    if (activePathIdx >= 0) finishActivePenPath(true);
    setEditorTool("pencil");
  });
  toolSelectBtn.addEventListener("click", () => {
    if (activePathIdx >= 0) finishActivePenPath(false);
    setEditorTool("select");
  });

  edClosePathBtn.addEventListener("click", () => {
    if (activePathIdx >= 0) {
      pushUndo();
      finishActivePenPath(true);
    }
  });

  edUndoBtn.addEventListener("click", () => {
    if (!undoStack.length) return;
    redoStack.push({
      shapes: cloneShapes(draftShapes),
      name: draftShapeName,
      isDefaultSquare: draftIsDefaultSquare,
      activePathIdx,
    });
    const prev = undoStack.pop();
    draftShapes = prev.shapes;
    draftShapeName = prev.name;
    draftIsDefaultSquare = prev.isDefaultSquare;
    activePathIdx = prev.activePathIdx;
    selectedNodeRef = null;
    drawEditorCanvas();
  });

  edRedoBtn.addEventListener("click", () => {
    if (!redoStack.length) return;
    undoStack.push({
      shapes: cloneShapes(draftShapes),
      name: draftShapeName,
      isDefaultSquare: draftIsDefaultSquare,
      activePathIdx,
    });
    const next = redoStack.pop();
    draftShapes = next.shapes;
    draftShapeName = next.name;
    draftIsDefaultSquare = next.isDefaultSquare;
    activePathIdx = next.activePathIdx;
    selectedNodeRef = null;
    drawEditorCanvas();
  });

  edClearBtn.addEventListener("click", () => {
    if (!draftShapes.length) return;
    pushUndo();
    draftShapes = [];
    activePathIdx = -1;
    selectedNodeRef = null;
    draftShapeName = "Custom shape";
    draftIsDefaultSquare = false;
    drawEditorCanvas();
  });

  edPresets.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-preset]");
    if (!btn) return;
    const preset = btn.dataset.preset;
    pushUndo();
    draftShapes = createPresetShapes(preset);
    activePathIdx = -1;
    selectedNodeRef = null;
    const label = btn.textContent.trim();
    draftShapeName = preset === "square" ? "Square (default)" : label;
    draftIsDefaultSquare = preset === "square";
    drawEditorCanvas();
  });

  editorCloseBtn.addEventListener("click", closeShapeEditor);
  edCancelBtn.addEventListener("click", closeShapeEditor);
  edApplyBtn.addEventListener("click", applyDraftShape);

  editorModal.addEventListener("click", (event) => {
    if (event.target === editorModal) closeShapeEditor();
  });

  // Capture Escape and tool shortcuts while shape editor is open
  window.addEventListener(
    "keydown",
    (event) => {
      if (editorModal.hidden) return;
      const settingsModal = document.getElementById("settings-modal");
      if (settingsModal && !settingsModal.hidden) return;

      const key = event.key.toLowerCase();
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        if (activePathIdx >= 0) {
          finishActivePenPath(false);
        } else {
          closeShapeEditor();
        }
        return;
      }

      if (event.key === "Enter" && activePathIdx >= 0) {
        event.preventDefault();
        pushUndo();
        finishActivePenPath(true);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && key === "z") {
        event.preventDefault();
        if (event.shiftKey) edRedoBtn.click();
        else edUndoBtn.click();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && key === "y") {
        event.preventDefault();
        edRedoBtn.click();
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        if (selectedNodeRef) {
          event.preventDefault();
          deleteSelectedNode();
        }
        return;
      }

      if (key === "p") setEditorTool("pen");
      else if (key === "n" || key === "b") toolPencilBtn.click();
      else if (key === "a") toolSelectBtn.click();
    },
    true
  );

  // ===== Main Workspace Event Listeners =====
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) loadImageFile(file);
  });

  dropzone.addEventListener("dragover", (event) => {
    event.preventDefault();
    dropzone.classList.add("dragover");
  });

  dropzone.addEventListener("dragleave", () => {
    dropzone.classList.remove("dragover");
  });

  dropzone.addEventListener("drop", (event) => {
    event.preventDefault();
    dropzone.classList.remove("dragover");
    const file = event.dataTransfer?.files?.[0];
    if (file) loadImageFile(file);
  });

  clearBtn.addEventListener("click", clearWorkspace);

  cellWInput.addEventListener("input", () => {
    if (lockSquareInput.checked) {
      cellHInput.value = cellWInput.value;
    }
    scheduleRender();
  });

  cellHInput.addEventListener("input", () => {
    if (lockSquareInput.checked) {
      cellWInput.value = cellHInput.value;
    }
    scheduleRender();
  });

  lockSquareInput.addEventListener("change", () => {
    if (lockSquareInput.checked) {
      cellHInput.value = cellWInput.value;
    }
    scheduleRender(0);
  });

  gapInput.addEventListener("input", () => {
    gapValueEl.textContent = `${gapInput.value}%`;
    scheduleRender(60);
  });

  openEditorBtn.addEventListener("click", openShapeEditor);

  resetShapeBtn.addEventListener("click", () => {
    activeShapes = createPresetShapes("square");
    activeShapeName = "Square (default)";
    isDefaultSquare = true;
    refreshMainPreview();
  });

  renderModeSelect.addEventListener("change", () => {
    updateControlVisibility();
    scheduleRender(0);
  });

  strokeWidthInput.addEventListener("input", () => {
    strokeWidthValueEl.textContent = `${strokeWidthInput.value}%`;
    scheduleRender(60);
  });

  bgTransparentInput.addEventListener("change", () => {
    updateControlVisibility();
    scheduleRender(0);
  });

  bgColorInput.addEventListener("input", () => {
    bgHexEl.textContent = bgColorInput.value.toUpperCase();
    scheduleRender(80);
  });

  formatSelect.addEventListener("change", () => {
    updateControlVisibility();
    scheduleRender(0);
  });

  qualityInput.addEventListener("input", () => {
    qualityValueEl.textContent = `${qualityInput.value}%`;
  });

  downloadBtn.addEventListener("click", handleDownload);

let isRestoringPx = false;

  function savePixlState() {
    if (isRestoringPx || !window.AEStore) return;
    window.AEStore.saveState("pixl", {
      cellW: cellWInput.value,
      cellH: cellHInput.value,
      lockSquare: lockSquareInput.checked,
      gap: gapInput.value,
      activeShapes: cloneShapes(activeShapes),
      activeShapeName,
      isDefaultSquare,
      renderMode: renderModeSelect.value,
      strokeWidth: strokeWidthInput.value,
      bgTransparent: bgTransparentInput.checked,
      bgColor: bgColorInput.value,
      format: formatSelect.value,
      exportScale: exportScaleSelect.value,
      quality: qualityInput.value,
    });
  }

  exportScaleSelect.addEventListener("change", savePixlState);
  qualityInput.addEventListener("input", savePixlState);

  async function restorePixlState() {
    if (!window.AEStore) return;
    const startSession = pxSession;
    const [savedState, savedFile] = await Promise.all([
      window.AEStore.loadState("pixl"),
      window.AEStore.loadFile("pixl"),
    ]);
    if (startSession !== pxSession) return;

    isRestoringPx = true;
    if (savedState) {
      if (typeof savedState.lockSquare === "boolean") lockSquareInput.checked = savedState.lockSquare;
      if (savedState.cellW !== undefined) cellWInput.value = savedState.cellW;
      if (savedState.cellH !== undefined) cellHInput.value = savedState.cellH;
      if (savedState.gap !== undefined) {
        gapInput.value = savedState.gap;
        gapValueEl.textContent = `${savedState.gap}%`;
      }
      if (Array.isArray(savedState.activeShapes) && savedState.activeShapes.length > 0) {
        activeShapes = cloneShapes(savedState.activeShapes);
        activeShapeName = savedState.activeShapeName || "Custom shape";
        isDefaultSquare = Boolean(savedState.isDefaultSquare);
      }
      if (savedState.renderMode) renderModeSelect.value = savedState.renderMode;
      if (savedState.strokeWidth !== undefined) {
        strokeWidthInput.value = savedState.strokeWidth;
        strokeWidthValueEl.textContent = `${savedState.strokeWidth}%`;
      }
      if (typeof savedState.bgTransparent === "boolean") bgTransparentInput.checked = savedState.bgTransparent;
      if (savedState.bgColor) {
        bgColorInput.value = savedState.bgColor;
        bgHexEl.textContent = savedState.bgColor.toUpperCase();
      }
      if (savedState.format) formatSelect.value = savedState.format;
      if (savedState.exportScale) exportScaleSelect.value = savedState.exportScale;
      if (savedState.quality !== undefined) {
        qualityInput.value = savedState.quality;
        qualityValueEl.textContent = `${savedState.quality}%`;
      }
      updateControlVisibility();
      renderShapeThumb();
    }
    isRestoringPx = false;

    if (savedFile && !sourceFile) {
      loadImageFile(savedFile, false, savedState);
    }
  }

  // Initialize UI & restore last session
  updateControlVisibility();
  renderShapeThumb();
  restorePixlState();
})();
