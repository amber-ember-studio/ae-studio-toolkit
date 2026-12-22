(() => {
  // ===== Extensible Effects Registry =====
  const EFFECTS = {
    blur: {
      id: "blur",
      name: "Blur",
      badge: "BL",
      defaults: { strength: 16, opacity: 100 },
      controls: [
        { key: "strength", label: "Blur Strength", min: 0, max: 60, step: 1, unit: " px" },
        { key: "opacity", label: "Opacity", min: 0, max: 100, step: 1, unit: "%" },
      ],
      apply(ctx, srcCanvas, params) {
        ctx.save();
        ctx.filter = `blur(${params.strength}px)`;
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();
      },
    },
    frost: {
      id: "frost",
      name: "Frosted Glass",
      badge: "FG",
      defaults: { frost: 14, blur: 12, opacity: 100 },
      controls: [
        { key: "frost", label: "Frost Amount", min: 0, max: 40, step: 1, unit: "" },
        { key: "blur", label: "Blur Strength", min: 0, max: 40, step: 1, unit: " px" },
        { key: "opacity", label: "Opacity", min: 0, max: 100, step: 1, unit: "%" },
      ],
      apply(ctx, srcCanvas, params) {
        ctx.save();
        ctx.filter = `blur(${params.blur}px) brightness(1.06) saturate(1.12)`;
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();
        if (params.frost > 0) {
          ctx.save();
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.45, params.frost * 0.01)})`;
          ctx.fillRect(0, 0, srcCanvas.width, srcCanvas.height);
          ctx.restore();
        }
      },
    },
    invert: {
      id: "invert",
      name: "Invert Colours",
      badge: "IN",
      defaults: { opacity: 100 },
      controls: [
        { key: "opacity", label: "Opacity", min: 0, max: 100, step: 1, unit: "%" },
      ],
      apply(ctx, srcCanvas) {
        ctx.save();
        ctx.filter = "invert(100%)";
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();
      },
    },
    bw: {
      id: "bw",
      name: "Black & White",
      badge: "BW",
      defaults: { contrast: 140, opacity: 100 },
      controls: [
        { key: "contrast", label: "Contrast", min: 100, max: 260, step: 1, unit: "%" },
        { key: "opacity", label: "Effect Strength", min: 0, max: 100, step: 1, unit: "%" },
      ],
      apply(ctx, srcCanvas, params) {
        ctx.save();
        ctx.filter = `grayscale(100%) contrast(${params.contrast}%)`;
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();
      },
    },
    grayscale: {
      id: "grayscale",
      name: "Grayscale",
      badge: "GS",
      defaults: { saturation: 0, opacity: 100 },
      controls: [
        { key: "saturation", label: "Saturation", min: 0, max: 100, step: 1, unit: "%" },
        { key: "opacity", label: "Opacity", min: 0, max: 100, step: 1, unit: "%" },
      ],
      apply(ctx, srcCanvas, params) {
        ctx.save();
        ctx.filter = `saturate(${params.saturation}%)`;
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();
      },
    },
    colourshift: {
      id: "colourshift",
      name: "Colour Shift",
      badge: "CS",
      defaults: { hue: 90, saturate: 130, opacity: 100 },
      controls: [
        { key: "hue", label: "Hue Shift", min: -180, max: 180, step: 1, unit: "°" },
        { key: "saturate", label: "Channel Intensity", min: 0, max: 220, step: 1, unit: "%" },
        { key: "opacity", label: "Opacity", min: 0, max: 100, step: 1, unit: "%" },
      ],
      apply(ctx, srcCanvas, params) {
        ctx.save();
        ctx.filter = `hue-rotate(${params.hue}deg) saturate(${params.saturate}%)`;
        ctx.drawImage(srcCanvas, 0, 0);
        ctx.restore();
      },
    },
  };

  const EFFECT_LIST = Object.values(EFFECTS);

  // ===== State =====
  const state = {
    image: null,
    fileName: "",
    windows: [],
    selectedId: null,
    selectedNodeIndex: null,
    tool: "select", // "select" | "direct" | "pen"
    penPoints: [],
    penDragging: false,
    clipboard: null,
    history: [],
    future: [],
    nextId: 1,
    drag: null,
  };

  // Reusable offscreen canvases
  const workCanvas = document.createElement("canvas");
  const workCtx = workCanvas.getContext("2d");
  const fxCanvas = document.createElement("canvas");
  const fxCtx = fxCanvas.getContext("2d");
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d");

  // ===== DOM References =====
  const dropzone = document.getElementById("wfx-dropzone");
  const fileInput = document.getElementById("wfx-file-input");
  const stageArea = document.getElementById("wfx-stage-area");
  const canvasBox = document.getElementById("wfx-canvas-box");
  const canvas = document.getElementById("wfx-canvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.getElementById("wfx-overlay");

  const toolSelectBtn = document.getElementById("wfx-tool-select");
  const toolDirectBtn = document.getElementById("wfx-tool-direct");
  const toolPenBtn = document.getElementById("wfx-tool-pen");

  const canvasMeta = document.getElementById("wfx-canvas-meta");
  const infoName = document.getElementById("wfx-info-name");
  const infoDims = document.getElementById("wfx-info-dims");
  const infoCount = document.getElementById("wfx-info-count");
  const changeBtn = document.getElementById("wfx-change-btn");
  const clearBtn = document.getElementById("wfx-clear-btn");

  const undoBtn = document.getElementById("wfx-undo-btn");
  const redoBtn = document.getElementById("wfx-redo-btn");

  const effectsGrid = document.getElementById("wfx-effects-grid");
  const propsEmpty = document.getElementById("wfx-props-empty");
  const propsPanel = document.getElementById("wfx-props-panel");
  const effectSelect = document.getElementById("wfx-effect-select");
  const effectControls = document.getElementById("wfx-effect-controls");
  const visBtn = document.getElementById("wfx-vis-btn");

  const featherInput = document.getElementById("wfx-feather");
  const featherVal = document.getElementById("wfx-feather-val");
  const radiusAllInput = document.getElementById("wfx-radius-all");
  const radiusAllVal = document.getElementById("wfx-radius-all-val");
  const rTL = document.getElementById("wfx-r-tl");
  const rTR = document.getElementById("wfx-r-tr");
  const rBR = document.getElementById("wfx-r-br");
  const rBL = document.getElementById("wfx-r-bl");

  const dupBtn = document.getElementById("wfx-dup-btn");
  const upBtn = document.getElementById("wfx-up-btn");
  const downBtn = document.getElementById("wfx-down-btn");
  const delBtn = document.getElementById("wfx-del-btn");

  const layersList = document.getElementById("wfx-layers-list");
  const layersMeta = document.getElementById("wfx-layers-meta");

  const exportFormat = document.getElementById("wfx-export-format");
  const qualityGroup = document.getElementById("wfx-quality-group");
  const qualityInput = document.getElementById("wfx-export-quality");
  const qualityVal = document.getElementById("wfx-export-quality-val");
  const exportBtn = document.getElementById("wfx-export-btn");
  const statusEl = document.getElementById("wfx-status");

  // ===== Helpers =====
  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", isError);
  }

  function cloneWindows(list) {
    return JSON.parse(JSON.stringify(list));
  }

  function pushHistory() {
    state.history.push(cloneWindows(state.windows));
    if (state.history.length > 50) state.history.shift();
    state.future = [];
    syncUndoButtons();
  }

  function syncUndoButtons() {
    undoBtn.disabled = state.history.length === 0;
    redoBtn.disabled = state.future.length === 0;
  }

  function undo() {
    if (!state.history.length) return;
    state.future.push(cloneWindows(state.windows));
    state.windows = state.history.pop();
    if (!state.windows.some((w) => w.id === state.selectedId)) {
      state.selectedId = state.windows[state.windows.length - 1]?.id ?? null;
      state.selectedNodeIndex = null;
    }
    syncUndoButtons();
    renderAll();
  }

  function redo() {
    if (!state.future.length) return;
    state.history.push(cloneWindows(state.windows));
    state.windows = state.future.pop();
    if (!state.windows.some((w) => w.id === state.selectedId)) {
      state.selectedId = state.windows[state.windows.length - 1]?.id ?? null;
      state.selectedNodeIndex = null;
    }
    syncUndoButtons();
    renderAll();
  }

  function getSelectedWindow() {
    return state.windows.find((w) => w.id === state.selectedId) || null;
  }

  function setTool(tool) {
    state.tool = tool;
    state.selectedNodeIndex = null;
    if (tool !== "pen") state.penPoints = [];

    toolSelectBtn.classList.toggle("active", tool === "select");
    toolDirectBtn.classList.toggle("active", tool === "direct");
    toolPenBtn.classList.toggle("active", tool === "pen");

    overlay.classList.toggle("is-pen", tool === "pen");
    overlay.classList.toggle("is-direct", tool === "direct");

    if (tool === "pen") setStatus("Pen Tool: Click to place points, drag to curve. Press Enter or click start point to close.");
    else if (tool === "direct") setStatus("Direct Selection: Drag anchor points or Bézier handles to reshape.");
    renderOverlay();
  }

  toolSelectBtn.addEventListener("click", () => setTool("select"));
  toolDirectBtn.addEventListener("click", () => setTool("direct"));
  toolPenBtn.addEventListener("click", () => setTool("pen"));

  // Convert rect window to 4-point bezier path if user switches to Direct Selection
  function ensurePoints(win) {
    if (win.points && win.points.length >= 3) return win.points;
    win.points = [
      { x: win.x, y: win.y, hxIn: win.x, hyIn: win.y, hxOut: win.x, hyOut: win.y },
      { x: win.x + win.w, y: win.y, hxIn: win.x + win.w, hyIn: win.y, hxOut: win.x + win.w, hyOut: win.y },
      { x: win.x + win.w, y: win.y + win.h, hxIn: win.x + win.w, hyIn: win.y + win.h, hxOut: win.x + win.w, hyOut: win.y + win.h },
      { x: win.x, y: win.y + win.h, hxIn: win.x, hyIn: win.y + win.h, hxOut: win.x, hyOut: win.y + win.h },
    ];
    return win.points;
  }

  function getPathBounds(points) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return { x: minX, y: minY, w: Math.max(10, maxX - minX), h: Math.max(10, maxY - minY) };
  }

  function traceRoundedRect(c, x, y, w, h, radii) {
    const maxR = Math.min(w, h) / 2;
    const tl = Math.max(0, Math.min(maxR, radii.tl));
    const tr = Math.max(0, Math.min(maxR, radii.tr));
    const br = Math.max(0, Math.min(maxR, radii.br));
    const bl = Math.max(0, Math.min(maxR, radii.bl));

    c.beginPath();
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y);
    c.quadraticCurveTo(x + w, y, x + w, y + tr);
    c.lineTo(x + w, y + h - br);
    c.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    c.lineTo(x + bl, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - bl);
    c.lineTo(x, y + tl);
    c.quadraticCurveTo(x, y, x + tl, y);
    c.closePath();
  }

  function traceBezierPath(c, points) {
    if (!points || points.length < 3) return;
    c.beginPath();
    c.moveTo(points[0].x, points[0].y);
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      c.bezierCurveTo(a.hxOut, a.hyOut, b.hxIn, b.hyIn, b.x, b.y);
    }
    c.closePath();
  }

  function buildSvgPathD(points, closed = true) {
    if (!points.length) return "";
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      d += ` C ${a.hxOut} ${a.hyOut}, ${b.hxIn} ${b.hyIn}, ${b.x} ${b.y}`;
    }
    if (closed && points.length > 2) {
      const last = points[points.length - 1];
      const first = points[0];
      d += ` C ${last.hxOut} ${last.hyOut}, ${first.hxIn} ${first.hyIn}, ${first.x} ${first.y} Z`;
    }
    return d;
  }

  // ===== Render Composite Image =====
  function compositeToCanvas(targetCanvas, targetCtx) {
    if (!state.image) return;
    const W = state.image.naturalWidth;
    const H = state.image.naturalHeight;

    targetCanvas.width = W;
    targetCanvas.height = H;
    workCanvas.width = W;
    workCanvas.height = H;
    fxCanvas.width = W;
    fxCanvas.height = H;
    maskCanvas.width = W;
    maskCanvas.height = H;

    targetCtx.clearRect(0, 0, W, H);
    targetCtx.drawImage(state.image, 0, 0, W, H);

    for (const win of state.windows) {
      if (!win.visible) continue;
      const fx = EFFECTS[win.effect];
      if (!fx) continue;

      const opacity = Math.max(0, Math.min(1, (win.params.opacity ?? 100) / 100));
      if (opacity <= 0) continue;

      workCtx.clearRect(0, 0, W, H);
      workCtx.drawImage(targetCanvas, 0, 0);

      fxCtx.clearRect(0, 0, W, H);
      fx.apply(fxCtx, workCanvas, win.params);

      maskCtx.clearRect(0, 0, W, H);
      maskCtx.save();
      if (win.feather > 0) maskCtx.filter = `blur(${win.feather}px)`;
      maskCtx.fillStyle = "#000000";
      if (win.points && win.points.length >= 3) {
        traceBezierPath(maskCtx, win.points);
      } else {
        traceRoundedRect(maskCtx, win.x, win.y, win.w, win.h, win.radii);
      }
      maskCtx.fill();
      maskCtx.restore();

      fxCtx.save();
      fxCtx.globalCompositeOperation = "destination-in";
      fxCtx.drawImage(maskCanvas, 0, 0);
      fxCtx.restore();

      targetCtx.save();
      targetCtx.globalAlpha = opacity;
      targetCtx.drawImage(fxCanvas, 0, 0);
      targetCtx.restore();
    }
  }

  function renderCanvas() {
    if (!state.image) return;
    compositeToCanvas(canvas, ctx);
    renderOverlay();
  }

  // ===== SVG Interactive Overlay =====
  function renderOverlay() {
    if (!state.image) {
      overlay.innerHTML = "";
      return;
    }
    const W = state.image.naturalWidth;
    const H = state.image.naturalHeight;
    overlay.setAttribute("viewBox", `0 0 ${W} ${H}`);
    overlay.innerHTML = "";

    const ns = "http://www.w3.org/2000/svg";
    const scaleFactor = Math.max(1, W / Math.max(1, canvas.getBoundingClientRect().width || W));
    const handleSize = 9 * scaleFactor;
    const strokeW = 1.5 * scaleFactor;

    const addEl = (tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
      overlay.appendChild(el);
      return el;
    };

    // Draw existing windows
    for (const win of state.windows) {
      if (!win.visible) continue;
      const isSelected = win.id === state.selectedId;
      const strokeColor = isSelected ? "var(--accent)" : "rgba(255,255,255,0.45)";

      if (win.points && win.points.length >= 3) {
        const path = addEl("path", {
          d: buildSvgPathD(win.points, true),
          fill: "transparent",
          stroke: strokeColor,
          "stroke-width": isSelected ? strokeW * 1.2 : strokeW * 0.75,
          "stroke-dasharray": isSelected ? "none" : `${5 * scaleFactor} ${4 * scaleFactor}`,
        });
        path.style.cursor = state.tool === "select" ? "move" : "default";
        path.dataset.id = win.id;
        path.dataset.role = "move";
      } else {
        const rect = addEl("rect", {
          x: win.x,
          y: win.y,
          width: win.w,
          height: win.h,
          rx: Math.min(win.radii.tl, win.w / 2, win.h / 2),
          fill: "transparent",
          stroke: strokeColor,
          "stroke-width": isSelected ? strokeW * 1.2 : strokeW * 0.75,
          "stroke-dasharray": isSelected ? "none" : `${5 * scaleFactor} ${4 * scaleFactor}`,
        });
        rect.style.cursor = state.tool === "select" ? "move" : "default";
        rect.dataset.id = win.id;
        rect.dataset.role = "move";
      }

      // Selection Tool (V) bounding box resize handles for rectangle windows
      if (isSelected && state.tool === "select" && !(win.points && win.points.length >= 3)) {
        const corners = [
          { role: "nw", cx: win.x, cy: win.y, cursor: "nwse-resize" },
          { role: "ne", cx: win.x + win.w, cy: win.y, cursor: "nesw-resize" },
          { role: "se", cx: win.x + win.w, cy: win.y + win.h, cursor: "nwse-resize" },
          { role: "sw", cx: win.x, cy: win.y + win.h, cursor: "nesw-resize" },
        ];
        for (const c of corners) {
          const h = addEl("rect", {
            x: c.cx - handleSize / 2,
            y: c.cy - handleSize / 2,
            width: handleSize,
            height: handleSize,
            fill: "#ffffff",
            stroke: "var(--accent)",
            "stroke-width": strokeW,
          });
          h.style.cursor = c.cursor;
          h.dataset.id = win.id;
          h.dataset.role = c.role;
        }
      }

      // Direct Selection Tool (A) anchor points & Bézier handles
      if (isSelected && state.tool === "direct" && win.points) {
        win.points.forEach((p, idx) => {
          const isNodeSel = idx === state.selectedNodeIndex;
          // Handle lines & knobs
          if (Math.hypot(p.hxIn - p.x, p.hyIn - p.y) > 1) {
            addEl("line", { x1: p.x, y1: p.y, x2: p.hxIn, y2: p.hyIn, stroke: "var(--accent)", "stroke-width": strokeW * 0.7 });
            const hIn = addEl("circle", { cx: p.hxIn, cy: p.hyIn, r: handleSize * 0.42, fill: "#ffffff", stroke: "var(--accent)", "stroke-width": strokeW });
            hIn.style.cursor = "pointer";
            hIn.dataset.id = win.id;
            hIn.dataset.role = "hxIn";
            hIn.dataset.idx = idx;
          }
          if (Math.hypot(p.hxOut - p.x, p.hyOut - p.y) > 1) {
            addEl("line", { x1: p.x, y1: p.y, x2: p.hxOut, y2: p.hyOut, stroke: "var(--accent)", "stroke-width": strokeW * 0.7 });
            const hOut = addEl("circle", { cx: p.hxOut, cy: p.hyOut, r: handleSize * 0.42, fill: "#ffffff", stroke: "var(--accent)", "stroke-width": strokeW });
            hOut.style.cursor = "pointer";
            hOut.dataset.id = win.id;
            hOut.dataset.role = "hxOut";
            hOut.dataset.idx = idx;
          }

          // Anchor point square
          const pt = addEl("rect", {
            x: p.x - handleSize / 2,
            y: p.y - handleSize / 2,
            width: handleSize,
            height: handleSize,
            fill: isNodeSel ? "var(--accent)" : "#ffffff",
            stroke: "var(--accent)",
            "stroke-width": strokeW,
          });
          pt.style.cursor = "move";
          pt.dataset.id = win.id;
          pt.dataset.role = "node";
          pt.dataset.idx = idx;
        });
      }
    }

    // Active Pen Tool drawing preview
    if (state.tool === "pen" && state.penPoints.length > 0) {
      addEl("path", {
        d: buildSvgPathD(state.penPoints, false),
        fill: "rgba(75, 159, 232, 0.14)",
        stroke: "var(--accent)",
        "stroke-width": strokeW * 1.2,
      });
      state.penPoints.forEach((p, idx) => {
        if (Math.hypot(p.hxOut - p.x, p.hyOut - p.y) > 1) {
          addEl("line", { x1: p.hxIn, y1: p.hyIn, x2: p.hxOut, y2: p.hyOut, stroke: "var(--accent)", "stroke-width": strokeW * 0.7 });
          addEl("circle", { cx: p.hxOut, cy: p.hyOut, r: handleSize * 0.35, fill: "#ffffff", stroke: "var(--accent)", "stroke-width": strokeW });
          addEl("circle", { cx: p.hxIn, cy: p.hyIn, r: handleSize * 0.35, fill: "#ffffff", stroke: "var(--accent)", "stroke-width": strokeW });
        }
        addEl("rect", {
          x: p.x - handleSize / 2,
          y: p.y - handleSize / 2,
          width: handleSize,
          height: handleSize,
          fill: idx === 0 ? "var(--accent)" : "#ffffff",
          stroke: "var(--accent)",
          "stroke-width": strokeW,
        });
      });
    }
  }

  // ===== Pointer Coordinate Helper =====
  function clientToImage(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    const scaleX = state.image.naturalWidth / Math.max(1, r.width);
    const scaleY = state.image.naturalHeight / Math.max(1, r.height);
    return {
      x: (clientX - r.left) * scaleX,
      y: (clientY - r.top) * scaleY,
    };
  }

  function finishPenShape() {
    if (state.penPoints.length < 3) {
      state.penPoints = [];
      renderOverlay();
      return;
    }
    pushHistory();
    const bounds = getPathBounds(state.penPoints);
    const fx = EFFECTS.blur;
    const newWin = {
      id: state.nextId++,
      name: `${fx.name} Shape`,
      effect: fx.id,
      x: bounds.x,
      y: bounds.y,
      w: bounds.w,
      h: bounds.h,
      points: JSON.parse(JSON.stringify(state.penPoints)),
      radii: { tl: 0, tr: 0, br: 0, bl: 0 },
      feather: 0,
      visible: true,
      params: { ...fx.defaults },
    };
    state.windows.push(newWin);
    state.selectedId = newWin.id;
    state.penPoints = [];
    setTool("select");
    setStatus("Custom shape created! Pick any effect on the right.");
    renderAll();
  }

  // ===== Overlay Pointer Events =====
  overlay.addEventListener("pointerdown", (e) => {
    if (!state.image) return;
    const pt = clientToImage(e.clientX, e.clientY);

    // PEN TOOL (P)
    if (state.tool === "pen") {
      if (state.penPoints.length >= 3) {
        const first = state.penPoints[0];
        const scaleFactor = Math.max(1, state.image.naturalWidth / Math.max(1, canvas.getBoundingClientRect().width || 1));
        if (Math.hypot(pt.x - first.x, pt.y - first.y) < 16 * scaleFactor) {
          finishPenShape();
          return;
        }
      }
      state.penPoints.push({ x: pt.x, y: pt.y, hxIn: pt.x, hyIn: pt.y, hxOut: pt.x, hyOut: pt.y });
      state.penDragging = true;
      overlay.setPointerCapture(e.pointerId);
      renderOverlay();
      return;
    }

    const target = e.target;
    const id = Number(target.dataset?.id);
    const role = target.dataset?.role;
    const idx = Number(target.dataset?.idx);

    if (!id || !role) {
      state.selectedId = null;
      state.selectedNodeIndex = null;
      renderAll();
      return;
    }

    const win = state.windows.find((w) => w.id === id);
    if (!win) return;

    state.selectedId = id;

    // DIRECT SELECTION TOOL (A)
    if (state.tool === "direct") {
      ensurePoints(win);
      if (role === "node" || role === "hxIn" || role === "hxOut") {
        state.selectedNodeIndex = idx;
        pushHistory();
        state.drag = { id, role, idx, startX: pt.x, startY: pt.y };
        overlay.setPointerCapture(e.pointerId);
      }
      renderPropsAndLayers();
      renderOverlay();
      return;
    }

    // SELECTION TOOL (V)
    pushHistory();
    state.drag = {
      id,
      role,
      startX: pt.x,
      startY: pt.y,
      orig: { x: win.x, y: win.y, w: win.w, h: win.h, points: win.points ? JSON.parse(JSON.stringify(win.points)) : null },
    };
    overlay.setPointerCapture(e.pointerId);
    renderPropsAndLayers();
    renderOverlay();
  });

  overlay.addEventListener("pointermove", (e) => {
    if (!state.image) return;
    const pt = clientToImage(e.clientX, e.clientY);

    if (state.tool === "pen" && state.penDragging && state.penPoints.length > 0) {
      const last = state.penPoints[state.penPoints.length - 1];
      last.hxOut = pt.x;
      last.hyOut = pt.y;
      last.hxIn = last.x - (pt.x - last.x);
      last.hyIn = last.y - (pt.y - last.y);
      renderOverlay();
      return;
    }

    if (!state.drag) return;
    const win = state.windows.find((w) => w.id === state.drag.id);
    if (!win) return;

    const dx = pt.x - state.drag.startX;
    const dy = pt.y - state.drag.startY;

    if (state.tool === "direct" && win.points) {
      const p = win.points[state.drag.idx];
      if (!p) return;
      if (state.drag.role === "node") {
        const ndx = pt.x - p.x;
        const ndy = pt.y - p.y;
        p.x = pt.x; p.y = pt.y;
        p.hxIn += ndx; p.hyIn += ndy;
        p.hxOut += ndx; p.hyOut += ndy;
      } else if (state.drag.role === "hxIn") {
        p.hxIn = pt.x; p.hyIn = pt.y;
      } else if (state.drag.role === "hxOut") {
        p.hxOut = pt.x; p.hyOut = pt.y;
      }
      renderCanvas();
      return;
    }

    const o = state.drag.orig;
    const minSize = 24;
    if (state.drag.role === "move") {
      if (win.points && o.points) {
        win.points = o.points.map((p) => ({
          x: p.x + dx, y: p.y + dy,
          hxIn: p.hxIn + dx, hyIn: p.hyIn + dy,
          hxOut: p.hxOut + dx, hyOut: p.hyOut + dy,
        }));
      }
      win.x = o.x + dx;
      win.y = o.y + dy;
    } else if (state.drag.role === "se") {
      win.w = Math.max(minSize, o.w + dx);
      win.h = Math.max(minSize, o.h + dy);
    } else if (state.drag.role === "sw") {
      const nw = Math.max(minSize, o.w - dx);
      win.x = o.x + (o.w - nw); win.w = nw;
      win.h = Math.max(minSize, o.h + dy);
    } else if (state.drag.role === "ne") {
      const nh = Math.max(minSize, o.h - dy);
      win.y = o.y + (o.h - nh); win.h = nh;
      win.w = Math.max(minSize, o.w + dx);
    } else if (state.drag.role === "nw") {
      const nw = Math.max(minSize, o.w - dx);
      const nh = Math.max(minSize, o.h - dy);
      win.x = o.x + (o.w - nw); win.y = o.y + (o.h - nh);
      win.w = nw; win.h = nh;
    }

    renderCanvas();
  });

  const endDrag = () => {
    state.drag = null;
    state.penDragging = false;
  };
  overlay.addEventListener("pointerup", endDrag);
  overlay.addEventListener("pointercancel", endDrag);

  // ===== Add / Duplicate / Delete Windows =====
  function addEffectWindow(effectId, centerX, centerY) {
    if (!state.image) {
      setStatus("Upload an image first.", true);
      return;
    }
    const fx = EFFECTS[effectId];
    if (!fx) return;

    pushHistory();
    const W = state.image.naturalWidth;
    const H = state.image.naturalHeight;
    const w = Math.round(W * 0.35);
    const h = Math.round(H * 0.35);
    const x = Math.round((centerX ?? W / 2) - w / 2);
    const y = Math.round((centerY ?? H / 2) - h / 2);

    const newWin = {
      id: state.nextId++,
      name: fx.name,
      effect: fx.id,
      x, y, w, h,
      points: null,
      radii: { tl: 16, tr: 16, br: 16, bl: 16 },
      feather: 0,
      visible: true,
      params: { ...fx.defaults },
    };

    state.windows.push(newWin);
    state.selectedId = newWin.id;
    setStatus(`Added ${fx.name} window.`);
    renderAll();
  }

  function duplicateSelected() {
    const win = getSelectedWindow();
    if (!win) return;
    pushHistory();
    const copy = JSON.parse(JSON.stringify(win));
    copy.id = state.nextId++;
    copy.x += 24; copy.y += 24;
    if (copy.points) {
      copy.points.forEach((p) => {
        p.x += 24; p.y += 24; p.hxIn += 24; p.hyIn += 24; p.hxOut += 24; p.hyOut += 24;
      });
    }
    state.windows.push(copy);
    state.selectedId = copy.id;
    renderAll();
  }

  function deleteSelected() {
    const idx = state.windows.findIndex((w) => w.id === state.selectedId);
    if (idx === -1) return;
    pushHistory();
    state.windows.splice(idx, 1);
    state.selectedId = state.windows[state.windows.length - 1]?.id ?? null;
    state.selectedNodeIndex = null;
    renderAll();
  }

  function moveLayer(delta) {
    const idx = state.windows.findIndex((w) => w.id === state.selectedId);
    if (idx === -1) return;
    const target = idx + delta;
    if (target < 0 || target >= state.windows.length) return;
    pushHistory();
    const [item] = state.windows.splice(idx, 1);
    state.windows.splice(target, 0, item);
    renderAll();
  }

  // ===== Build Effects Library UI =====
  function buildEffectsLibrary() {
    effectsGrid.innerHTML = "";
    effectSelect.innerHTML = "";

    for (const fx of EFFECT_LIST) {
      const opt = document.createElement("option");
      opt.value = fx.id;
      opt.textContent = fx.name;
      effectSelect.appendChild(opt);

      const card = document.createElement("button");
      card.type = "button";
      card.className = "wfx-effect-card";
      card.draggable = true;
      card.innerHTML = `<span class="wfx-effect-badge">${fx.badge}</span><span class="wfx-effect-name">${fx.name}</span>`;

      card.addEventListener("click", () => addEffectWindow(fx.id));
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/wfx-effect", fx.id);
        e.dataTransfer.effectAllowed = "copy";
      });

      effectsGrid.appendChild(card);
    }
  }

  canvasBox.addEventListener("dragover", (e) => {
    if (e.dataTransfer.types.includes("text/wfx-effect")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      canvasBox.classList.add("is-fx-over");
    }
  });
  canvasBox.addEventListener("dragleave", () => canvasBox.classList.remove("is-fx-over"));
  canvasBox.addEventListener("drop", (e) => {
    canvasBox.classList.remove("is-fx-over");
    const fxId = e.dataTransfer.getData("text/wfx-effect");
    if (!fxId || !state.image) return;
    e.preventDefault();
    const pt = clientToImage(e.clientX, e.clientY);
    addEffectWindow(fxId, pt.x, pt.y);
  });

  // ===== Render Properties & Layers Panel =====
  function renderPropsAndLayers() {
    const count = state.windows.length;
    infoCount.textContent = String(count);
    layersMeta.textContent = `${count} ${count === 1 ? "layer" : "layers"}`;

    layersList.innerHTML = "";
    if (count === 0) {
      layersList.innerHTML = '<div class="wfx-empty-note">No windows yet.</div>';
    } else {
      for (let i = state.windows.length - 1; i >= 0; i--) {
        const w = state.windows[i];
        const row = document.createElement("div");
        row.className = `wfx-layer-row${w.id === state.selectedId ? " active" : ""}`;
        row.innerHTML = `
          <span class="wfx-layer-name">${EFFECTS[w.effect]?.name || w.name}${w.visible ? "" : " (hidden)"}</span>
          <span class="wfx-layer-badge">${EFFECTS[w.effect]?.badge || "FX"}</span>
        `;
        row.addEventListener("click", () => {
          state.selectedId = w.id;
          renderPropsAndLayers();
          renderOverlay();
        });
        layersList.appendChild(row);
      }
    }

    const win = getSelectedWindow();
    if (!win) {
      propsEmpty.hidden = false;
      propsPanel.hidden = true;
      return;
    }

    propsEmpty.hidden = true;
    propsPanel.hidden = false;
    effectSelect.value = win.effect;
    visBtn.textContent = win.visible ? "Hide" : "Show";

    const fx = EFFECTS[win.effect];
    effectControls.innerHTML = "";
    if (fx) {
      for (const ctrl of fx.controls) {
        const val = win.params[ctrl.key] ?? fx.defaults[ctrl.key] ?? 0;
        const wrap = document.createElement("div");
        wrap.className = "field-group";

        const labelRow = document.createElement("div");
        labelRow.className = "field-label-row";
        const label = document.createElement("label");
        label.className = "field-label";
        label.textContent = ctrl.label;
        const readout = document.createElement("span");
        readout.className = "field-readout";
        readout.textContent = `${val}${ctrl.unit}`;
        labelRow.append(label, readout);

        const slider = document.createElement("input");
        slider.type = "range";
        slider.className = "range-control";
        slider.min = ctrl.min; slider.max = ctrl.max; slider.step = ctrl.step; slider.value = val;

        slider.addEventListener("pointerdown", () => pushHistory());
        slider.addEventListener("input", () => {
          const num = Number(slider.value);
          win.params[ctrl.key] = num;
          readout.textContent = `${num}${ctrl.unit}`;
          renderCanvas();
        });

        wrap.append(labelRow, slider);
        effectControls.appendChild(wrap);
      }
    }

    featherInput.value = win.feather;
    featherVal.textContent = `${win.feather} px`;
    radiusAllInput.value = win.radii.tl;
    radiusAllVal.textContent = `${win.radii.tl} px`;
    rTL.value = win.radii.tl; rTR.value = win.radii.tr; rBR.value = win.radii.br; rBL.value = win.radii.bl;
  }

  function renderAll() {
    renderCanvas();
    renderPropsAndLayers();
  }

  // ===== Control Events =====
  effectSelect.addEventListener("change", () => {
    const win = getSelectedWindow();
    if (!win) return;
    const fx = EFFECTS[effectSelect.value];
    if (!fx) return;
    pushHistory();
    win.effect = fx.id; win.name = fx.name; win.params = { ...fx.defaults };
    renderAll();
  });

  visBtn.addEventListener("click", () => {
    const win = getSelectedWindow();
    if (!win) return;
    pushHistory();
    win.visible = !win.visible;
    renderAll();
  });

  featherInput.addEventListener("pointerdown", () => pushHistory());
  featherInput.addEventListener("input", () => {
    const win = getSelectedWindow();
    if (!win) return;
    win.feather = Number(featherInput.value);
    featherVal.textContent = `${win.feather} px`;
    renderCanvas();
  });

  radiusAllInput.addEventListener("pointerdown", () => pushHistory());
  radiusAllInput.addEventListener("input", () => {
    const win = getSelectedWindow();
    if (!win) return;
    const v = Number(radiusAllInput.value);
    win.radii = { tl: v, tr: v, br: v, bl: v };
    radiusAllVal.textContent = `${v} px`;
    rTL.value = rTR.value = rBR.value = rBL.value = v;
    renderCanvas();
  });

  [[rTL, "tl"], [rTR, "tr"], [rBR, "br"], [rBL, "bl"]].forEach(([input, corner]) => {
    input.addEventListener("change", () => {
      const win = getSelectedWindow();
      if (!win) return;
      pushHistory();
      win.radii[corner] = Math.max(0, Number(input.value) || 0);
      renderCanvas();
    });
  });

  dupBtn.addEventListener("click", duplicateSelected);
  upBtn.addEventListener("click", () => moveLayer(1));
  downBtn.addEventListener("click", () => moveLayer(-1));
  delBtn.addEventListener("click", deleteSelected);
  undoBtn.addEventListener("click", undo);
  redoBtn.addEventListener("click", redo);

  // ===== Keyboard Shortcuts (Illustrator-inspired) =====
  document.addEventListener("keydown", (e) => {
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;

    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    if (mod && key === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (mod && key === "c") {
      const win = getSelectedWindow();
      if (win) {
        state.clipboard = JSON.parse(JSON.stringify(win));
        setStatus("Window copied.");
      }
    } else if (mod && key === "v") {
      if (state.clipboard && state.image) {
        pushHistory();
        const paste = JSON.parse(JSON.stringify(state.clipboard));
        paste.id = state.nextId++;
        paste.x += 24; paste.y += 24;
        if (paste.points) {
          paste.points.forEach((p) => { p.x += 24; p.y += 24; p.hxIn += 24; p.hyIn += 24; p.hxOut += 24; p.hyOut += 24; });
        }
        state.windows.push(paste);
        state.selectedId = paste.id;
        renderAll();
      }
    } else if (!mod && key === "v") {
      setTool("select");
    } else if (!mod && key === "a") {
      setTool("direct");
    } else if (!mod && key === "p") {
      setTool("pen");
    } else if (e.key === "Enter" && state.tool === "pen") {
      finishPenShape();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      if (state.tool === "direct" && state.selectedNodeIndex !== null) {
        const win = getSelectedWindow();
        if (win && win.points && win.points.length > 3) {
          e.preventDefault();
          pushHistory();
          win.points.splice(state.selectedNodeIndex, 1);
          state.selectedNodeIndex = null;
          renderAll();
          return;
        }
      }
      if (getSelectedWindow()) {
        e.preventDefault();
        deleteSelected();
      }
    }
  });

  // ===== File Loading =====
  function loadImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
      setStatus("Please choose a valid image file.", true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      state.image = img;
      state.fileName = file.name || "image";
      state.windows = [];
      state.selectedId = null;
      state.history = [];
      state.future = [];
      syncUndoButtons();

      dropzone.hidden = true;
      stageArea.hidden = false;
      changeBtn.hidden = false;
      clearBtn.hidden = false;
      exportBtn.disabled = false;

      infoName.textContent = state.fileName;
      infoDims.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
      canvasMeta.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
      setStatus("Image loaded. Drag an effect or press P to draw a shape.");
      renderAll();
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("Could not load that image.", true);
    };
    img.src = url;
  }

  dropzone.addEventListener("click", () => fileInput.click());
  changeBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    if (fileInput.files?.[0]) loadImageFile(fileInput.files[0]);
    fileInput.value = "";
  });

  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    if (e.dataTransfer.files?.[0]) loadImageFile(e.dataTransfer.files[0]);
  });

  clearBtn.addEventListener("click", () => {
    state.image = null;
    state.windows = [];
    state.selectedId = null;
    state.history = [];
    state.future = [];
    syncUndoButtons();
    dropzone.hidden = false;
    stageArea.hidden = true;
    changeBtn.hidden = true;
    clearBtn.hidden = true;
    exportBtn.disabled = true;
    canvasMeta.textContent = "No image loaded";
    setStatus("");
    renderPropsAndLayers();
  });

  // ===== Export (Full Original Resolution) =====
  exportFormat.addEventListener("change", () => {
    qualityGroup.hidden = exportFormat.value === "image/png";
  });
  qualityInput.addEventListener("input", () => {
    qualityVal.textContent = `${qualityInput.value}%`;
  });

  exportBtn.addEventListener("click", () => {
    if (!state.image) return;
    const out = document.createElement("canvas");
    const outCtx = out.getContext("2d");
    compositeToCanvas(out, outCtx);

    const mime = exportFormat.value;
    const ext = mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : "webp";
    const quality = mime === "image/png" ? undefined : Number(qualityInput.value) / 100;
    const baseName = (state.fileName || "image").replace(/\.[^.]+$/, "");

    out.toBlob((blob) => {
      if (!blob) { setStatus("Export failed.", true); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${baseName}-wfx.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
      setStatus(`Exported ${out.width} × ${out.height} px (${ext.toUpperCase()}).`);
    }, mime, quality);
  });

  buildEffectsLibrary();
  renderPropsAndLayers();
})();