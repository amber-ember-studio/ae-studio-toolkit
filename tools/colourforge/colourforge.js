(() => {
  // ===== Math & Colour-Space Helpers (HSV <-> RGB <-> HSL <-> HEX) =====
  function clamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  function mod360(deg) {
    return ((deg % 360) + 360) % 360;
  }

  function wrapHueDelta(delta) {
    return ((delta + 180) % 360 + 360) % 360 - 180;
  }

  function hsvToRgb(h, s, v) {
    const hh = mod360(h) / 60;
    const i = Math.floor(hh);
    const f = hh - i;
    const p = v * (1 - s);
    const q = v * (1 - s * f);
    const t = v * (1 - s * (1 - f));
    let r = 0;
    let g = 0;
    let b = 0;

    switch (i % 6) {
      case 0: r = v; g = t; b = p; break;
      case 1: r = q; g = v; b = p; break;
      case 2: r = p; g = v; b = t; break;
      case 3: r = p; g = q; b = v; break;
      case 4: r = t; g = p; b = v; break;
      default: r = v; g = p; b = q; break;
    }

    return {
      r: Math.round(clamp(r, 0, 1) * 255),
      g: Math.round(clamp(g, 0, 1) * 255),
      b: Math.round(clamp(b, 0, 1) * 255),
    };
  }

  function rgbToHsv(r, g, b) {
    const rn = clamp(r, 0, 255) / 255;
    const gn = clamp(g, 0, 255) / 255;
    const bn = clamp(b, 0, 255) / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;

    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
      else if (max === gn) h = ((bn - rn) / d + 2) * 60;
      else h = ((rn - gn) / d + 4) * 60;
    }

    const s = max === 0 ? 0 : d / max;
    return { h: mod360(h), s, v: max };
  }

  function rgbToHex(r, g, b) {
    const toHex = (n) => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, "0").toUpperCase();
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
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

  function formatColour(c) {
    const rgbObj = hsvToRgb(c.h, c.s, c.v);
    const hslObj = rgbToHsl(rgbObj.r, rgbObj.g, rgbObj.b);
    return {
      id: c.id,
      h: c.h,
      s: c.s,
      v: c.v,
      r: rgbObj.r,
      g: rgbObj.g,
      b: rgbObj.b,
      hex: rgbToHex(rgbObj.r, rgbObj.g, rgbObj.b),
      rgb: `rgb(${rgbObj.r}, ${rgbObj.g}, ${rgbObj.b})`,
      hsl: `hsl(${hslObj.h}, ${hslObj.s}%, ${hslObj.l}%)`,
    };
  }

  function parseHexInput(raw) {
    const s = raw.trim().replace(/^#/, "");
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

  function parseRgbInput(raw) {
    const cleaned = raw.trim();
    const match = cleaned.match(/^(?:rgba?\s*\(\s*)?(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*[\d.]+%?)?\s*\)?$/i);
    if (!match) return null;
    const r = Number(match[1]);
    const g = Number(match[2]);
    const b = Number(match[3]);
    if (r > 255 || g > 255 || b > 255) return null;
    return { r, g, b };
  }

  // ===== Extensible Harmony Presets Registry =====
  // Add new harmony rules here later without touching wheel or export logic.
  const HARMONY_PRESETS = [
    {
      id: "complementary",
      name: "Complementary",
      linkedDefault: true,
      build(base) {
        return [
          { h: base.h, s: base.s, v: base.v },
          { h: mod360(base.h + 180), s: base.s, v: base.v },
        ];
      },
    },
    {
      id: "split-complementary",
      name: "Split Complementary",
      linkedDefault: true,
      build(base) {
        return [
          { h: base.h, s: base.s, v: base.v },
          { h: mod360(base.h + 150), s: base.s, v: base.v },
          { h: mod360(base.h + 210), s: base.s, v: base.v },
        ];
      },
    },
    {
      id: "triadic",
      name: "Triadic",
      linkedDefault: true,
      build(base) {
        return [
          { h: base.h, s: base.s, v: base.v },
          { h: mod360(base.h + 120), s: base.s, v: base.v },
          { h: mod360(base.h + 240), s: base.s, v: base.v },
        ];
      },
    },
    {
      id: "square",
      name: "Square",
      linkedDefault: true,
      build(base) {
        return [
          { h: base.h, s: base.s, v: base.v },
          { h: mod360(base.h + 90), s: base.s, v: base.v },
          { h: mod360(base.h + 180), s: base.s, v: base.v },
          { h: mod360(base.h + 270), s: base.s, v: base.v },
        ];
      },
    },
    {
      id: "rectangle",
      name: "Rectangle (Tetradic)",
      linkedDefault: true,
      build(base) {
        return [
          { h: base.h, s: base.s, v: base.v },
          { h: mod360(base.h + 60), s: base.s, v: base.v },
          { h: mod360(base.h + 180), s: base.s, v: base.v },
          { h: mod360(base.h + 240), s: base.s, v: base.v },
        ];
      },
    },
    {
      id: "analogous",
      name: "Analogous",
      linkedDefault: true,
      build(base) {
        return [-36, -18, 0, 18, 36].map((offset) => ({
          h: mod360(base.h + offset),
          s: base.s,
          v: base.v,
        }));
      },
    },
    {
      id: "monochromatic",
      name: "Monochromatic / Shades",
      linkedDefault: true,
      build(base) {
        const s = Math.max(0.28, base.s);
        const v = Math.max(0.45, base.v);
        return [
          { h: base.h, s: clamp(s * 0.25, 0.05, 1), v: clamp(v, 0.75, 1) },
          { h: base.h, s: clamp(s * 0.58, 0.12, 1), v: clamp(v, 0.6, 1) },
          { h: base.h, s, v },
          { h: base.h, s: clamp(s * 0.95, 0.15, 1), v: clamp(v * 0.68, 0.22, 1) },
          { h: base.h, s: clamp(s * 0.85, 0.15, 1), v: clamp(v * 0.42, 0.12, 1) },
        ];
      },
    },
    {
      id: "free",
      name: "Free Colour",
      linkedDefault: false,
      build: null, // Switching to Free Colour keeps all existing colours untouched
    },
  ];

  // ===== Session-Only State (no persistent storage) =====
  const WHEEL_SIZE = 320;
  const WHEEL_RADIUS = 148;
  const WHEEL_CX = WHEEL_SIZE / 2;
  const WHEEL_CY = WHEEL_SIZE / 2;

  const state = {
    colours: [],
    selectedId: null,
    nextId: 1,
    presetId: "triadic",
    linked: true,
    isCustomHarmony: false,
    harmonyRef: [], // Reference snapshot used while Linked is ON
    wheelCenter: "white", // "white" | "dark"
    satRange: 1, // 0..1 wheel saturation ceiling
    lightRange: 1, // 0..1 wheel brightness ceiling
    draggingId: null,
    sliderSnap: null,
  };

  // ===== DOM References =====
  const wheelCanvas = document.getElementById("cf-wheel-canvas");
  const wheelCtx = wheelCanvas.getContext("2d");
  const wheelOverlay = document.getElementById("cf-wheel-overlay");
  const centerToggleBtn = document.getElementById("cf-center-toggle");
  const addBtn = document.getElementById("cf-add-btn");
  const removeBtn = document.getElementById("cf-remove-btn");

  const harmonySelect = document.getElementById("cf-harmony-select");
  const linkBtn = document.getElementById("cf-link-btn");
  const linkHint = document.getElementById("cf-link-hint");
  const countMeta = document.getElementById("cf-count-meta");

  const satSlider = document.getElementById("cf-sat-slider");
  const satVal = document.getElementById("cf-sat-val");
  const lightSlider = document.getElementById("cf-light-slider");
  const lightVal = document.getElementById("cf-light-val");

  const selectedSwatch = document.getElementById("cf-selected-swatch");
  const selectedLabel = document.getElementById("cf-selected-label");
  const hexInput = document.getElementById("cf-hex-input");
  const rgbInput = document.getElementById("cf-rgb-input");

  const randomBtn = document.getElementById("cf-random-btn");
  const exportFormat = document.getElementById("cf-export-format");
  const exportBtn = document.getElementById("cf-export-btn");
  const statusEl = document.getElementById("cf-status");

  const previewBlocks = document.getElementById("cf-preview-blocks");
  const paletteGrid = document.getElementById("cf-palette-grid");

  // ===== Helpers =====
  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", isError);
  }

  function getSelected() {
    return state.colours.find((c) => c.id === state.selectedId) || state.colours[0] || null;
  }

  function captureHarmonyRef() {
    state.harmonyRef = state.colours.map((c) => ({
      id: c.id,
      h: c.h,
      s: c.s,
      v: c.v,
    }));
  }

  function setLinked(enabled, message) {
    state.linked = Boolean(enabled);
    if (state.linked) {
      captureHarmonyRef();
    }
    linkBtn.classList.toggle("active", state.linked);
    linkBtn.setAttribute("aria-pressed", String(state.linked));
    linkBtn.textContent = state.linked ? "Linked: On" : "Linked: Off";
    linkHint.textContent = state.linked
      ? "Moving one colour shifts all others together."
      : "Each colour moves independently. Enable Link to lock this layout.";
    if (message) setStatus(message);
  }

  // ===== Wheel Coordinate Conversion =====
  function colourToWheelPos(c) {
    const rad = ((c.h - 90) * Math.PI) / 180;
    let normR = 0;
    if (state.wheelCenter === "white") {
      normR = state.satRange > 0.001 ? clamp(c.s / state.satRange, 0, 1) : 0;
    } else {
      normR = state.lightRange > 0.001 ? clamp(c.v / state.lightRange, 0, 1) : 0;
    }
    const r = normR * WHEEL_RADIUS;
    return {
      x: WHEEL_CX + Math.cos(rad) * r,
      y: WHEEL_CY + Math.sin(rad) * r,
    };
  }

  function pointerToWheel(clientX, clientY) {
    const rect = wheelOverlay.getBoundingClientRect();
    const scaleX = WHEEL_SIZE / Math.max(1, rect.width);
    const scaleY = WHEEL_SIZE / Math.max(1, rect.height);
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;
    const dx = x - WHEEL_CX;
    const dy = y - WHEEL_CY;
    const dist = Math.hypot(dx, dy);
    const normR = clamp(dist / WHEEL_RADIUS, 0, 1);
    const hue = mod360((Math.atan2(dy, dx) * 180) / Math.PI + 90);
    return { hue, normR, dist };
  }

  // ===== Render Interactive Colour Wheel Canvas =====
  function drawWheelCanvas() {
    const imgData = wheelCtx.createImageData(WHEEL_SIZE, WHEEL_SIZE);
    const data = imgData.data;
    const isWhite = state.wheelCenter === "white";
    const satCap = state.satRange;
    const lightCap = state.lightRange;
    const outerLimit = WHEEL_RADIUS + 1.5;

    for (let y = 0; y < WHEEL_SIZE; y++) {
      const dy = y - WHEEL_CY;
      for (let x = 0; x < WHEEL_SIZE; x++) {
        const dx = x - WHEEL_CX;
        const dist = Math.hypot(dx, dy);
        if (dist > outerLimit) continue;

        const idx = (y * WHEEL_SIZE + x) * 4;
        const normR = clamp(dist / WHEEL_RADIUS, 0, 1);
        const hue = mod360((Math.atan2(dy, dx) * 180) / Math.PI + 90);
        const s = isWhite ? normR * satCap : satCap;
        const v = isWhite ? lightCap : normR * lightCap;
        const rgb = hsvToRgb(hue, s, v);

        const alpha = dist > WHEEL_RADIUS - 1 ? clamp((outerLimit - dist) / 2.5, 0, 1) : 1;

        data[idx] = rgb.r;
        data[idx + 1] = rgb.g;
        data[idx + 2] = rgb.b;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }

    wheelCtx.putImageData(imgData, 0, 0);
  }

  // ===== Render Wheel Handles & Guide Lines (SVG) =====
  function renderWheelOverlay() {
    wheelOverlay.innerHTML = "";
    const ns = "http://www.w3.org/2000/svg";
    const addEl = (tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      for (const [k, val] of Object.entries(attrs)) {
        el.setAttribute(k, String(val));
      }
      wheelOverlay.appendChild(el);
      return el;
    };

    const isWhite = state.wheelCenter === "white";
    const lineStroke = isWhite ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.34)";

    for (const c of state.colours) {
      const pos = colourToWheelPos(c);
      addEl("line", {
        x1: WHEEL_CX,
        y1: WHEEL_CY,
        x2: pos.x,
        y2: pos.y,
        stroke: c.id === state.selectedId ? "rgba(255,255,255,0.85)" : lineStroke,
        "stroke-width": c.id === state.selectedId ? 2 : 1.25,
        "pointer-events": "none",
      });
    }

    addEl("circle", {
      cx: WHEEL_CX,
      cy: WHEEL_CY,
      r: 3.5,
      fill: isWhite ? "#1f1f24" : "#ffffff",
      opacity: 0.45,
      "pointer-events": "none",
    });

    // Draw non-selected handles first, selected handle on top
    const ordered = [
      ...state.colours.filter((c) => c.id !== state.selectedId),
      ...state.colours.filter((c) => c.id === state.selectedId),
    ];

    for (const c of ordered) {
      const pos = colourToWheelPos(c);
      const isSelected = c.id === state.selectedId;
      const rgb = hsvToRgb(c.h, c.s, c.v);
      const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
      const r = isSelected ? 13 : 10;

      if (isSelected) {
        addEl("circle", {
          cx: pos.x,
          cy: pos.y,
          r: r + 3.5,
          fill: "none",
          stroke: "var(--accent)",
          "stroke-width": 2.2,
          "pointer-events": "none",
        });
      }

      const handle = addEl("circle", {
        cx: pos.x,
        cy: pos.y,
        r,
        fill: hex,
        stroke: "#ffffff",
        "stroke-width": isSelected ? 2.5 : 2,
      });
      handle.style.cursor = "grab";
      handle.style.filter = "drop-shadow(0 1px 3px rgba(0,0,0,0.45))";
      handle.dataset.id = String(c.id);
    }
  }

  // ===== Apply Move to One Colour (Respecting Linked Harmony Reference) =====
  function updateColourPosition(id, newH, newS, newV) {
    const target = state.colours.find((c) => c.id === id);
    if (!target) return;

    if (!state.linked || state.harmonyRef.length !== state.colours.length) {
      target.h = mod360(newH);
      target.s = clamp(newS, 0, 1);
      target.v = clamp(newV, 0, 1);
      return;
    }

    const refAnchor = state.harmonyRef.find((r) => r.id === id);
    if (!refAnchor) {
      target.h = mod360(newH);
      target.s = clamp(newS, 0, 1);
      target.v = clamp(newV, 0, 1);
      return;
    }

    const deltaH = wrapHueDelta(newH - refAnchor.h);
    const deltaS = newS - refAnchor.s;
    const deltaV = newV - refAnchor.v;

    for (const c of state.colours) {
      const refC = state.harmonyRef.find((r) => r.id === c.id);
      if (!refC) continue;
      c.h = mod360(refC.h + deltaH);
      c.s = clamp(refC.s + deltaS, 0, 1);
      c.v = clamp(refC.v + deltaV, 0, 1);
    }
  }

  function applyPointerToActive(clientX, clientY, targetId) {
    const active = state.colours.find((c) => c.id === targetId);
    if (!active) return;

    const { hue, normR } = pointerToWheel(clientX, clientY);
    let refS = active.s;
    let refV = active.v;

    if (state.linked) {
      const refMatch = state.harmonyRef.find((r) => r.id === active.id);
      if (refMatch) {
        refS = refMatch.s;
        refV = refMatch.v;
      }
    }

    if (state.wheelCenter === "white") {
      updateColourPosition(active.id, hue, normR * state.satRange, refV);
    } else {
      updateColourPosition(active.id, hue, refS, normR * state.lightRange);
    }
  }

  // ===== Render Preview Blocks (Minimal, No Text) =====
  function renderPreviewBlocks() {
    previewBlocks.innerHTML = "";
    for (const c of state.colours) {
      const rgb = hsvToRgb(c.h, c.s, c.v);
      const block = document.createElement("div");
      block.className = `cf-preview-block${c.id === state.selectedId ? " is-selected" : ""}`;
      block.style.backgroundColor = rgbToHex(rgb.r, rgb.g, rgb.b);
      block.addEventListener("click", () => {
        state.selectedId = c.id;
        syncControlsFromState();
        renderWheelOverlay();
        renderPreviewBlocks();
        renderPaletteCards();
      });
      previewBlocks.appendChild(block);
    }
  }

  // ===== Render Palette Circles (AE Colour Lab style) =====
  function renderPaletteCards() {
    paletteGrid.innerHTML = "";
    for (let i = 0; i < state.colours.length; i++) {
      const col = formatColour(state.colours[i]);
      const isSelected = col.id === state.selectedId;

      const card = document.createElement("div");
      card.className = `cl-swatch-card cf-swatch-card${isSelected ? " is-selected" : ""}`;

      const circle = document.createElement("button");
      circle.type = "button";
      circle.className = "cl-swatch-circle cf-swatch-circle";
      circle.style.backgroundColor = col.hex;
      circle.title = `Select colour ${i + 1} (${col.hex})`;
      circle.setAttribute("aria-label", `Select colour ${i + 1} ${col.hex}`);
      circle.addEventListener("click", () => {
        state.selectedId = col.id;
        syncControlsFromState();
        renderWheelOverlay();
        renderPreviewBlocks();
        renderPaletteCards();
      });
      card.appendChild(circle);

      const values = document.createElement("div");
      values.className = "cl-swatch-values";

      [
        { label: "HEX", text: col.hex },
        { label: "RGB", text: col.rgb },
        { label: "HSL", text: col.hsl },
      ].forEach((entry) => {
        const row = document.createElement("div");
        row.className = "cl-value-row";

        const val = document.createElement("span");
        val.className = "cl-value-text";
        val.textContent = entry.text;
        val.title = `${entry.label}: ${entry.text}`;

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "cl-copy-btn";
        copyBtn.textContent = "Copy";
        copyBtn.setAttribute("aria-label", `Copy ${entry.label} ${entry.text}`);
        copyBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(entry.text);
          } catch {
            const ta = document.createElement("textarea");
            ta.value = entry.text;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
          }
          copyBtn.textContent = "Copied";
          copyBtn.classList.add("is-copied");
          setStatus(`Copied ${entry.text}`);
          setTimeout(() => {
            copyBtn.textContent = "Copy";
            copyBtn.classList.remove("is-copied");
          }, 1200);
        });

        row.append(val, copyBtn);
        values.appendChild(row);
      });

      card.appendChild(values);
      paletteGrid.appendChild(card);
    }
  }

  // ===== Sync Side Controls =====
  function syncControlsFromState(skipTextInputs = false) {
    const count = state.colours.length;
    countMeta.textContent = `${count} ${count === 1 ? "colour" : "colours"}`;
    removeBtn.disabled = count <= 1;

    harmonySelect.value = state.presetId;
    satSlider.value = String(Math.round(state.satRange * 100));
    satVal.textContent = `${Math.round(state.satRange * 100)}%`;
    lightSlider.value = String(Math.round(state.lightRange * 100));
    lightVal.textContent = `${Math.round(state.lightRange * 100)}%`;

    centerToggleBtn.textContent =
      state.wheelCenter === "white" ? "Dark Centre" : "White Centre";

    const sel = getSelected();
    if (!sel) return;
    const idx = state.colours.findIndex((c) => c.id === sel.id);
    const fmt = formatColour(sel);
    selectedSwatch.style.backgroundColor = fmt.hex;
    selectedLabel.textContent = `#${idx + 1}`;

    if (!skipTextInputs) {
      if (document.activeElement !== hexInput) {
        hexInput.value = fmt.hex;
      }
      if (document.activeElement !== rgbInput) {
        rgbInput.value = `${fmt.r}, ${fmt.g}, ${fmt.b}`;
      }
    }
  }

  function renderAll(options = {}) {
    if (options.redrawWheel) {
      drawWheelCanvas();
    }
    syncControlsFromState(Boolean(options.skipTextInputs));
    renderWheelOverlay();
    renderPreviewBlocks();
    renderPaletteCards();
  }

  // ===== Apply Harmony Preset =====
  function applyHarmonyPreset(presetId, baseOverride = null) {
    const preset = HARMONY_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    state.presetId = preset.id;

    if (preset.id === "free") {
      // Switching to Free Colour preserves every existing colour exactly where it is
      state.isCustomHarmony = true;
      setLinked(false, "Free Colour mode — colours move independently.");
      renderAll();
      return;
    }

    const currentBase = baseOverride || getSelected() || { h: 210, s: 0.72, v: 0.92 };
    const generated = preset.build({
      h: mod360(currentBase.h),
      s: clamp(currentBase.s, 0, state.satRange > 0 ? state.satRange : 1),
      v: clamp(currentBase.v, 0, state.lightRange > 0 ? state.lightRange : 1),
    });

    state.colours = generated.map((c) => ({
      id: state.nextId++,
      h: c.h,
      s: clamp(c.s, 0, 1),
      v: clamp(c.v, 0, 1),
    }));
    state.selectedId = state.colours[0].id;
    state.isCustomHarmony = false;

    setLinked(preset.linkedDefault, `${preset.name} harmony applied.`);
    renderAll();
  }

  // ===== Add & Remove Colours (No Fixed Upper Cap) =====
  function addColour() {
    let newH = 0;
    const base = getSelected() || { h: 210, s: 0.72, v: 0.9 };

    if (state.colours.length === 0) {
      newH = 210;
    } else if (state.colours.length === 1) {
      newH = mod360(state.colours[0].h + 180);
    } else {
      const sorted = state.colours.map((c) => mod360(c.h)).sort((a, b) => a - b);
      let maxGap = -1;
      let bestMid = mod360(base.h + 45);
      for (let i = 0; i < sorted.length; i++) {
        const a = sorted[i];
        const b = i === sorted.length - 1 ? sorted[0] + 360 : sorted[i + 1];
        const gap = b - a;
        if (gap > maxGap) {
          maxGap = gap;
          bestMid = mod360(a + gap / 2);
        }
      }
      newH = bestMid;
    }

    const added = {
      id: state.nextId++,
      h: newH,
      s: clamp(base.s, 0, state.satRange),
      v: clamp(base.v, 0, state.lightRange),
    };

    state.colours.push(added);
    state.selectedId = added.id;
    state.isCustomHarmony = true;
    if (state.linked) {
      captureHarmonyRef();
    }
    setStatus(`Added colour #${state.colours.length}.`);
    renderAll();
  }

  function removeSelectedColour() {
    if (state.colours.length <= 1) return;
    const idx = state.colours.findIndex((c) => c.id === state.selectedId);
    if (idx === -1) return;
    state.colours.splice(idx, 1);
    const nextIdx = Math.min(idx, state.colours.length - 1);
    state.selectedId = state.colours[nextIdx].id;
    state.isCustomHarmony = true;
    if (state.linked) {
      captureHarmonyRef();
    }
    setStatus("Removed selected colour.");
    renderAll();
  }

  // ===== Randomise =====
  function randomisePalette() {
    const satCap = Math.max(0.25, state.satRange);
    const lightCap = Math.max(0.35, state.lightRange);

    if (state.presetId === "free" || !state.linked) {
      state.colours.forEach((c) => {
        c.h = Math.random() * 360;
        c.s = clamp(0.2 + Math.random() * 0.8 * satCap, 0, state.satRange);
        c.v = clamp(0.28 + Math.random() * 0.72 * lightCap, 0, state.lightRange);
      });
      setStatus("Randomised independent colours.");
      renderAll();
      return;
    }

    if (!state.isCustomHarmony) {
      const preset = HARMONY_PRESETS.find((p) => p.id === state.presetId);
      if (preset && preset.build) {
        const base = {
          h: Math.random() * 360,
          s: clamp(0.45 + Math.random() * 0.55 * satCap, 0, state.satRange),
          v: clamp(0.55 + Math.random() * 0.45 * lightCap, 0, state.lightRange),
        };
        applyHarmonyPreset(preset.id, base);
        setStatus(`Randomised ${preset.name} palette.`);
        return;
      }
    }

    // Custom linked harmony: rotate entire arrangement smoothly to a random hue
    captureHarmonyRef();
    const shiftH = Math.random() * 360;
    const anchor = state.harmonyRef[0];
    if (anchor) {
      const newS = clamp(0.4 + Math.random() * 0.6 * satCap, 0, state.satRange);
      const newV = clamp(0.5 + Math.random() * 0.5 * lightCap, 0, state.lightRange);
      const dS = newS - anchor.s;
      const dV = newV - anchor.v;
      for (const c of state.colours) {
        const refC = state.harmonyRef.find((r) => r.id === c.id);
        if (!refC) continue;
        c.h = mod360(refC.h + shiftH);
        c.s = clamp(refC.s + dS, 0, state.satRange);
        c.v = clamp(refC.v + dV, 0, state.lightRange);
      }
      captureHarmonyRef();
    }
    setStatus("Randomised linked custom harmony.");
    renderAll();
  }

  // ===== Manual HEX / RGB Editing =====
  function applyManualRgb(r, g, b, sourceLabel) {
    const sel = getSelected();
    if (!sel) return;
    const hsv = rgbToHsv(r, g, b);

    // Expand wheel range upward if the entered colour exceeds current slider ceiling
    let redraw = false;
    if (hsv.s > state.satRange) {
      state.satRange = Math.max(state.satRange, hsv.s);
      redraw = true;
    }
    if (hsv.v > state.lightRange) {
      state.lightRange = Math.max(state.lightRange, hsv.v);
      redraw = true;
    }

    if (state.linked) {
      captureHarmonyRef();
      updateColourPosition(sel.id, hsv.h, hsv.s, hsv.v);
      captureHarmonyRef();
    } else {
      sel.h = hsv.h;
      sel.s = hsv.s;
      sel.v = hsv.v;
      state.isCustomHarmony = true;
    }

    renderAll({ redrawWheel: redraw, skipTextInputs: true });
    const fmt = formatColour(sel);
    selectedSwatch.style.backgroundColor = fmt.hex;
    if (sourceLabel === "hex") {
      rgbInput.value = `${fmt.r}, ${fmt.g}, ${fmt.b}`;
    } else {
      hexInput.value = fmt.hex;
    }
    setStatus(`Updated colour to ${fmt.hex}.`);
  }

  hexInput.addEventListener("input", () => {
    const parsed = parseHexInput(hexInput.value);
    if (parsed) {
      applyManualRgb(parsed.r, parsed.g, parsed.b, "hex");
    }
  });

  hexInput.addEventListener("blur", () => {
    const sel = getSelected();
    if (sel) hexInput.value = formatColour(sel).hex;
  });

  rgbInput.addEventListener("input", () => {
    const parsed = parseRgbInput(rgbInput.value);
    if (parsed) {
      applyManualRgb(parsed.r, parsed.g, parsed.b, "rgb");
    }
  });

  rgbInput.addEventListener("blur", () => {
    const sel = getSelected();
    if (sel) {
      const f = formatColour(sel);
      rgbInput.value = `${f.r}, ${f.g}, ${f.b}`;
    }
  });

  // ===== Slider Interactions (Saturation & Lightness/Brightness) =====
  function beginSliderDrag() {
    state.sliderSnap = {
      satRange: state.satRange,
      lightRange: state.lightRange,
      colours: state.colours.map((c) => ({ id: c.id, h: c.h, s: c.s, v: c.v })),
    };
  }

  function endSliderDrag() {
    state.sliderSnap = null;
    if (state.linked) {
      captureHarmonyRef();
    }
  }

  satSlider.addEventListener("pointerdown", beginSliderDrag);
  satSlider.addEventListener("pointerup", endSliderDrag);
  satSlider.addEventListener("change", endSliderDrag);

  satSlider.addEventListener("input", () => {
    const newSat = Number(satSlider.value) / 100;
    const prevSat = state.sliderSnap ? state.sliderSnap.satRange : state.satRange;
    const srcColours = state.sliderSnap ? state.sliderSnap.colours : state.colours;

    state.satRange = newSat;

    for (const c of state.colours) {
      const base = srcColours.find((b) => b.id === c.id);
      if (!base) continue;
      if (state.linked || c.id === state.selectedId) {
        if (prevSat > 0.001) {
          c.s = clamp(base.s * (newSat / prevSat), 0, 1);
        } else {
          c.s = newSat;
        }
      } else {
        c.s = clamp(base.s, 0, newSat);
      }
    }

    if (state.linked && !state.sliderSnap) {
      captureHarmonyRef();
    }
    renderAll({ redrawWheel: true });
  });

  lightSlider.addEventListener("pointerdown", beginSliderDrag);
  lightSlider.addEventListener("pointerup", endSliderDrag);
  lightSlider.addEventListener("change", endSliderDrag);

  lightSlider.addEventListener("input", () => {
    const newLight = Number(lightSlider.value) / 100;
    const prevLight = state.sliderSnap ? state.sliderSnap.lightRange : state.lightRange;
    const srcColours = state.sliderSnap ? state.sliderSnap.colours : state.colours;

    state.lightRange = newLight;

    for (const c of state.colours) {
      const base = srcColours.find((b) => b.id === c.id);
      if (!base) continue;
      if (state.linked || c.id === state.selectedId) {
        if (prevLight > 0.001) {
          c.v = clamp(base.v * (newLight / prevLight), 0, 1);
        } else {
          c.v = newLight;
        }
      } else {
        c.v = clamp(base.v, 0, newLight);
      }
    }

    if (state.linked && !state.sliderSnap) {
      captureHarmonyRef();
    }
    renderAll({ redrawWheel: true });
  });

  // ===== Wheel Pointer Events (Click & Drag) =====
  wheelOverlay.addEventListener("pointerdown", (e) => {
    if (!state.colours.length) return;
    const handleId = e.target.dataset?.id ? Number(e.target.dataset.id) : null;

    if (handleId) {
      state.selectedId = handleId;
      state.draggingId = handleId;
    } else {
      const { dist } = pointerToWheel(e.clientX, e.clientY);
      if (dist > WHEEL_RADIUS + 14) return;
      const sel = getSelected();
      if (!sel) return;
      state.draggingId = sel.id;
    }

    if (state.linked) {
      captureHarmonyRef();
    }

    wheelOverlay.setPointerCapture(e.pointerId);
    if (!handleId) {
      applyPointerToActive(e.clientX, e.clientY, state.draggingId);
    }
    renderAll();
  });

  wheelOverlay.addEventListener("pointermove", (e) => {
    if (state.draggingId === null) return;
    applyPointerToActive(e.clientX, e.clientY, state.draggingId);
    renderAll();
  });

  function stopWheelDrag() {
    if (state.draggingId === null) return;
    state.draggingId = null;
    if (state.linked) {
      captureHarmonyRef();
    } else {
      state.isCustomHarmony = true;
    }
  }

  wheelOverlay.addEventListener("pointerup", stopWheelDrag);
  wheelOverlay.addEventListener("pointercancel", stopWheelDrag);

  // ===== Exporting: PNG, JPEG, SVG, Adobe ASE =====
  function buildExportLayout(count) {
    const cols = Math.min(5, Math.max(2, count));
    const rows = Math.ceil(count / cols);
    const cellW = 240;
    const cellH = 270;
    const padX = 56;
    const padTop = 96;
    const padBottom = 48;
    const width = padX * 2 + cols * cellW;
    const height = padTop + rows * cellH + padBottom;
    return { cols, rows, cellW, cellH, padX, padTop, width, height };
  }

  function escapeXml(text) {
    const amp = String.fromCharCode(38);
    const quote = String.fromCharCode(34);
    return String(text)
      .split(amp).join(amp + "amp;")
      .split("<").join(amp + "lt;")
      .split(">").join(amp + "gt;")
      .split(quote).join(amp + "quot;");
  }

  function triggerDownload(blob, filename) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function exportSvg(formatted) {
    const { cols, cellW, cellH, padX, padTop, width, height } = buildExportLayout(formatted.length);
    const presetName = HARMONY_PRESETS.find((p) => p.id === state.presetId)?.name || "Palette";
    const title = escapeXml(`AE Colour Forge - ${presetName}`);

    const items = formatted
      .map((col, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const cx = padX + c * cellW + cellW / 2;
        const cy = padTop + r * cellH + 86;
        return `
  <g>
    <circle cx="${cx}" cy="${cy}" r="66" fill="${col.hex}" stroke="rgba(0,0,0,0.12)" stroke-width="1.5" />
    <text x="${cx}" y="${cy + 98}" text-anchor="middle" font-family="Segoe UI, Inter, sans-serif" font-size="16" font-weight="600" fill="#1f1f24">${col.hex}</text>
    <text x="${cx}" y="${cy + 120}" text-anchor="middle" font-family="Segoe UI, Inter, sans-serif" font-size="12.5" fill="#52525b">${col.rgb}</text>
    <text x="${cx}" y="${cy + 140}" text-anchor="middle" font-family="Segoe UI, Inter, sans-serif" font-size="12.5" fill="#71717a">${col.hsl}</text>
  </g>`;
      })
      .join("");

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#f8f8fa" />
  <text x="${padX}" y="54" font-family="Segoe UI, Inter, sans-serif" font-size="22" font-weight="600" fill="#1f1f24">${title}</text>
  <text x="${width - padX}" y="54" text-anchor="end" font-family="Segoe UI, Inter, sans-serif" font-size="13" fill="#71717a">${formatted.length} colours</text>${items}
</svg>`;

    triggerDownload(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), "colour-forge-palette.svg");
    setStatus("Exported SVG palette.");
  }

  function exportRaster(formatted, format) {
    const { cols, cellW, cellH, padX, padTop, width, height } = buildExportLayout(formatted.length);
    const scale = 2;
    const out = document.createElement("canvas");
    out.width = width * scale;
    out.height = height * scale;
    const c = out.getContext("2d");
    c.scale(scale, scale);

    c.fillStyle = "#f8f8fa";
    c.fillRect(0, 0, width, height);

    const presetName = HARMONY_PRESETS.find((p) => p.id === state.presetId)?.name || "Palette";
    c.fillStyle = "#1f1f24";
    c.font = '600 22px "Segoe UI", Inter, sans-serif';
    c.textAlign = "left";
    c.fillText(`AE Colour Forge - ${presetName}`, padX, 54);

    c.fillStyle = "#71717a";
    c.font = '500 13px "Segoe UI", Inter, sans-serif';
    c.textAlign = "right";
    c.fillText(`${formatted.length} colours`, width - padX, 54);

    formatted.forEach((col, i) => {
      const colIdx = i % cols;
      const rowIdx = Math.floor(i / cols);
      const cx = padX + colIdx * cellW + cellW / 2;
      const cy = padTop + rowIdx * cellH + 86;

      c.beginPath();
      c.arc(cx, cy, 66, 0, Math.PI * 2);
      c.fillStyle = col.hex;
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.12)";
      c.lineWidth = 1.5;
      c.stroke();

      c.textAlign = "center";
      c.fillStyle = "#1f1f24";
      c.font = '600 16px "Segoe UI", Inter, sans-serif';
      c.fillText(col.hex, cx, cy + 98);

      c.fillStyle = "#52525b";
      c.font = '400 12.5px "Segoe UI", Inter, sans-serif';
      c.fillText(col.rgb, cx, cy + 120);

      c.fillStyle = "#71717a";
      c.fillText(col.hsl, cx, cy + 140);
    });

    const mime = format === "jpeg" ? "image/jpeg" : "image/png";
    out.toBlob(
      (blob) => {
        if (!blob) {
          setStatus("Export failed.", true);
          return;
        }
        triggerDownload(blob, `colour-forge-palette.${format}`);
        setStatus(`Exported ${format.toUpperCase()} palette.`);
      },
      mime,
      format === "jpeg" ? 0.94 : undefined
    );
  }

  // Build valid Adobe Swatch Exchange (.ase v1.0) binary for Photoshop & Illustrator
  function encodeUtf16BeNull(str) {
    const bytes = new Uint8Array((str.length + 1) * 2);
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      bytes[i * 2] = (code >> 8) & 0xff;
      bytes[i * 2 + 1] = code & 0xff;
    }
    return bytes;
  }

  function exportAse(formatted) {
    const presetName = HARMONY_PRESETS.find((p) => p.id === state.presetId)?.name || "Palette";
    const groupName = `AE Colour Forge - ${presetName}`;
    const blocks = [];

    // Group Start Block (0xC001)
    const gNameBytes = encodeUtf16BeNull(groupName);
    const gPayloadLen = 2 + gNameBytes.length;
    const gStart = new ArrayBuffer(6 + gPayloadLen);
    const gsView = new DataView(gStart);
    gsView.setUint16(0, 0xc001, false);
    gsView.setUint32(2, gPayloadLen, false);
    gsView.setUint16(6, groupName.length + 1, false);
    new Uint8Array(gStart, 8).set(gNameBytes);
    blocks.push(new Uint8Array(gStart));

    // Colour Entry Blocks (0x0001)
    for (const col of formatted) {
      const nameBytes = encodeUtf16BeNull(col.hex);
      const payloadLen = 2 + nameBytes.length + 4 + 12 + 2;
      const buf = new ArrayBuffer(6 + payloadLen);
      const dv = new DataView(buf);
      let pos = 0;
      dv.setUint16(pos, 0x0001, false); pos += 2;
      dv.setUint32(pos, payloadLen, false); pos += 4;
      dv.setUint16(pos, col.hex.length + 1, false); pos += 2;
      new Uint8Array(buf, pos).set(nameBytes); pos += nameBytes.length;
      // "RGB " colour space tag (trailing space required by spec)
      dv.setUint8(pos++, 0x52); // R
      dv.setUint8(pos++, 0x47); // G
      dv.setUint8(pos++, 0x42); // B
      dv.setUint8(pos++, 0x20); // space
      dv.setFloat32(pos, col.r / 255, false); pos += 4;
      dv.setFloat32(pos, col.g / 255, false); pos += 4;
      dv.setFloat32(pos, col.b / 255, false); pos += 4;
      dv.setUint16(pos, 2, false); // 2 = Normal colour
      blocks.push(new Uint8Array(buf));
    }

    // Group End Block (0xC002)
    const gEnd = new ArrayBuffer(6);
    const geView = new DataView(gEnd);
    geView.setUint16(0, 0xc002, false);
    geView.setUint32(2, 0, false);
    blocks.push(new Uint8Array(gEnd));

    // Header: "ASEF", version 1.0, block count
    const totalSize = 12 + blocks.reduce((acc, b) => acc + b.length, 0);
    const finalBuf = new Uint8Array(totalSize);
    const headView = new DataView(finalBuf.buffer);
    finalBuf[0] = 0x41; // A
    finalBuf[1] = 0x53; // S
    finalBuf[2] = 0x45; // E
    finalBuf[3] = 0x46; // F
    headView.setUint16(4, 1, false);
    headView.setUint16(6, 0, false);
    headView.setUint32(8, blocks.length, false);

    let offset = 12;
    for (const block of blocks) {
      finalBuf.set(block, offset);
      offset += block.length;
    }

    triggerDownload(
      new Blob([finalBuf], { type: "application/octet-stream" }),
      "colour-forge-palette.ase"
    );
    setStatus("Exported Adobe ASE swatches.");
  }

  // ===== Wire Up Controls =====
  for (const preset of HARMONY_PRESETS) {
    const opt = document.createElement("option");
    opt.value = preset.id;
    opt.textContent = preset.name;
    harmonySelect.appendChild(opt);
  }

  harmonySelect.addEventListener("change", () => {
    applyHarmonyPreset(harmonySelect.value);
  });

  linkBtn.addEventListener("click", () => {
    const next = !state.linked;
    if (next) {
      state.isCustomHarmony = true;
      setLinked(true, "Linked — current arrangement saved as harmony.");
    } else {
      setLinked(false, "Unlinked — drag colours freely.");
    }
  });

  centerToggleBtn.addEventListener("click", () => {
    state.wheelCenter = state.wheelCenter === "white" ? "dark" : "white";
    renderAll({ redrawWheel: true });
    setStatus(
      state.wheelCenter === "white"
        ? "Switched to white-centred wheel."
        : "Switched to dark-centred wheel."
    );
  });

  addBtn.addEventListener("click", addColour);
  removeBtn.addEventListener("click", removeSelectedColour);
  randomBtn.addEventListener("click", randomisePalette);

  exportBtn.addEventListener("click", () => {
    const formatted = state.colours.map(formatColour);
    const fmt = exportFormat.value;
    if (fmt === "svg") exportSvg(formatted);
    else if (fmt === "ase") exportAse(formatted);
    else exportRaster(formatted, fmt);
  });

  // ===== Initialize Default Palette =====
  applyHarmonyPreset("triadic", { h: 208, s: 0.68, v: 0.91 });
  drawWheelCanvas();
  setStatus("Drag handles on the wheel or pick a harmony preset.");
})();
