// ===== AE Resize: Local Crop, Exact W×H Resize & Target-Size Compressor =====
(() => {
  const dropzone = document.getElementById("rz-dropzone");
  const fileInput = document.getElementById("rz-file-input");
  const clearBtn = document.getElementById("rz-clear-btn");

  const workspaceArea = document.getElementById("rz-workspace-area");
  const ratioGroup = document.getElementById("rz-ratio-group");
  const resetCropBtn = document.getElementById("rz-reset-crop-btn");
  const previewImg = document.getElementById("rz-preview-img");
  const cropBox = document.getElementById("rz-crop-box");

  const fileNameEl = document.getElementById("rz-file-name");
  const origDimsEl = document.getElementById("rz-orig-dims");
  const cropDimsEl = document.getElementById("rz-crop-dims");
  const origSizeEl = document.getElementById("rz-orig-size");

  const modePixelsBtn = document.getElementById("rz-mode-pixels-btn");
  const modeScaleBtn = document.getElementById("rz-mode-scale-btn");
  const pixelsGroup = document.getElementById("rz-pixels-group");
  const widthInput = document.getElementById("rz-width");
  const heightInput = document.getElementById("rz-height");
  const lockRatioInput = document.getElementById("rz-lock-ratio");
  const useCropBtn = document.getElementById("rz-use-crop-btn");
  const fitGroup = document.getElementById("rz-fit-group");
  const fitModeSelect = document.getElementById("rz-fit-mode");

  const scaleGroup = document.getElementById("rz-scale-group");
  const scaleRange = document.getElementById("rz-scale-range");
  const scaleValueEl = document.getElementById("rz-scale-value");
  const scalePresets = document.getElementById("rz-scale-presets");

  const formatSelect = document.getElementById("rz-format");
  const targetToggle = document.getElementById("rz-target-toggle");
  const targetGroup = document.getElementById("rz-target-group");
  const targetValueInput = document.getElementById("rz-target-value");
  const targetUnitSelect = document.getElementById("rz-target-unit");
  const targetNoteEl = document.getElementById("rz-target-note");

  const qualityGroup = document.getElementById("rz-quality-group");
  const qualityInput = document.getElementById("rz-quality");
  const qualityValueEl = document.getElementById("rz-quality-value");

  const bgGroup = document.getElementById("rz-bg-group");
  const bgTransparentWrap = document.getElementById("rz-bg-transparent-wrap");
  const bgTransparentInput = document.getElementById("rz-bg-transparent");
  const bgColorRow = document.getElementById("rz-bg-color-row");
  const bgColorInput = document.getElementById("rz-bg-color");
  const bgHexEl = document.getElementById("rz-bg-hex");

  const newDimsEl = document.getElementById("rz-new-dims");
  const newSizeEl = document.getElementById("rz-new-size");
  const sizeDiffEl = document.getElementById("rz-size-diff");
  const usedQualityRow = document.getElementById("rz-used-quality-row");
  const usedQualityEl = document.getElementById("rz-used-quality");
  const downloadBtn = document.getElementById("rz-download-btn");
  const statusEl = document.getElementById("rz-status");

  const MAX_DIMENSION = 12000;
  const MIME_TO_EXT = {
    "image/webp": "webp",
    "image/png": "png",
    "image/jpeg": "jpg",
  };

  let sourceFile = null;
  let sourceImage = null;
  let sourceObjectUrl = null;
  let outputBlob = null;
  let outputExt = "png";
  let outputWidth = 0;
  let outputHeight = 0;

  let mode = "pixels"; // "pixels" | "scale"
  let activeRatioKey = "original";
  let crop = { x: 0, y: 0, w: 1, h: 1 }; // Normalized [0..1]
  let dragState = null;
  let latestRunId = 0;
  let debounceTimer = null;

  // ===== Helpers =====
  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function formatBytes(bytes) {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const val = bytes / Math.pow(1024, i);
    return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function formatTypeLabel(mime) {
    const sub = (mime || "").split("/")[1] || "PNG";
    return sub.toUpperCase().replace("JPEG", "JPG");
  }

  function setStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
  }

  function getEffectiveMime() {
    const selected = formatSelect.value;
    if (selected !== "original") return selected;
    if (!sourceFile) return "image/png";
    if (sourceFile.type === "image/jpeg") return "image/jpeg";
    if (sourceFile.type === "image/webp") return "image/webp";
    return "image/png";
  }

  function getCropPixelRect() {
    if (!sourceImage) return { sx: 0, sy: 0, sw: 0, sh: 0 };
    const nw = sourceImage.naturalWidth;
    const nh = sourceImage.naturalHeight;
    const sx = clamp(Math.round(crop.x * nw), 0, Math.max(0, nw - 1));
    const sy = clamp(Math.round(crop.y * nh), 0, Math.max(0, nh - 1));
    const sw = clamp(Math.round(crop.w * nw), 1, nw - sx);
    const sh = clamp(Math.round(crop.h * nh), 1, nh - sy);
    return { sx, sy, sw, sh };
  }

  function getPresetRatioNumber(key) {
    if (!sourceImage) return null;
    if (key === "free") return null;
    if (key === "original") return sourceImage.naturalWidth / sourceImage.naturalHeight;
    const [w, h] = key.split(":").map(Number);
    return w && h ? w / h : null;
  }

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    });
  }

  function resetOutputSummary() {
    outputBlob = null;
    downloadBtn.disabled = true;
    newDimsEl.textContent = "—";
    newSizeEl.textContent = "—";
    sizeDiffEl.textContent = "—";
    usedQualityRow.hidden = true;
    usedQualityEl.textContent = "—";
  }

  function updateControlVisibility() {
    const mime = getEffectiveMime();
    const isPng = mime === "image/png";
    const isJpeg = mime === "image/jpeg";
    const isPixels = mode === "pixels";
    const isUnlockedPixels = isPixels && !lockRatioInput.checked;
    const isContain = isUnlockedPixels && fitModeSelect.value === "contain";

    modePixelsBtn.classList.toggle("active", isPixels);
    modePixelsBtn.setAttribute("aria-selected", String(isPixels));
    modeScaleBtn.classList.toggle("active", !isPixels);
    modeScaleBtn.setAttribute("aria-selected", String(!isPixels));

    pixelsGroup.hidden = !isPixels;
    scaleGroup.hidden = isPixels;
    fitGroup.hidden = !isUnlockedPixels;

    const useTarget = targetToggle.checked;
    targetGroup.hidden = !useTarget;
    qualityGroup.hidden = isPng || useTarget;

    if (useTarget && isPng) {
      targetNoteEl.textContent = "PNG is lossless and ignores quality settings — pick WebP or JPEG to hit a target file size.";
    } else {
      targetNoteEl.textContent = "Auto-adjusts quality while keeping your exact pixel dimensions.";
    }

    if (isJpeg) {
      bgGroup.hidden = false;
      bgTransparentWrap.hidden = true;
      bgColorRow.hidden = false;
    } else if (isContain) {
      bgGroup.hidden = false;
      bgTransparentWrap.hidden = false;
      bgColorRow.hidden = bgTransparentInput.checked;
    } else {
      bgGroup.hidden = true;
    }

    useCropBtn.disabled = !sourceImage;
  }

  function updateScaleChipHighlight() {
    const current = Number(scaleRange.value);
    scalePresets.querySelectorAll(".rz-chip").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.scale) === current);
    });
  }

  // ===== Crop Overlay Rendering =====
  function updateCropBoxUI() {
    if (!sourceImage || workspaceArea.hidden) return;
    const rect = previewImg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    cropBox.style.left = `${crop.x * rect.width}px`;
    cropBox.style.top = `${crop.y * rect.height}px`;
    cropBox.style.width = `${crop.w * rect.width}px`;
    cropBox.style.height = `${crop.h * rect.height}px`;

    const { sw, sh } = getCropPixelRect();
    cropDimsEl.textContent = `${sw} × ${sh} px`;
  }

  function applyAspectPreset(key) {
    activeRatioKey = key;
    ratioGroup.querySelectorAll(".rz-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.ratio === key);
    });

    if (!sourceImage) return;

    if (key === "original" || key === "free") {
      if (key === "original") {
        crop = { x: 0, y: 0, w: 1, h: 1 };
      }
    } else {
      const targetRatio = getPresetRatioNumber(key);
      const natRatio = sourceImage.naturalWidth / sourceImage.naturalHeight;
      let nw = 1;
      let nh = 1;

      if (targetRatio >= natRatio) {
        nw = 1;
        nh = natRatio / targetRatio;
      } else {
        nh = 1;
        nw = targetRatio / natRatio;
      }

      crop = {
        x: (1 - nw) / 2,
        y: (1 - nh) / 2,
        w: nw,
        h: nh,
      };
    }

    if (mode === "pixels" && lockRatioInput.checked) {
      syncInputsToCropSize();
    }

    updateCropBoxUI();
    scheduleExport();
  }

  function syncInputsToCropSize() {
    if (!sourceImage) return;
    const { sw, sh } = getCropPixelRect();
    widthInput.value = String(sw);
    heightInput.value = String(sh);
  }

  // ===== Drag / Resize Handlers =====
  function onPointerDown(event) {
    if (!sourceImage) return;
    const rect = previewImg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const handleEl = event.target.closest(".rz-handle");
    const action = handleEl ? handleEl.dataset.handle : "move";

    event.preventDefault();
    event.stopPropagation();

    dragState = {
      pointerId: event.pointerId,
      action,
      startX: event.clientX,
      startY: event.clientY,
      dispW: rect.width,
      dispH: rect.height,
      startCrop: { ...crop },
      ratio: getPresetRatioNumber(activeRatioKey),
    };

    try {
      cropBox.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if browser refuses capture
    }
  }

  function onPointerMove(event) {
    if (!dragState || !sourceImage || event.pointerId !== dragState.pointerId) return;
    event.preventDefault();

    const { action, startX, startY, dispW, dispH, startCrop, ratio } = dragState;
    const nw = sourceImage.naturalWidth;
    const nh = sourceImage.naturalHeight;

    if (action === "move") {
      const dxNorm = (event.clientX - startX) / dispW;
      const dyNorm = (event.clientY - startY) / dispH;
      crop.x = clamp(startCrop.x + dxNorm, 0, 1 - startCrop.w);
      crop.y = clamp(startCrop.y + dyNorm, 0, 1 - startCrop.h);
      updateCropBoxUI();
      return;
    }

    // Corner resize in natural image pixel coordinates
    const scaleX = nw / dispW;
    const scaleY = nh / dispH;
    const px = startCrop.x * nw;
    const py = startCrop.y * nh;
    const pw = startCrop.w * nw;
    const ph = startCrop.h * nh;

    const imgRect = previewImg.getBoundingClientRect();
    const curX = clamp((event.clientX - imgRect.left) * scaleX, 0, nw);
    const curY = clamp((event.clientY - imgRect.top) * scaleY, 0, nh);

    let ax = px;
    let ay = py;
    let maxW = nw;
    let maxH = nh;
    let rawW = 0;
    let rawH = 0;

    if (action === "se") {
      ax = px;
      ay = py;
      maxW = nw - ax;
      maxH = nh - ay;
      rawW = curX - ax;
      rawH = curY - ay;
    } else if (action === "sw") {
      ax = px + pw;
      ay = py;
      maxW = ax;
      maxH = nh - ay;
      rawW = ax - curX;
      rawH = curY - ay;
    } else if (action === "ne") {
      ax = px;
      ay = py + ph;
      maxW = nw - ax;
      maxH = ay;
      rawW = curX - ax;
      rawH = ay - curY;
    } else if (action === "nw") {
      ax = px + pw;
      ay = py + ph;
      maxW = ax;
      maxH = ay;
      rawW = ax - curX;
      rawH = ay - curY;
    }

    const minSide = Math.min(20, nw, nh);
    let w = Math.max(0, rawW);
    let h = Math.max(0, rawH);

    if (ratio !== null) {
      w = Math.max(w, h * ratio);
      h = w / ratio;

      if (w > maxW) {
        w = maxW;
        h = w / ratio;
      }
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }

      let minW = ratio >= 1 ? minSide * ratio : minSide;
      let minH = minW / ratio;
      if (minW > maxW) {
        minW = maxW;
        minH = minW / ratio;
      }
      if (minH > maxH) {
        minH = maxH;
        minW = minH * ratio;
      }
      if (w < minW) {
        w = minW;
        h = minH;
      }
    } else {
      w = clamp(w, Math.min(minSide, maxW), maxW);
      h = clamp(h, Math.min(minSide, maxH), maxH);
    }

    let nx = ax;
    let ny = ay;
    if (action === "sw" || action === "nw") nx = ax - w;
    if (action === "ne" || action === "nw") ny = ay - h;

    crop = {
      x: clamp(nx / nw, 0, 1),
      y: clamp(ny / nh, 0, 1),
      w: clamp(w / nw, 0.001, 1),
      h: clamp(h / nh, 0.001, 1),
    };

    updateCropBoxUI();
  }

  function onPointerUp(event) {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const wasResize = dragState.action !== "move";
    dragState = null;

    try {
      cropBox.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore
    }

    if (wasResize && mode === "pixels" && lockRatioInput.checked && activeRatioKey === "free") {
      syncInputsToCropSize();
    }

    scheduleExport(0);
  }

  // ===== Output Calculation & Export =====
  function computeTargetDimensions(sw, sh) {
    if (mode === "scale") {
      const pct = clamp(Number(scaleRange.value) || 100, 10, 400) / 100;
      return {
        tw: Math.max(1, Math.round(sw * pct)),
        th: Math.max(1, Math.round(sh * pct)),
      };
    }

    const tw = Math.floor(Number(widthInput.value));
    const th = Math.floor(Number(heightInput.value));
    if (!Number.isFinite(tw) || !Number.isFinite(th) || tw < 1 || th < 1) {
      return { error: "Enter valid positive pixel Width and Height." };
    }
    if (tw > MAX_DIMENSION || th > MAX_DIMENSION) {
      return { error: `Maximum supported dimension is ${MAX_DIMENSION} px.` };
    }
    return { tw, th };
  }

  function scheduleExport(delay = 180) {
    saveResizeState();
    clearTimeout(debounceTimer);
    clearTimeout(debounceTimer);
    if (!sourceImage) return;
    if (delay <= 0) {
      exportImage();
    } else {
      debounceTimer = setTimeout(exportImage, delay);
    }
  }

  async function exportImage() {
    if (!sourceImage || !sourceFile) return;

    const runId = ++latestRunId;
    const { sx, sy, sw, sh } = getCropPixelRect();
    const dims = computeTargetDimensions(sw, sh);

    if (dims.error) {
      resetOutputSummary();
      setStatus(dims.error, true);
      return;
    }

    const { tw, th } = dims;
    const requestedMime = getEffectiveMime();
    const isJpeg = requestedMime === "image/jpeg";
    const isPng = requestedMime === "image/png";
    const fitMode = mode === "pixels" && !lockRatioInput.checked ? fitModeSelect.value : "stretch";

    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setStatus("Canvas is not available in this browser.", true);
      return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    if (isJpeg || (fitMode === "contain" && !bgTransparentInput.checked)) {
      ctx.fillStyle = bgColorInput.value || "#ffffff";
      ctx.fillRect(0, 0, tw, th);
    }

    if (fitMode === "cover") {
      const srcRatio = sw / sh;
      const dstRatio = tw / th;
      if (srcRatio > dstRatio) {
        const adjW = sh * dstRatio;
        const adjX = sx + (sw - adjW) / 2;
        ctx.drawImage(sourceImage, adjX, sy, adjW, sh, 0, 0, tw, th);
      } else {
        const adjH = sw / dstRatio;
        const adjY = sy + (sh - adjH) / 2;
        ctx.drawImage(sourceImage, sx, adjY, sw, adjH, 0, 0, tw, th);
      }
    } else if (fitMode === "contain") {
      const scale = Math.min(tw / sw, th / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(sourceImage, sx, sy, sw, sh, (tw - dw) / 2, (th - dh) / 2, dw, dh);
    } else {
      ctx.drawImage(sourceImage, sx, sy, sw, sh, 0, 0, tw, th);
    }

    downloadBtn.disabled = true;
    setStatus(targetToggle.checked && !isPng ? "Optimizing quality for target size..." : "Rendering...");

    let blob = null;
    let usedQuality = null;
    let targetMissed = false;
    let targetBytes = null;

    if (targetToggle.checked && !isPng) {
      const rawTarget = Number(targetValueInput.value);
      if (!Number.isFinite(rawTarget) || rawTarget <= 0) {
        resetOutputSummary();
        setStatus("Enter a valid target file size greater than 0.", true);
        return;
      }

      targetBytes = Math.round(
        rawTarget * (targetUnitSelect.value === "MB" ? 1024 * 1024 : 1024)
      );

      // Try highest quality first
      let highQ = 0.95;
      let highBlob = await canvasToBlob(canvas, requestedMime, highQ);
      if (runId !== latestRunId) return;

      if (!highBlob) {
        resetOutputSummary();
        setStatus("Export failed. Try smaller dimensions or another format.", true);
        return;
      }

      if (highBlob.size <= targetBytes) {
        blob = highBlob;
        usedQuality = highQ;
      } else {
        // Check minimum quality floor
        let lowQ = 0.05;
        let lowBlob = await canvasToBlob(canvas, requestedMime, lowQ);
        if (runId !== latestRunId) return;

        if (lowBlob && lowBlob.size > targetBytes) {
          blob = lowBlob;
          usedQuality = lowQ;
          targetMissed = true;
        } else {
          let bestBlob = lowBlob;
          let bestQ = lowQ;

          for (let i = 0; i < 8; i++) {
            const midQ = (lowQ + highQ) / 2;
            const midBlob = await canvasToBlob(canvas, requestedMime, midQ);
            if (runId !== latestRunId) return;
            if (!midBlob) break;

            if (midBlob.size <= targetBytes) {
              bestBlob = midBlob;
              bestQ = midQ;
              lowQ = midQ;
            } else {
              highQ = midQ;
            }
          }

          blob = bestBlob;
          usedQuality = bestQ;
        }
      }
    } else {
      const q = isPng ? undefined : Number(qualityInput.value) / 100;
      blob = await canvasToBlob(canvas, requestedMime, q);
      if (runId !== latestRunId) return;
    }

    if (!blob) {
      resetOutputSummary();
      setStatus("Export failed. Try smaller dimensions or another format.", true);
      return;
    }

    const actualMime = blob.type || requestedMime;
    outputBlob = blob;
    outputExt = MIME_TO_EXT[actualMime] || "png";
    outputWidth = tw;
    outputHeight = th;

    newDimsEl.textContent = `${tw} × ${th} px`;
    newSizeEl.textContent = formatBytes(blob.size);

    if (sourceFile.size > 0) {
      const diffPct = ((blob.size - sourceFile.size) / sourceFile.size) * 100;
      if (Math.abs(diffPct) < 0.5) {
        sizeDiffEl.textContent = "Same size";
      } else if (diffPct < 0) {
        sizeDiffEl.textContent = `${Math.round(diffPct)}% smaller`;
      } else {
        sizeDiffEl.textContent = `+${Math.round(diffPct)}% larger`;
      }
    } else {
      sizeDiffEl.textContent = "—";
    }

    if (usedQuality !== null) {
      usedQualityRow.hidden = false;
      usedQualityEl.textContent = `${Math.round(usedQuality * 100)}%`;
    } else {
      usedQualityRow.hidden = true;
    }

    downloadBtn.disabled = false;

    if (actualMime !== requestedMime) {
      setStatus(
        `Your browser does not support ${formatTypeLabel(requestedMime)} export, so it used ${formatTypeLabel(actualMime)}.`
      );
    } else if (targetMissed) {
      setStatus(
        `Reached minimum quality (5%) at ${formatBytes(blob.size)} — lower pixel dimensions or switch to WebP to go under ${formatBytes(targetBytes)}.`,
        true
      );
    } else if (targetToggle.checked && isPng) {
      setStatus("Ready as lossless PNG. Switch to WebP or JPEG to hit a target file size.");
    } else if (targetBytes !== null) {
      setStatus(`Hit target (${formatBytes(blob.size)} ≤ ${formatBytes(targetBytes)}) at ${Math.round(usedQuality * 100)}% quality.`);
    } else {
      setStatus(`Ready to download (${tw} × ${th} px ${formatTypeLabel(actualMime)}).`);
    }
  }

  // ===== File Loading & Reset =====
let rzSession = 0;

  function clearWorkspace() {
    rzSession += 1;
    latestRunId += 1;
    clearTimeout(debounceTimer);
    dragState = null;

    if (sourceObjectUrl) {
      URL.revokeObjectURL(sourceObjectUrl);
      sourceObjectUrl = null;
    }

    sourceFile = null;
    sourceImage = null;
    fileInput.value = "";
    previewImg.removeAttribute("src");

    dropzone.hidden = false;
    workspaceArea.hidden = true;
    clearBtn.hidden = true;

    fileNameEl.textContent = "—";
    origDimsEl.textContent = "—";
    cropDimsEl.textContent = "—";
    origSizeEl.textContent = "—";
    widthInput.value = "";
    heightInput.value = "";
    crop = { x: 0, y: 0, w: 1, h: 1 };

    resetOutputSummary();
    updateControlVisibility();
    setStatus("");

    if (window.AEStore) {
      window.AEStore.clear("resize");
    }
  }

  function loadImageFile(file, shouldSave = true, restoredState = null) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus("Please choose a valid image file (PNG, JPEG, WebP, GIF, or BMP).", true);
      return;
    }

    const mySession = ++rzSession;
    setStatus("Loading image...");
    resetOutputSummary();

    const tempUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      if (mySession !== rzSession) {
        URL.revokeObjectURL(tempUrl);
        return;
      }

      if (sourceObjectUrl) URL.revokeObjectURL(sourceObjectUrl);

      sourceFile = file;
      sourceImage = img;
      sourceObjectUrl = tempUrl;

      previewImg.src = sourceObjectUrl;
      fileNameEl.textContent = file.name;
      fileNameEl.title = file.name;
      origDimsEl.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
      origSizeEl.textContent = formatBytes(file.size);

      if (restoredState) {
        mode = restoredState.mode === "scale" ? "scale" : "pixels";
        activeRatioKey = restoredState.activeRatioKey || "original";
        if (restoredState.crop) {
          const cx = clamp(Number(restoredState.crop.x) || 0, 0, 0.999);
          const cy = clamp(Number(restoredState.crop.y) || 0, 0, 0.999);
          crop = {
            x: cx,
            y: cy,
            w: clamp(Number(restoredState.crop.w) || 1, 0.001, 1 - cx),
            h: clamp(Number(restoredState.crop.h) || 1, 0.001, 1 - cy),
          };
        } else {
          crop = { x: 0, y: 0, w: 1, h: 1 };
        }
        widthInput.value = restoredState.width || String(img.naturalWidth);
        heightInput.value = restoredState.height || String(img.naturalHeight);
        scaleRange.value = restoredState.scale || "100";
        scaleValueEl.textContent = `${scaleRange.value}%`;
      } else {
        crop = { x: 0, y: 0, w: 1, h: 1 };
        activeRatioKey = "original";
        widthInput.value = String(img.naturalWidth);
        heightInput.value = String(img.naturalHeight);
        scaleRange.value = "100";
        scaleValueEl.textContent = "100%";
      }

      ratioGroup.querySelectorAll(".rz-chip").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.ratio === activeRatioKey);
      });
      updateScaleChipHighlight();

      dropzone.hidden = true;
      workspaceArea.hidden = false;
      clearBtn.hidden = false;

      updateControlVisibility();
      requestAnimationFrame(() => {
        if (mySession !== rzSession) return;
        updateCropBoxUI();
        exportImage();
      });

      if (shouldSave && window.AEStore) {
        window.AEStore.saveFile("resize", file);
        saveResizeState();
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(tempUrl);
      if (mySession !== rzSession) return;
      setStatus("Could not read this image. Your browser may not support its format.", true);
    };

    img.src = tempUrl;
  }

  function downloadImage() {
    if (!outputBlob || !sourceFile) return;
    const baseName = sourceFile.name.replace(/\.[^/.]+$/, "") || "image";
    const filename = `${baseName}-${outputWidth}x${outputHeight}.${outputExt}`;

    const url = URL.createObjectURL(outputBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`Downloaded ${filename}.`);
  }

  // ===== Event Listeners =====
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
  resetCropBtn.addEventListener("click", () => applyAspectPreset("original"));

  ratioGroup.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-ratio]");
    if (btn) applyAspectPreset(btn.dataset.ratio);
  });

  cropBox.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => updateCropBoxUI()).observe(previewImg);
  } else {
    window.addEventListener("resize", updateCropBoxUI);
  }

  // Mode toggle
  modePixelsBtn.addEventListener("click", () => {
    if (mode === "pixels") return;
    mode = "pixels";
    if (sourceImage && !widthInput.value) syncInputsToCropSize();
    updateControlVisibility();
    scheduleExport(0);
  });

  modeScaleBtn.addEventListener("click", () => {
    if (mode === "scale") return;
    mode = "scale";
    updateControlVisibility();
    scheduleExport(0);
  });

  // Width / Height linked inputs
  widthInput.addEventListener("input", () => {
    if (lockRatioInput.checked && sourceImage) {
      const w = Number(widthInput.value);
      const { sw, sh } = getCropPixelRect();
      if (Number.isFinite(w) && w >= 1 && sw > 0) {
        heightInput.value = String(Math.max(1, Math.round((w * sh) / sw)));
      }
    }
    scheduleExport(200);
  });

  heightInput.addEventListener("input", () => {
    if (lockRatioInput.checked && sourceImage) {
      const h = Number(heightInput.value);
      const { sw, sh } = getCropPixelRect();
      if (Number.isFinite(h) && h >= 1 && sh > 0) {
        widthInput.value = String(Math.max(1, Math.round((h * sw) / sh)));
      }
    }
    scheduleExport(200);
  });

  lockRatioInput.addEventListener("change", () => {
    if (lockRatioInput.checked && sourceImage) {
      const w = Number(widthInput.value);
      const { sw, sh } = getCropPixelRect();
      if (Number.isFinite(w) && w >= 1 && sw > 0) {
        heightInput.value = String(Math.max(1, Math.round((w * sh) / sw)));
      }
    }
    updateControlVisibility();
    scheduleExport(0);
  });

  useCropBtn.addEventListener("click", () => {
    syncInputsToCropSize();
    scheduleExport(0);
  });

  fitModeSelect.addEventListener("change", () => {
    updateControlVisibility();
    scheduleExport(0);
  });

  // Scale controls
  scaleRange.addEventListener("input", () => {
    scaleValueEl.textContent = `${scaleRange.value}%`;
    updateScaleChipHighlight();
    scheduleExport(150);
  });

  scalePresets.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-scale]");
    if (!btn) return;
    scaleRange.value = btn.dataset.scale;
    scaleValueEl.textContent = `${btn.dataset.scale}%`;
    updateScaleChipHighlight();
    scheduleExport(0);
  });

  // Format, target size & quality
  formatSelect.addEventListener("change", () => {
    updateControlVisibility();
    scheduleExport(0);
  });

  targetToggle.addEventListener("change", () => {
    if (targetToggle.checked && !targetValueInput.value) {
      targetValueInput.value = "500";
      targetUnitSelect.value = "KB";
    }
    updateControlVisibility();
    scheduleExport(0);
  });

  targetValueInput.addEventListener("input", () => scheduleExport(250));
  targetUnitSelect.addEventListener("change", () => scheduleExport(0));

  qualityInput.addEventListener("input", () => {
    qualityValueEl.textContent = `${qualityInput.value}%`;
    scheduleExport(120);
  });

  bgTransparentInput.addEventListener("change", () => {
    updateControlVisibility();
    scheduleExport(0);
  });

  bgColorInput.addEventListener("input", () => {
    bgHexEl.textContent = bgColorInput.value.toUpperCase();
    scheduleExport(120);
  });

  downloadBtn.addEventListener("click", downloadImage);

