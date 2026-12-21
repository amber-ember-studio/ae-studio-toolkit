
// ===== AE Morph: Browser-Based Image Converter =====
const dropzone = document.getElementById("morph-dropzone");
const fileInput = document.getElementById("morph-file-input");
const clearBtn = document.getElementById("morph-clear-btn");

const previewArea = document.getElementById("morph-preview-area");
const previewImg = document.getElementById("morph-preview-img");
const fileNameEl = document.getElementById("morph-file-name");
const dimensionsEl = document.getElementById("morph-dimensions");
const origSizeEl = document.getElementById("morph-orig-size");
const origTypeEl = document.getElementById("morph-orig-type");

const formatSelect = document.getElementById("morph-format");
const qualityGroup = document.getElementById("morph-quality-group");
const qualityInput = document.getElementById("morph-quality");
const qualityValueEl = document.getElementById("morph-quality-value");
const bgGroup = document.getElementById("morph-bg-group");
const bgColorInput = document.getElementById("morph-bg-color");
const bgHexEl = document.getElementById("morph-bg-hex");
const maxWidthInput = document.getElementById("morph-max-width");

const newSizeEl = document.getElementById("morph-new-size");
const sizeDiffEl = document.getElementById("morph-size-diff");
const newDimsEl = document.getElementById("morph-new-dims");
const downloadBtn = document.getElementById("morph-download-btn");
const statusEl = document.getElementById("morph-status");

const MIME_TO_EXT = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};

let sourceFile = null;
let sourceImage = null;
let sourceObjectUrl = null;
let convertedBlob = null;
let outputExt = "webp";
let latestConversionId = 0;
let widthDebounceTimer = null;

// ===== Helpers =====
function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function formatTypeLabel(mimeType) {
  if (!mimeType) return "Unknown";
  const sub = mimeType.split("/")[1] || mimeType;
  return sub.toUpperCase().replace("JPEG", "JPG");
}

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.classList.toggle("is-error", isError);
}

function updateControlVisibility() {
  const format = formatSelect.value;
  qualityGroup.hidden = format === "image/png";
  bgGroup.hidden = format !== "image/jpeg";
}

function resetOutputSummary() {
  convertedBlob = null;
  downloadBtn.disabled = true;
  newSizeEl.textContent = "—";
  sizeDiffEl.textContent = "—";
  newDimsEl.textContent = "—";
}

let morphSession = 0;

function clearWorkspace() {
  morphSession += 1;
  latestConversionId += 1;
  clearTimeout(widthDebounceTimer);

  if (sourceObjectUrl) {
    URL.revokeObjectURL(sourceObjectUrl);
    sourceObjectUrl = null;
  }

  sourceFile = null;
  sourceImage = null;
  fileInput.value = "";
  previewImg.removeAttribute("src");

  dropzone.hidden = false;
  previewArea.hidden = true;
  clearBtn.hidden = true;

  fileNameEl.textContent = "—";
  dimensionsEl.textContent = "—";
  origSizeEl.textContent = "—";
  origTypeEl.textContent = "—";

  resetOutputSummary();
  setStatus("");

  if (window.AEStore) {
    window.AEStore.clear("morph");
  }
}

// ===== Image Loading =====
function loadImageFile(file, shouldSave = true) {
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    setStatus("Please choose a valid image file (PNG, JPEG, WebP, GIF, or BMP).", true);
    return;
  }

  const mySession = ++morphSession;
  setStatus("Loading image...");
  resetOutputSummary();

  const tempUrl = URL.createObjectURL(file);
  const img = new Image();

  img.onload = () => {
    if (mySession !== morphSession) {
      URL.revokeObjectURL(tempUrl);
      return;
    }

    if (sourceObjectUrl) {
      URL.revokeObjectURL(sourceObjectUrl);
    }

    sourceFile = file;
    sourceImage = img;
    sourceObjectUrl = tempUrl;

    previewImg.src = sourceObjectUrl;
    fileNameEl.textContent = file.name;
    fileNameEl.title = file.name;
    dimensionsEl.textContent = `${img.naturalWidth} × ${img.naturalHeight} px`;
    origSizeEl.textContent = formatBytes(file.size);
    origTypeEl.textContent = formatTypeLabel(file.type);

    dropzone.hidden = true;
    previewArea.hidden = false;
    clearBtn.hidden = false;

    convertImage();

    if (shouldSave && window.AEStore) {
      window.AEStore.saveFile("morph", file);
      saveMorphState();
    }
  };

  img.onerror = () => {
    URL.revokeObjectURL(tempUrl);
    if (mySession !== morphSession) return;
    setStatus("Could not read this image. Your browser may not support its format.", true);
  };

  img.src = tempUrl;
}

