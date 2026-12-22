(() => {
  // ===== State =====
  const state = {
    image: null,
    fileName: "",
    pixels: [], // Downsampled RGB pixels for fast re-clustering
    requestedCount: 6,
    palette: [], // Array of { r, g, b, hex, rgb, hsl, share }
  };

  // ===== DOM References =====
  const dropzone = document.getElementById("cl-dropzone");
  const fileInput = document.getElementById("cl-file-input");
  const workspaceArea = document.getElementById("cl-workspace-area");
  const previewImg = document.getElementById("cl-preview-img");
  const stageMeta = document.getElementById("cl-stage-meta");
  const infoName = document.getElementById("cl-info-name");
  const infoDims = document.getElementById("cl-info-dims");
  const infoCount = document.getElementById("cl-info-count");
  const mergeNote = document.getElementById("cl-merge-note");
  const paletteGrid = document.getElementById("cl-palette-grid");

  const changeBtn = document.getElementById("cl-change-btn");
  const clearBtn = document.getElementById("cl-clear-btn");
  const countSlider = document.getElementById("cl-count-slider");
  const countVal = document.getElementById("cl-count-val");
  const exportFormat = document.getElementById("cl-export-format");
  const exportBtn = document.getElementById("cl-export-btn");
  const statusEl = document.getElementById("cl-status");

  // ===== Helpers =====
  function setStatus(msg, isError = false) {
    statusEl.textContent = msg;
    statusEl.classList.toggle("is-error", isError);
  }

  function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function rgbToHex(r, g, b) {
    const toHex = (n) => clampByte(n).toString(16).padStart(2, "0").toUpperCase();
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const delta = max - min;
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (delta !== 0) {
      s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
      if (max === rn) h = ((gn - bn) / delta + (gn < bn ? 6 : 0)) / 6;
      else if (max === gn) h = ((bn - rn) / delta + 2) / 6;
      else h = ((rn - gn) / delta + 4) / 6;
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100),
    };
  }

  // Weighted Euclidean distance (redmean) — more perceptually accurate than raw RGB
  function colorDist(a, b) {
    const rMean = (a.r + b.r) / 2;
    const dr = a.r - b.r;
    const dg = a.g - b.g;
    const db = a.b - b.b;
    return Math.sqrt(
      (2 + rMean / 256) * dr * dr +
        4 * dg * dg +
        (2 + (255 - rMean) / 256) * db * db
    );
  }

  function formatColor(r, g, b, share) {
    const rr = clampByte(r);
    const gg = clampByte(g);
    const bb = clampByte(b);
    const hsl = rgbToHsl(rr, gg, bb);
    return {
      r: rr,
      g: gg,
      b: bb,
      hex: rgbToHex(rr, gg, bb),
      rgb: `rgb(${rr}, ${gg}, ${bb})`,
      hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`,
      share,
    };
  }

  // ===== Sample Image Pixels =====
  function samplePixels(img) {
    const maxDim = 140;
    const w = img.naturalWidth || img.width || 256;
    const h = img.naturalHeight || img.height || 256;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const sw = Math.max(1, Math.round(w * scale));
    const sh = Math.max(1, Math.round(h * scale));

    const off = document.createElement("canvas");
    off.width = sw;
    off.height = sh;
    const octx = off.getContext("2d");
    octx.drawImage(img, 0, 0, sw, sh);

    const data = octx.getImageData(0, 0, sw, sh).data;
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue; // Ignore transparent pixels
      pixels.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
    }
    return pixels;
  }

  // ===== Dominant Colour Extraction (K-Means + Near-Duplicate Merging) =====
  function extractPalette(pixels, k) {
    if (!pixels.length) return [];

    // Deterministic farthest-first seed selection so results are stable & representative
    const centroids = [Object.assign({}, pixels[Math.floor(pixels.length / 2)])];
    while (centroids.length < k && centroids.length < pixels.length) {
      let bestIdx = 0;
      let bestDist = -1;
      const step = Math.max(1, Math.floor(pixels.length / 1200));
      for (let i = 0; i < pixels.length; i += step) {
        const p = pixels[i];
        let minD = Infinity;
        for (let c = 0; c < centroids.length; c++) {
          const d = colorDist(p, centroids[c]);
          if (d < minD) minD = d;
        }
        if (minD > bestDist) {
          bestDist = minD;
          bestIdx = i;
        }
      }
      centroids.push(Object.assign({}, pixels[bestIdx]));
    }

    // K-means iterations
    const counts = new Array(centroids.length).fill(0);
    for (let iter = 0; iter < 10; iter++) {
      const sumR = new Array(centroids.length).fill(0);
      const sumG = new Array(centroids.length).fill(0);
      const sumB = new Array(centroids.length).fill(0);
      counts.fill(0);

      for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i];
        let best = 0;
        let minD = Infinity;
        for (let c = 0; c < centroids.length; c++) {
          const d = colorDist(p, centroids[c]);
          if (d < minD) {
            minD = d;
            best = c;
          }
        }
        sumR[best] += p.r;
        sumG[best] += p.g;
        sumB[best] += p.b;
        counts[best]++;
      }

      for (let c = 0; c < centroids.length; c++) {
        if (counts[c] > 0) {
          centroids[c].r = sumR[c] / counts[c];
          centroids[c].g = sumG[c] / counts[c];
          centroids[c].b = sumB[c] / counts[c];
        }
      }
    }

    // Build clusters sorted by dominance (highest pixel count first)
    let clusters = centroids
      .map((c, idx) => ({ r: c.r, g: c.g, b: c.b, count: counts[idx] }))
      .filter((c) => c.count > 0)
      .sort((a, b) => b.count - a.count);

    // Merge only extremely similar colours (avoid duplicates without merging distinct tones)
    const MERGE_THRESHOLD = 28;
    const merged = [];
    for (const cl of clusters) {
      const match = merged.find((m) => colorDist(m, cl) < MERGE_THRESHOLD);
      if (match) {
        const total = match.count + cl.count;
        match.r = (match.r * match.count + cl.r * cl.count) / total;
        match.g = (match.g * match.count + cl.g * cl.count) / total;
        match.b = (match.b * match.count + cl.b * cl.count) / total;
        match.count = total;
      } else {
        merged.push({ ...cl });
      }
    }

    merged.sort((a, b) => b.count - a.count);
    const totalPixels = merged.reduce((acc, m) => acc + m.count, 0) || 1;
    return merged.map((m) => formatColor(m.r, m.g, m.b, m.count / totalPixels));
  }

  // ===== Render Palette Circles =====
  function renderPalette() {
    paletteGrid.innerHTML = "";
    const count = state.palette.length;
    infoCount.textContent = `${count} ${count === 1 ? "colour" : "colours"}`;

    if (state.image && count < state.requestedCount) {
      mergeNote.textContent = `Merged near-identical tones (${count} unique shown)`;
    } else {
      mergeNote.textContent = "";
    }

    for (const col of state.palette) {
      const card = document.createElement("div");
      card.className = "cl-swatch-card";

      const circle = document.createElement("div");
      circle.className = "cl-swatch-circle";
      circle.style.backgroundColor = col.hex;
      circle.title = col.hex;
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

  function runExtraction() {
    if (!state.pixels.length) return;
    state.palette = extractPalette(state.pixels, state.requestedCount);
    renderPalette();
  }

  // ===== Load Image =====
  function loadImageFile(file) {
    if (!file) return;
    const okType =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp|svg)$/i.test(file.name || "");
    if (!okType) {
      setStatus("Please choose a PNG, JPG, JPEG, WebP, or SVG file.", true);
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      state.image = img;
      state.fileName = file.name || "image";
      previewImg.src = url;
      state.pixels = samplePixels(img);

      dropzone.hidden = true;
      workspaceArea.hidden = false;
      changeBtn.hidden = false;
      clearBtn.hidden = false;
      exportBtn.disabled = false;

      const dims =
        img.naturalWidth && img.naturalHeight
          ? `${img.naturalWidth} × ${img.naturalHeight} px`
          : "Vector SVG";
      infoName.textContent = state.fileName;
      infoDims.textContent = dims;
      stageMeta.textContent = dims;

      runExtraction();
      setStatus("Palette extracted.");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setStatus("Could not load that image.", true);
    };
    img.src = url;
  }

  // ===== Export Palette (PNG / JPEG / SVG) =====
  function buildExportLayout() {
    const count = state.palette.length;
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

  function exportSvg() {
    const { cols, cellW, cellH, padX, padTop, width, height } = buildExportLayout();
    const baseName = (state.fileName || "palette").replace(/\.[^.]+$/, "");
    const amp = String.fromCharCode(38);
    const quote = String.fromCharCode(34);
    const title = `AE Colour Lab - ${baseName}`
    .split(amp).join(amp + "amp;")
    .split("<").join(amp + "lt;")
    .split(">").join(amp + "gt;")
    .split(quote).join(amp + "quot;");
        const items = state.palette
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
  <text x="${width - padX}" y="54" text-anchor="end" font-family="Segoe UI, Inter, sans-serif" font-size="13" fill="#71717a">${state.palette.length} colours</text>${items}
</svg>`;

    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${baseName}-palette.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    setStatus("Exported SVG palette.");
  }

  function exportRaster(format) {
    const { cols, cellW, cellH, padX, padTop, width, height } = buildExportLayout();
    const scale = 2; // Crisp high-resolution output
    const out = document.createElement("canvas");
    out.width = width * scale;
    out.height = height * scale;
    const c = out.getContext("2d");
    c.scale(scale, scale);

    c.fillStyle = "#f8f8fa";
    c.fillRect(0, 0, width, height);

    const baseName = (state.fileName || "palette").replace(/\.[^.]+$/, "");
    c.fillStyle = "#1f1f24";
    c.font = '600 22px "Segoe UI", Inter, sans-serif';
    c.textAlign = "left";
    c.fillText(`AE Colour Lab — ${baseName}`, padX, 54);

    c.fillStyle = "#71717a";
    c.font = '500 13px "Segoe UI", Inter, sans-serif';
    c.textAlign = "right";
    c.fillText(`${state.palette.length} colours`, width - padX, 54);

    state.palette.forEach((col, i) => {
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
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${baseName}-palette.${format}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1500);
        setStatus(`Exported ${format.toUpperCase()} palette.`);
      },
      mime,
      format === "jpeg" ? 0.94 : undefined
    );
  }

  // ===== Event Wiring =====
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

  countSlider.addEventListener("input", () => {
    state.requestedCount = Number(countSlider.value);
    countVal.textContent = String(state.requestedCount);
    runExtraction();
  });

  clearBtn.addEventListener("click", () => {
    state.image = null;
    state.pixels = [];
    state.palette = [];
    previewImg.removeAttribute("src");
    dropzone.hidden = false;
    workspaceArea.hidden = true;
    changeBtn.hidden = true;
    clearBtn.hidden = true;
    exportBtn.disabled = true;
    stageMeta.textContent = "No image loaded";
    paletteGrid.innerHTML = "";
    setStatus("");
  });

  exportBtn.addEventListener("click", () => {
    if (!state.palette.length) return;
    const fmt = exportFormat.value;
    if (fmt === "svg") exportSvg();
    else exportRaster(fmt);
  });
})();