let isRestoringRz = false;

  function saveResizeState() {
    if (isRestoringRz || !window.AEStore) return;
    window.AEStore.saveState("resize", {
      mode,
      activeRatioKey,
      crop: { ...crop },
      width: widthInput.value,
      height: heightInput.value,
      lockRatio: lockRatioInput.checked,
      fitMode: fitModeSelect.value,
      scale: scaleRange.value,
      format: formatSelect.value,
      targetEnabled: targetToggle.checked,
      targetValue: targetValueInput.value,
      targetUnit: targetUnitSelect.value,
      quality: qualityInput.value,
      bgTransparent: bgTransparentInput.checked,
      bgColor: bgColorInput.value,
    });
  }

  async function restoreResizeState() {
    if (!window.AEStore) return;
    const startSession = rzSession;
    const [savedState, savedFile] = await Promise.all([
      window.AEStore.loadState("resize"),
      window.AEStore.loadFile("resize"),
    ]);
    if (startSession !== rzSession) return;

    isRestoringRz = true;
    if (savedState) {
      if (savedState.mode === "scale" || savedState.mode === "pixels") mode = savedState.mode;
      if (typeof savedState.lockRatio === "boolean") lockRatioInput.checked = savedState.lockRatio;
      if (savedState.fitMode) fitModeSelect.value = savedState.fitMode;
      if (savedState.format) formatSelect.value = savedState.format;
      if (typeof savedState.targetEnabled === "boolean") targetToggle.checked = savedState.targetEnabled;
      if (savedState.targetValue !== undefined) targetValueInput.value = savedState.targetValue;
      if (savedState.targetUnit) targetUnitSelect.value = savedState.targetUnit;
      if (savedState.quality !== undefined) {
        qualityInput.value = savedState.quality;
        qualityValueEl.textContent = `${savedState.quality}%`;
      }
      if (typeof savedState.bgTransparent === "boolean") bgTransparentInput.checked = savedState.bgTransparent;
      if (savedState.bgColor) {
        bgColorInput.value = savedState.bgColor;
        bgHexEl.textContent = savedState.bgColor.toUpperCase();
      }
      updateControlVisibility();
    }
    isRestoringRz = false;

    if (savedFile && !sourceFile) {
      loadImageFile(savedFile, false, savedState);
    }
  }

  updateControlVisibility();
  restoreResizeState();
})();