// ===== Image Conversion (using HTML Canvas) =====
function convertImage() {
  if (!sourceImage || !sourceFile) return;

  const currentId = ++latestConversionId;
  const requestedFormat = formatSelect.value;
  const quality = Number(qualityInput.value) / 100;
  const maxWidthValue = Number(maxWidthInput.value);

  let targetWidth = sourceImage.naturalWidth;
  let targetHeight = sourceImage.naturalHeight;

  if (maxWidthInput.value.trim() !== "" && Number.isFinite(maxWidthValue) && maxWidthValue >= 1) {
    const roundedMax = Math.floor(maxWidthValue);
    if (roundedMax < sourceImage.naturalWidth) {
      targetWidth = roundedMax;
      targetHeight = Math.max(1, Math.round((sourceImage.naturalHeight / sourceImage.naturalWidth) * targetWidth));
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    setStatus("Canvas is not available in this browser.", true);
    return;
  }

  // JPEG does not support transparency, so fill the background color first
  if (requestedFormat === "image/jpeg") {
    ctx.fillStyle = bgColorInput.value || "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.drawImage(sourceImage, 0, 0, targetWidth, targetHeight);

  setStatus("Converting...");
  downloadBtn.disabled = true;

  const exportQuality = requestedFormat === "image/png" ? undefined : quality;

  canvas.toBlob(
    (blob) => {
      // Ignore outdated results if the user changed settings again while converting
      if (currentId !== latestConversionId) return;

      if (!blob) {
        resetOutputSummary();
        setStatus("Conversion failed. Try another format or a smaller image.", true);
        return;
      }

      convertedBlob = blob;
      const actualFormat = blob.type || requestedFormat;
      outputExt = MIME_TO_EXT[actualFormat] || "png";

      newSizeEl.textContent = formatBytes(blob.size);
      newDimsEl.textContent = `${targetWidth} × ${targetHeight} px`;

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

      downloadBtn.disabled = false;

      if (actualFormat !== requestedFormat) {
        setStatus(
          `Your browser does not support ${formatTypeLabel(requestedFormat)} export, so it exported ${formatTypeLabel(actualFormat)} instead.`
        );
      } else {
        setStatus(`Ready to download as ${formatTypeLabel(actualFormat)}.`);
      }
    },
    requestedFormat,
    exportQuality
  );
}

// ===== Download Handler =====
function downloadConvertedImage() {
  if (!convertedBlob || !sourceFile) return;

  const baseName = sourceFile.name.replace(/\.[^/.]+$/, "") || "image";
  const downloadName = `${baseName}.${outputExt}`;

  const url = URL.createObjectURL(convertedBlob);
  const link = document.createElement("a");
  link.href = url;
  link.download = downloadName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  // Release temporary memory shortly after the download starts
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setStatus(`Downloaded ${downloadName}.`);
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

formatSelect.addEventListener("change", () => {
  updateControlVisibility();
  convertImage();
});

qualityInput.addEventListener("input", () => {
  qualityValueEl.textContent = `${qualityInput.value}%`;
  convertImage();
});

bgColorInput.addEventListener("input", () => {
  bgHexEl.textContent = bgColorInput.value.toUpperCase();
  convertImage();
});

maxWidthInput.addEventListener("input", () => {
  clearTimeout(widthDebounceTimer);
  widthDebounceTimer = setTimeout(() => {
    convertImage();
  }, 200);
});

downloadBtn.addEventListener("click", downloadConvertedImage);

// ===== Persist Progress Across Tool Switches =====
function saveMorphState() {
  if (!window.AEStore) return;
  window.AEStore.saveState("morph", {
    format: formatSelect.value,
    quality: qualityInput.value,
    bgColor: bgColorInput.value,
    maxWidth: maxWidthInput.value,
  });
}

formatSelect.addEventListener("change", saveMorphState);
qualityInput.addEventListener("input", saveMorphState);
bgColorInput.addEventListener("input", saveMorphState);
maxWidthInput.addEventListener("input", saveMorphState);

async function restoreMorphState() {
  if (!window.AEStore) return;
  const startSession = morphSession;
  const [savedState, savedFile] = await Promise.all([
    window.AEStore.loadState("morph"),
    window.AEStore.loadFile("morph"),
  ]);
  if (startSession !== morphSession) return;

  if (savedState) {
    if (savedState.format) formatSelect.value = savedState.format;
    if (savedState.quality !== undefined) {
      qualityInput.value = savedState.quality;
      qualityValueEl.textContent = `${savedState.quality}%`;
    }
    if (savedState.bgColor) {
      bgColorInput.value = savedState.bgColor;
      bgHexEl.textContent = savedState.bgColor.toUpperCase();
    }
    if (savedState.maxWidth !== undefined) maxWidthInput.value = savedState.maxWidth;
    updateControlVisibility();
  }

  if (savedFile && !sourceFile) {
    loadImageFile(savedFile, false);
  }
}

// Set initial panel visibility & restore last session
updateControlVisibility();
restoreMorphState();