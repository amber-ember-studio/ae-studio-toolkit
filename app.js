// ===== Tool Catalog (single place to add tools & SVG icons later) =====
// When you make your SVG icons, place them in e.g. assets/icons/ and set icon below.
const TOOLS = [
  {
    id: "morph",
    name: "AE Morph",
    badge: "Mo",
    desc: "Convert images between PNG, JPG, and WebP locally.",
    path: "tools/morph/morph.html",
    icon: "", // Later set to: "assets/icons/morph.svg"
  },
  {
    id: "tagsweep",
    name: "AE TagSweep",
    badge: "Ts",
    desc: "Inspect and remove unwanted metadata and AI-edit tags.",
    path: "tools/tagsweep/tagsweep.html",
    icon: "", // Later set to: "assets/icons/tagsweep.svg"
  },
  {
    id: "resize",
    name: "AE Resize",
    badge: "Rz",
    desc: "Crop aspect ratios, resize to exact pixels or %, and hit target file sizes.",
    path: "tools/resize/resize.html",
    icon: "", // Later set to: "assets/icons/resize.svg"
  },
  {
    id: "pixl",
    name: "AE Pixl",
    badge: "Px",
    desc: "Pixelate images with custom cell sizes, vector pixel shapes, and SVG export.",
    path: "tools/pixl/pixl.html",
    icon: "", // Later set to: "assets/icons/pixl.svg"
  },
  {
    id: "flux",
    name: "AE Flux",
    badge: "Fx",
    desc: "Create classic CSS/SVG gradients and draggable Oklab gradient meshes.",
    path: "tools/flux/flux.html",
    icon: "", // Later set to: "assets/icons/flux.svg"
  },
  {
    id: "wfx",
    name: "AE WFX",
    badge: "Wf",
    desc: "Place editable effect windows over images with blur, frost, invert, B&W, grayscale, and colour shift.",
    path: "tools/wfx/wfx.html",
    icon: "", // Later set to: "assets/icons/wfx.svg"
  },
  {
    id: "colourlab",
    name: "AE Colour Lab",
    badge: "Cl",
    desc: "Extract dominant colour palettes from any image with HEX, RGB, HSL copy and PNG/JPEG/SVG export.",
    path: "tools/colourlab/colourlab.html",
    icon: "", // Later set to: "assets/icons/colourlab.svg"
  },
  {
    id: "colourforge",
    name: "AE Colour Forge",
    badge: "Cf",
    desc: "Build custom palettes with an interactive colour wheel and harmonies.",
    path: "tools/colourforge/colourforge.html",
    icon: "", // Later set to: "assets/icons/colourforge.svg"
  },
  {
    id: "luma",
    name: "AE Luma",
    badge: "Lu",
    desc: "Check WCAG 2.2 colour contrast from images, live text previews, and multi-colour palettes.",
    path: "tools/luma/luma.html",
    icon: "", // Later set to: "assets/icons/luma.svg"
  },
];

// ===== Storage Keys & Defaults =====
const THEME_KEY = "ae-studio-theme";
const VALID_THEMES = ["dark", "light", "orange"];
const RECENT_KEY = "ae-studio-recent";
const RECENT_LIMIT_KEY = "ae-studio-recent-limit";
const DEFAULT_RECENT_LIMIT = 10;
const MIN_RECENT_LIMIT = 0;
const MAX_RECENT_LIMIT = 25;

// Resolve root path whether on index.html or inside tools/<tool>/
const ROOT_PREFIX =
  document.body?.dataset.root ||
  (window.location.pathname.includes("/tools/") ? "../../" : "./");

const currentToolId = detectCurrentToolId();

// ===== Storage Helpers =====
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Fallback if localStorage is blocked
  }
}

// ===== Current Tool Detection =====
function detectCurrentToolId() {
  if (document.body?.dataset.toolId) {
    return document.body.dataset.toolId;
  }
  const normalizedPath = window.location.pathname.replace(/\\/g, "/");
  const match = TOOLS.find((tool) => normalizedPath.endsWith(`/${tool.path}`));
  return match ? match.id : null;
}

// ===== Theme Management =====
const themeSelect = document.getElementById("theme-select");

function getSavedTheme() {
  const saved = readStorage(THEME_KEY);
  return VALID_THEMES.includes(saved) ? saved : "dark";
}

function applyTheme(theme) {
  const safeTheme = VALID_THEMES.includes(theme) ? theme : "dark";
  document.documentElement.setAttribute("data-theme", safeTheme);

  if (themeSelect) {
    themeSelect.value = safeTheme;
  }
  const modalThemeSelect = document.getElementById("settings-theme-select");
  if (modalThemeSelect) {
    modalThemeSelect.value = safeTheme;
  }

  writeStorage(THEME_KEY, safeTheme);
}

applyTheme(getSavedTheme());

if (themeSelect) {
  themeSelect.addEventListener("change", (event) => {
    applyTheme(event.target.value);
  });
}

// ===== Recently Used State =====
function clampRecentLimit(value) {
  if (value === null || value === undefined || String(value).trim() === "") {
    return DEFAULT_RECENT_LIMIT;
  }
  const parsed = parseInt(value, 10);
  if (Number.isNaN(parsed)) {
    return DEFAULT_RECENT_LIMIT;
  }
  return Math.min(MAX_RECENT_LIMIT, Math.max(MIN_RECENT_LIMIT, parsed));
}

function getRecentLimit() {
  return clampRecentLimit(readStorage(RECENT_LIMIT_KEY));
}

function saveRecentLimit(limit) {
  const safeLimit = clampRecentLimit(limit);
  writeStorage(RECENT_LIMIT_KEY, String(safeLimit));
  return safeLimit;
}

function getRecentToolIds() {
  const raw = readStorage(RECENT_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validIds = new Set(TOOLS.map((tool) => tool.id));
    const unique = [];
    for (const id of parsed) {
      if (validIds.has(id) && !unique.includes(id)) {
        unique.push(id);
      }
    }
    return unique.slice(0, MAX_RECENT_LIMIT);
  } catch {
    return [];
  }
}

function recordRecentTool(toolId) {
  if (!TOOLS.some((tool) => tool.id === toolId)) return;
  // Store up to 25 regardless of current display limit so raising the limit restores history
  const updated = [toolId, ...getRecentToolIds().filter((id) => id !== toolId)].slice(
    0,
    MAX_RECENT_LIMIT
  );
  writeStorage(RECENT_KEY, JSON.stringify(updated));
}

function clearRecentTools() {
  writeStorage(RECENT_KEY, JSON.stringify([]));
}

// Record automatically when a tool page opens directly
if (currentToolId) {
  recordRecentTool(currentToolId);
}

// ===== Icon Helper (SVG-ready with badge fallback) =====
function createToolIconElement(tool, baseClass) {
  const wrap = document.createElement("span");
  wrap.className = baseClass;

  if (tool.icon) {
    const img = document.createElement("img");
    img.src = `${ROOT_PREFIX}${tool.icon}`;
    img.alt = "";
    img.className = `${baseClass}-img`;
    img.addEventListener("error", () => {
      wrap.textContent = tool.badge;
    });
    wrap.appendChild(img);
  } else {
    wrap.textContent = tool.badge;
  }

  return wrap;
}

// ===== Sidebar Tool List Sync (works on all pages) =====
function renderSidebarTools() {
  const sidebarNav = document.querySelector(".sidebar-nav");
  if (!sidebarNav) return;

  let listContainer = document.getElementById("sidebar-tools-list");

  // Gracefully upgrade existing tool pages (morph.html / tagsweep.html) without manual edits
  if (!listContainer) {
    const groups = Array.from(sidebarNav.querySelectorAll(".nav-group"));
    const legacyGroup = groups.find(
      (group) =>
        group.querySelector('a[href*="morph.html"]') ||
        group.querySelector('a[href*="tagsweep.html"]')
    );
    if (!legacyGroup) return;

    legacyGroup.id = "sidebar-tools-group";
    legacyGroup.innerHTML =
      '<div class="nav-group-label">All Tools</div><div id="sidebar-tools-list"></div>';
    listContainer = legacyGroup.querySelector("#sidebar-tools-list");
  }

  listContainer.innerHTML = "";

  for (const tool of TOOLS) {
    const link = document.createElement("a");
    link.href = `${ROOT_PREFIX}${tool.path}`;
    link.className = `nav-item${tool.id === currentToolId ? " active" : ""}`;
    link.appendChild(createToolIconElement(tool, "sidebar-tool-icon"));

    const label = document.createElement("span");
    label.textContent = tool.name;
    link.appendChild(label);

    link.addEventListener("click", () => {
      recordRecentTool(tool.id);
    });

    listContainer.appendChild(link);
  }
}

// ===== Overview Launcher Squares (Recently Used + All Tools) =====
function clearSquareSelection() {
  document.querySelectorAll(".tool-square.selected").forEach((el) => {
    el.classList.remove("selected");
    el.setAttribute("aria-pressed", "false");
  });
}

function openTool(tool) {
  recordRecentTool(tool.id);
  window.location.href = `${ROOT_PREFIX}${tool.path}`;
}

function createToolSquare(tool) {
  const square = document.createElement("button");
  square.type = "button";
  square.className = "tool-square";
  square.dataset.toolId = tool.id;
  square.setAttribute("aria-pressed", "false");
  square.title = `${tool.name} — ${tool.desc} (double-click to open)`;

  square.appendChild(createToolIconElement(tool, "tool-square-icon"));

  const name = document.createElement("span");
  name.className = "tool-square-name";
  name.textContent = tool.name;
  square.appendChild(name);

  square.addEventListener("click", () => {
    clearSquareSelection();
    square.classList.add("selected");
    square.setAttribute("aria-pressed", "true");
  });

  square.addEventListener("dblclick", () => {
    openTool(tool);
  });

  square.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      openTool(tool);
    }
  });

  return square;
}

function renderLauncherSections() {
  const allGrid = document.getElementById("all-tools-grid");
  const recentSection = document.getElementById("recent-section");
  const recentGrid = document.getElementById("recent-grid");
  const recentMeta = document.getElementById("recent-meta");
  const recentEmpty = document.getElementById("recent-empty");

  if (!allGrid || !recentSection || !recentGrid || !recentMeta || !recentEmpty) {
    return;
  }

  // Render All Tools squares
  allGrid.innerHTML = "";
  for (const tool of TOOLS) {
    allGrid.appendChild(createToolSquare(tool));
  }

  // Render Recently Used squares (hidden when limit is 0)
  const limit = getRecentLimit();
  if (limit === 0) {
    recentSection.hidden = true;
    return;
  }

  recentSection.hidden = false;
  const recentIds = getRecentToolIds().slice(0, limit);
  const recentTools = recentIds
    .map((id) => TOOLS.find((tool) => tool.id === id))
    .filter(Boolean);

  recentMeta.textContent = `${recentTools.length} shown · limit ${limit}`;
  recentGrid.innerHTML = "";

  if (recentTools.length === 0) {
    recentGrid.hidden = true;
    recentEmpty.hidden = false;
  } else {
    recentGrid.hidden = false;
    recentEmpty.hidden = true;
    for (const tool of recentTools) {
      recentGrid.appendChild(createToolSquare(tool));
    }
  }
}

document.addEventListener("click", (event) => {
  if (!event.target.closest(".tool-square")) {
    clearSquareSelection();
  }
});

// Refresh Recently Used if user returns via the browser Back button
window.addEventListener("pageshow", () => {
  renderLauncherSections();
});

// ===== Settings Button & Modal (shared across all pages) =====
function setupSettingsModal() {
  const topbarRight = document.querySelector(".topbar-right");
  if (!topbarRight) return;

  let settingsBtn = document.getElementById("settings-btn");
  if (!settingsBtn) {
    settingsBtn = document.createElement("button");
    settingsBtn.id = "settings-btn";
    settingsBtn.type = "button";
    settingsBtn.className = "icon-btn";
    settingsBtn.setAttribute("aria-label", "Open settings");
    settingsBtn.title = "Settings";
    settingsBtn.innerHTML = `
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
      </svg>
    `;
    topbarRight.appendChild(settingsBtn);
  }

  const backdrop = document.createElement("div");
  backdrop.id = "settings-modal";
  backdrop.className = "modal-backdrop";
  backdrop.hidden = true;
  backdrop.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title">
      <div class="panel-header">
        <h2 class="panel-title" id="settings-modal-title">Settings</h2>
        <button id="settings-close-btn" class="icon-btn" type="button" aria-label="Close settings" title="Close">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="modal-body">
        <div class="field-group">
          <label for="settings-theme-select" class="field-label">Theme</label>
          <select id="settings-theme-select" class="select-control full-width">
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="orange">AE Orange</option>
          </select>
        </div>

        <div class="inspector-divider"></div>

        <div class="field-group">
          <div class="field-label-row">
            <label for="settings-recent-limit" class="field-label">Recently Used count</label>
            <span class="field-readout">0–25</span>
          </div>
          <input
            id="settings-recent-limit"
            class="text-input"
            type="number"
            min="0"
            max="25"
            step="1"
            inputmode="numeric"
          />
          <p class="field-hint">Default is 10. Set to 0 to hide the Recently Used section.</p>
        </div>

        <div class="settings-row">
          <span class="field-hint" id="settings-recent-status"></span>
          <button id="settings-clear-recent" class="btn btn-compact" type="button">
            Clear Recent
          </button>
        </div>
      </div>

      <div class="modal-footer">
        <button id="settings-done-btn" class="btn btn-primary" type="button">Done</button>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const closeBtn = backdrop.querySelector("#settings-close-btn");
  const doneBtn = backdrop.querySelector("#settings-done-btn");
  const modalThemeSelect = backdrop.querySelector("#settings-theme-select");
  const limitInput = backdrop.querySelector("#settings-recent-limit");
  const clearRecentBtn = backdrop.querySelector("#settings-clear-recent");
  const recentStatus = backdrop.querySelector("#settings-recent-status");

  function syncSettingsUI() {
    modalThemeSelect.value = getSavedTheme();
    limitInput.value = String(getRecentLimit());
    const count = getRecentToolIds().length;
    clearRecentBtn.disabled = count === 0;
    recentStatus.textContent = count === 0 ? "History is empty." : `${count} saved in history`;
  }

  function openModal() {
    syncSettingsUI();
    backdrop.hidden = false;
    limitInput.focus();
  }

  function closeModal() {
    if (backdrop.hidden) return;
    backdrop.hidden = true;
    settingsBtn.focus();
  }

  settingsBtn.addEventListener("click", openModal);
  closeBtn.addEventListener("click", closeModal);
  doneBtn.addEventListener("click", closeModal);

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) {
      closeModal();
    }
  });

  modalThemeSelect.addEventListener("change", (event) => {
    applyTheme(event.target.value);
  });

  limitInput.addEventListener("input", () => {
    const raw = limitInput.value.trim();
    if (raw === "") return;
    const num = parseInt(raw, 10);
    if (!Number.isNaN(num) && num >= MIN_RECENT_LIMIT && num <= MAX_RECENT_LIMIT) {
      saveRecentLimit(num);
      renderLauncherSections();
    }
  });

  const commitLimit = () => {
    const safeLimit = saveRecentLimit(limitInput.value);
    limitInput.value = String(safeLimit);
    renderLauncherSections();
  };

  limitInput.addEventListener("change", commitLimit);
  limitInput.addEventListener("blur", commitLimit);

  clearRecentBtn.addEventListener("click", () => {
    clearRecentTools();
    syncSettingsUI();
    renderLauncherSections();
  });

  // Expose Escape closing so the global key handler can prioritize the modal
  window.__closeAeSettings = () => {
    if (!backdrop.hidden) {
      closeModal();
      return true;
    }
    return false;
  };
}

// ===== Mobile Sidebar Toggle =====
const sidebarToggle = document.getElementById("sidebar-toggle");
const sidebar = document.getElementById("sidebar");

if (sidebarToggle && sidebar) {
  sidebarToggle.addEventListener("click", (event) => {
    event.stopPropagation();
    sidebar.classList.toggle("open");
  });

  document.addEventListener("click", (event) => {
    if (
      sidebar.classList.contains("open") &&
      !sidebar.contains(event.target) &&
      !sidebarToggle.contains(event.target)
    ) {
      sidebar.classList.remove("open");
    }
  });
}

// ===== Per-Tool Help Content =====
// Add a matching key here whenever you add a new tool to TOOLS.
const HELP_CONTENT = {
  studio: {
    label: "Studio",
    title: "AE-studio toolkit",
    about:
      "A private, browser-based image utility suite. Every file is processed locally on your device—nothing is uploaded to a server. Your last image and settings in each tool are saved locally with IndexedDB so switching tools or refreshing does not wipe your progress.",
    capabilities: [
      "Launch tools from square tiles on Studio or directly from the left sidebar.",
      "Track Recently Used tools automatically (set display limit from 0 to 25 in Settings; default is 10).",
      "Switch between Dark, Light, and AE Orange themes from the Settings gear icon in the top bar.",
      "Keep work per tool locally until you click Clear inside a tool.",
    ],
    steps: [
      "Single-click a tool square to select it.",
      "Double-click the square (or press Enter while focused) to open the tool.",
      "Click the Settings gear icon in the top-right corner to change theme or Recently Used count (0 hides the section).",
      "Use the left sidebar at any time to jump between Studio and your tools.",
    ],
    shortcuts: [
      { keys: ["Enter"], desc: "Open the focused tool square" },
      { keys: ["Tab"], desc: "Move forward through tiles and controls" },
      { keys: ["Shift", "Tab"], desc: "Move backward through tiles and controls" },
      { keys: ["?"], desc: "Open Help for the current page" },
      { keys: ["Esc"], desc: "Close open modal or mobile sidebar" },
    ],
  },
  morph: {
    label: "AE Morph",
    title: "AE Morph — Format Converter",
    about:
      "A fast local image converter built on the browser Canvas API. It redraws your image at the format, quality, and max width you pick and lets you compare file sizes before downloading.",
    capabilities: [
      "Accepts PNG, JPEG, WebP, GIF, and BMP files locally.",
      "Exports to WebP, PNG, or JPEG with live output dimensions and size-change %.",
      "Adjusts lossy Quality for WebP and JPEG (hidden on lossless PNG).",
      "Lets you pick a background fill color for JPEG (since JPEG has no transparency).",
      "Scales down proportionally when you set a Max Width.",
    ],
    steps: [
      "Drop an image into the box or click it to browse your device.",
      "Pick an Output Format (WebP, PNG, or JPEG).",
      "Adjust Quality, Background color (JPEG), or an optional Max Width.",
      "Check the Output Size readout, then click Download Converted Image.",
    ],
    shortcuts: [
      { keys: ["Enter"], desc: "Browse for an image (when dropzone is focused)" },
      { keys: ["Space"], desc: "Browse for an image (when dropzone is focused)" },
      { keys: ["?"], desc: "Open Help (outside text inputs)" },
      { keys: ["Esc"], desc: "Close Help, Settings, or mobile sidebar" },
    ],
  },
  tagsweep: {
    label: "AE TagSweep",
    title: "AE TagSweep — Metadata Inspector & Cleaner",
    about:
      "A byte-safe local metadata inspector and surgical cleaner for JPEG and PNG files. Unlike converters, it never redraws or re-encodes image pixels.",
    capabilities: [
      "Scans EXIF, ICC color profiles, Photoshop/IPTC blocks, XMP, and C2PA/JUMBF containers.",
      "Targets AI-edit markers: DigitalSourceType, C2PA manifest, and dcterms:provenance.",
      "Preserves camera EXIF, color profiles, copyright, captions, XMP timestamps, and editor history.",
      "Skips fully AI-generated files (or files with no camera EXIF) by default unless you uncheck the safeguard.",
      "Exports a .json removal report with SHA-256 hashes (adds no TagSweep signature to the image).",
      "Limitations: cannot remove invisible pixel watermarks, and cannot safely rewrite multi-part ExtendedXMP or unsupported compressed XMP.",
    ],
    steps: [
      "Drop or browse a JPEG or PNG file.",
      "Review the detected metadata table and its Keep / Remove / Skip badges.",
      "Toggle the checkboxes under Cleaning Options to choose which AI-edit tags to remove.",
      "Click Download Cleaned Copy or Download Removal Report (.json).",
    ],
    shortcuts: [
      { keys: ["Enter"], desc: "Browse for a JPEG/PNG (when dropzone is focused)" },
      { keys: ["Space"], desc: "Browse for a JPEG/PNG (when dropzone is focused)" },
      { keys: ["?"], desc: "Open Help" },
      { keys: ["Esc"], desc: "Close Help, Settings, or mobile sidebar" },
    ],
  },
  resize: {
    label: "AE Resize",
    title: "AE Resize — Crop, Resize & Target Size",
    about:
      "A local image cropper, exact-pixel resizer, and target-file-size compressor. Useful for hitting strict upload dimensions or KB/MB caps without leaving your browser.",
    capabilities: [
      "Interactive crop frame with Original, Free, 1:1, 4:3, 16:9, 9:16, 3:2, and 2:3 presets.",
      "Exact Pixels (W × H) mode with aspect-ratio lock—unlock to pick Cover, Contain (with transparent or colored padding), or Stretch.",
      "Scale (%) mode from 10% to 400% with quick preset chips.",
      "Optional Compress to target file size (KB/MB): auto-adjusts WebP or JPEG quality while keeping your exact pixel dimensions.",
    ],
    steps: [
      "Drop or browse an image.",
      "Choose an aspect preset, drag inside the crop frame to reposition, or drag corner handles to crop.",
      "Pick Pixels (W × H) or Scale (%) in the right panel.",
      "Optionally turn on Compress to target file size (select WebP or JPEG; PNG is lossless).",
      "Click Download Resized Image.",
    ],
    shortcuts: [
      { keys: ["Enter"], desc: "Browse for an image (when dropzone is focused)" },
      { keys: ["Space"], desc: "Browse for an image (when dropzone is focused)" },
      { keys: ["?"], desc: "Open Help (outside text inputs)" },
      { keys: ["Esc"], desc: "Close Help, Settings, or mobile sidebar" },
    ],
  },
  pixl: {
    label: "AE Pixl",
    title: "AE Pixl — Custom-Shape Pixelator",
    about:
      "A local pixelation tool that lets you turn any image into square or rectangular cells, replace every pixel with a custom vector shape you draw, and export crisp SVG or raster files.",
    capabilities: [
      "Independent pixel Width and Height (uncheck Keep square for rectangular cells) plus adjustable Cell Gap.",
      "Built-in Edit Pixel Shape vector window with Pen, Pencil, and Nodes tools, Snap to grid, starter presets, Undo/Redo, and a live Tiled Preview.",
      "Render each cell as Fill, Stroke (outline), or Fill + Stroke over a transparent or solid background.",
      "Export as editable vector SVG (capped at 20,000 shapes) or PNG, WebP, and JPEG at 1×, 2×, or 4× scale.",
    ],
    steps: [
      "Drop or browse an image.",
      "Set pixel Width and Height (uncheck Keep square to make rectangles) and optional Cell Gap.",
      "Click Edit Shape to draw a custom shape with Pen or Pencil (or pick a preset), then click Apply Shape.",
      "Choose SVG or a raster format, adjust style/background, and click Download.",
    ],
    shortcuts: [
      { keys: ["Enter"], desc: "Browse for an image (dropzone) or close active Pen path (shape editor)" },
      { keys: ["P"], desc: "Pen tool (inside Edit Pixel Shape)" },
      { keys: ["N"], suffix: " / B", desc: "Pencil tool (inside Edit Pixel Shape)" },
      { keys: ["A"], desc: "Nodes / Direct Select tool (inside Edit Pixel Shape)" },
      { keys: ["Alt"], suffix: "+ drag handle", desc: "Break Bezier handle symmetry (shape editor)" },
      { keys: ["Ctrl", "Z"], desc: "Undo (inside Edit Pixel Shape; Cmd + Z on Mac)" },
      { keys: ["Ctrl", "Shift", "Z"], desc: "Redo (or Ctrl + Y; Cmd + Shift + Z on Mac)" },
      { keys: ["Del"], desc: "Delete selected node (or Backspace)" },
      { keys: ["Esc"], desc: "Finish open Pen path / close editor or modal" },
      { keys: ["?"], desc: "Open Help (outside shape editor and inputs)" },
    ],
  },
  flux: {
    label: "AE Flux",
    title: "AE Flux — Gradients & Gradient Mesh",
    about:
      "A local gradient generator with two modes: Classic (linear, radial, conic) and Mesh (draggable grid of color nodes blended in Oklab so transitions stay clean instead of turning muddy gray).",
    capabilities: [
      "Classic mode: Linear, Radial, and Conic gradients with up to 10 color stops, presets, and one-click Copy CSS.",
      "Mesh mode: 2×2 to 5×5 draggable control grids with adjustable Blend Softness and curved guide lines.",
      "Optional subtle Grain / Noise (0–30%) to cut down color banding on exported raster images.",
      "Exports Linear and Radial as PNG, JPG, or vector SVG; exports Conic and Mesh as PNG or JPG only (SVG does not natively support mesh or conic gradients in browsers).",
    ],
    steps: [
      "Pick Classic or Mesh at the top of Flux Controls.",
      "In Classic mode, drag on the canvas to aim the angle or move the center dot, edit color stops, or click Copy CSS.",
      "In Mesh mode, click any node to edit its color or drag nodes directly on the canvas to shape the color flow.",
      "Choose output dimensions (e.g. 1080p, 4K, 1:1) and click Download.",
    ],
    shortcuts: [
      { keys: ["?"], desc: "Open Help (outside text inputs)" },
      { keys: ["Esc"], desc: "Close Help, Settings, or mobile sidebar" },
    ],
  },
  wfx: {
    label: "AE WFX",
    title: "AE WFX — Window Effects",
    about:
      "A local, non-destructive image editor that lets you place editable effect windows over an image. Effects apply only inside each window shape and export at your image's full original resolution.",
    capabilities: [
      "Drag effects from the right-side library directly onto the image.",
      "6 built-in effects: Blur, Frosted Glass, Invert Colours, Black & White, Grayscale, and Colour Shift.",
      "Move, resize, duplicate, delete, show/hide, and reorder overlapping windows.",
      "Independent corner radius and feathering (soft edges) per window.",
      "Exports at full original resolution as PNG, JPG, or WebP.",
    ],
    steps: [
      "Drop or click to upload an image.",
      "Drag an effect card from the right panel onto the image (or click it to add one centered).",
      "Drag windows to move them, drag the corner handles to resize, and tweak settings in the right panel.",
      "Choose PNG, JPG, or WebP and click Export Image.",
    ],
    shortcuts: [
      { keys: ["V"], desc: "Selection tool" },
      { keys: ["Ctrl", "Z"], desc: "Undo (Cmd + Z on Mac)" },
      { keys: ["Ctrl", "Shift", "Z"], desc: "Redo" },
      { keys: ["Ctrl", "C"], desc: "Copy selected window" },
      { keys: ["Ctrl", "V"], desc: "Paste copied window" },
      { keys: ["Del"], desc: "Delete selected window" },
      { keys: ["?"], desc: "Open Help" },
    ],
  },
  colourlab: {
    label: "AE Colour Lab",
    title: "AE Colour Lab — Colour Palette Extractor",
    about:
      "A fast, local-only colour extractor that identifies the most dominant colours in any uploaded image and displays them as a clean, exportable palette. Runs entirely in your browser with no uploads.",
    capabilities: [
      "Accepts PNG, JPG, JPEG, WebP, and SVG images via drag-and-drop or file browser.",
      "Extracts between 2 and 20 dominant colours with automatic near-duplicate merging.",
      "Updates the palette live as you drag the colour count slider.",
      "Displays HEX, RGB, and HSL values under each colour circle with one-click copy buttons.",
      "Exports clean, high-resolution palette sheets as PNG, JPEG, or vector SVG.",
    ],
    steps: [
      "Drop an image into the preview box or click to browse your device.",
      "Adjust the Number of Colours slider (2–20) to update the palette automatically.",
      "Click any Copy button next to HEX, RGB, or HSL to copy that value.",
      "Choose PNG, JPEG, or SVG and click Export Palette.",
    ],
    shortcuts: [
      { keys: ["Enter"], desc: "Browse for an image (when dropzone is focused)" },
      { keys: ["Space"], desc: "Browse for an image (when dropzone is focused)" },
      { keys: ["?"], desc: "Open Help" },
      { keys: ["Esc"], desc: "Close Help, Settings, or mobile sidebar" },
    ],
  },
  colourforge: {
    title: "AE Colour Forge",
    text: "Click or drag points on the wheel to shape a palette, pick a harmony preset or Free Colour mode, toggle Linked to move colours together or save your own arrangement, adjust Saturation and Lightness/Brightness sliders, enter HEX or RGB values directly, or export as PNG, JPEG, SVG, or Adobe ASE swatches.",
  },
  luma: {
    title: "AE Luma",
    text: "Use Image Checker to drop a PNG, JPG, JPEG, or WEBP image, drag Point 1 and Point 2 onto any pixels, assign roles such as Heading, Normal text, UI element, or Background, or enter HEX/RGB values manually. Use Palette Checker to compare every unique pair in a multi-colour palette against WCAG 2.2 AA and AAA rules.",
  },
};

function getHelpEntry(pageId) {
  if (HELP_CONTENT[pageId]) return HELP_CONTENT[pageId];
  const tool = TOOLS.find((t) => t.id === pageId);
  if (tool) {
    return {
      label: tool.name,
      title: tool.name,
      about: tool.desc || "Local browser-based utility inside AE-studio toolkit.",
      capabilities: ["Runs locally in your browser with no uploads."],
      steps: ["Open the tool from Studio or the left sidebar to begin."],
      shortcuts: [
        { keys: ["?"], desc: "Open Help" },
        { keys: ["Esc"], desc: "Close open modal" },
      ],
    };
  }
  return HELP_CONTENT.studio;
}

function getAllHelpIds() {
  const ids = ["studio"];
  for (const tool of TOOLS) {
    if (!ids.includes(tool.id)) ids.push(tool.id);
  }
  return ids;
}

function createShortcutKeysElement(shortcut) {
  const wrap = document.createElement("span");
  wrap.className = "help-shortcut-keys";

  if (shortcut.keys.length === 1) {
    const kbd = document.createElement("kbd");
    kbd.className = "kbd-key";
    kbd.textContent = shortcut.keys[0];
    wrap.appendChild(kbd);
  } else {
    const combo = document.createElement("kbd");
    combo.className = "kbd-combo";
    shortcut.keys.forEach((keyLabel, idx) => {
      if (idx > 0) {
        const plus = document.createElement("span");
        plus.className = "kbd-sep";
        plus.textContent = "+";
        combo.appendChild(plus);
      }
      const keyEl = document.createElement("kbd");
      keyEl.className = "kbd-key";
      keyEl.textContent = keyLabel;
      combo.appendChild(keyEl);
    });
    wrap.appendChild(combo);
  }

  if (shortcut.suffix) {
    const suffix = document.createElement("span");
    suffix.className = "help-shortcut-suffix";
    suffix.textContent = ` ${shortcut.suffix}`;
    wrap.appendChild(suffix);
  }

  return wrap;
}

// ===== Sidebar Help Button & Per-Tool Help Modal =====
function setupHelpModal() {
  const sidebarNav = document.querySelector(".sidebar-nav");
  if (!sidebarNav) return;

  const workspaceGroup = sidebarNav.querySelector(".nav-group");
  if (!workspaceGroup) return;

  let helpBtn = document.getElementById("sidebar-help-btn");
  if (!helpBtn) {
    helpBtn = document.createElement("button");
    helpBtn.id = "sidebar-help-btn";
    helpBtn.type = "button";
    helpBtn.className = "nav-item sidebar-action-btn";
    helpBtn.setAttribute("aria-haspopup", "dialog");
    helpBtn.innerHTML = `
      <svg class="nav-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="10"></circle>
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path>
        <line x1="12" y1="17" x2="12.01" y2="17"></line>
      </svg>
      <span>Help</span>
    `;
    workspaceGroup.appendChild(helpBtn);
  }

  const backdrop = document.createElement("div");
  backdrop.id = "help-modal";
  backdrop.className = "modal-backdrop";
  backdrop.hidden = true;
  backdrop.innerHTML = `
    <div class="modal-dialog help-dialog" role="dialog" aria-modal="true" aria-labelledby="help-modal-title">
      <div class="panel-header">
        <div class="help-header-text">
          <h2 class="panel-title" id="help-modal-title">Help</h2>
          <span class="help-header-sub" id="help-modal-sub">AE-studio toolkit guide</span>
        </div>
        <button id="help-close-btn" class="icon-btn" type="button" aria-label="Close help" title="Close">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div class="help-tabs" id="help-tabs" role="tablist" aria-label="Tool help topics"></div>

      <div class="help-body" id="help-panel" role="tabpanel"></div>

      <div class="modal-footer help-footer">
        <span class="field-hint">Tip: press ? anywhere to open Help for your current tool.</span>
        <button id="help-done-btn" class="btn btn-primary" type="button">Done</button>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const dialog = backdrop.querySelector(".modal-dialog");
  const titleEl = backdrop.querySelector("#help-modal-title");
  const subEl = backdrop.querySelector("#help-modal-sub");
  const closeBtn = backdrop.querySelector("#help-close-btn");
  const doneBtn = backdrop.querySelector("#help-done-btn");
  const tabsEl = backdrop.querySelector("#help-tabs");
  const panelEl = backdrop.querySelector("#help-panel");

  const helpIds = getAllHelpIds();
  const defaultPageId = currentToolId || "studio";
  let activeTabId = defaultPageId;
  let lastTriggerEl = null;

  function renderTabs() {
    tabsEl.innerHTML = "";
    for (const id of helpIds) {
      const entry = getHelpEntry(id);
      const tab = document.createElement("button");
      tab.type = "button";
      tab.role = "tab";
      tab.id = `help-tab-${id}`;
      tab.className = `help-tab${id === activeTabId ? " active" : ""}`;
      tab.setAttribute("aria-selected", String(id === activeTabId));
      tab.setAttribute("aria-controls", "help-panel");
      tab.tabIndex = id === activeTabId ? 0 : -1;
      tab.dataset.helpId = id;
      tab.textContent = entry.label;

      if (id === defaultPageId) {
        const dot = document.createElement("span");
        dot.className = "help-tab-dot";
        dot.title = "Current page";
        dot.setAttribute("aria-label", "(current page)");
        tab.appendChild(dot);
      }

      tab.addEventListener("click", () => selectTab(id));
      tabsEl.appendChild(tab);
    }
  }

  function renderPanel(id) {
    const entry = getHelpEntry(id);
    titleEl.textContent = entry.title;
    subEl.textContent =
      id === defaultPageId ? "Current page • Local-only toolkit" : "Guide & keyboard shortcuts";
    panelEl.setAttribute("aria-labelledby", `help-tab-${id}`);
    panelEl.innerHTML = "";

    // About
    const aboutSec = document.createElement("section");
    aboutSec.className = "help-section";
    const aboutTitle = document.createElement("h3");
    aboutTitle.className = "help-section-title";
    aboutTitle.textContent = "About";
    const aboutText = document.createElement("p");
    aboutText.className = "help-text";
    aboutText.textContent = entry.about;
    aboutSec.append(aboutTitle, aboutText);
    panelEl.appendChild(aboutSec);

    // What it can do
    const capSec = document.createElement("section");
    capSec.className = "help-section";
    const capTitle = document.createElement("h3");
    capTitle.className = "help-section-title";
    capTitle.textContent = "What it can do";
    const capList = document.createElement("ul");
    capList.className = "help-list";
    for (const item of entry.capabilities) {
      const li = document.createElement("li");
      li.textContent = item;
      capList.appendChild(li);
    }
    capSec.append(capTitle, capList);
    panelEl.appendChild(capSec);

    // How to use
    const howSec = document.createElement("section");
    howSec.className = "help-section";
    const howTitle = document.createElement("h3");
    howTitle.className = "help-section-title";
    howTitle.textContent = "How to use";
    const howList = document.createElement("ol");
    howList.className = "help-steps";
    for (const step of entry.steps) {
      const li = document.createElement("li");
      li.textContent = step;
      howList.appendChild(li);
    }
    howSec.append(howTitle, howList);
    panelEl.appendChild(howSec);

    // Keyboard shortcuts
    const keysSec = document.createElement("section");
    keysSec.className = "help-section";
    const keysTitle = document.createElement("h3");
    keysTitle.className = "help-section-title";
    keysTitle.textContent = "Keyboard shortcuts";
    const table = document.createElement("div");
    table.className = "help-shortcuts";
    for (const sc of entry.shortcuts) {
      const row = document.createElement("div");
      row.className = "help-shortcut-row";
      const desc = document.createElement("span");
      desc.className = "help-shortcut-desc";
      desc.textContent = sc.desc;
      row.append(createShortcutKeysElement(sc), desc);
      table.appendChild(row);
    }
    keysSec.append(keysTitle, table);
    panelEl.appendChild(keysSec);

    panelEl.scrollTop = 0;
  }

  function selectTab(id, moveFocus = false) {
    activeTabId = helpIds.includes(id) ? id : "studio";
    renderTabs();
    renderPanel(activeTabId);
    if (moveFocus) {
      const activeBtn = tabsEl.querySelector(`#help-tab-${activeTabId}`);
      if (activeBtn) activeBtn.focus();
    }
  }

  // Left/Right arrow navigation between tabs
  tabsEl.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const idx = helpIds.indexOf(activeTabId);
    const nextIdx =
      event.key === "ArrowRight"
        ? (idx + 1) % helpIds.length
        : (idx - 1 + helpIds.length) % helpIds.length;
    selectTab(helpIds[nextIdx], true);
  });

  // Trap Tab / Shift+Tab inside the open modal
  backdrop.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const focusables = Array.from(
      dialog.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null);

    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  function openModal(initialId = defaultPageId) {
    if (window.__closeAeSettings) window.__closeAeSettings();
    const mobileSidebar = document.getElementById("sidebar");
    if (mobileSidebar) mobileSidebar.classList.remove("open");

    lastTriggerEl = document.activeElement instanceof HTMLElement ? document.activeElement : helpBtn;
    selectTab(initialId, false);
    backdrop.hidden = false;
    closeBtn.focus();
  }

  function closeModal() {
    if (backdrop.hidden) return false;
    backdrop.hidden = true;
    if (lastTriggerEl && lastTriggerEl.isConnected) {
      lastTriggerEl.focus();
    } else {
      helpBtn.focus();
    }
    return true;
  }

  helpBtn.addEventListener("click", () => openModal(defaultPageId));
  closeBtn.addEventListener("click", closeModal);
  doneBtn.addEventListener("click", closeModal);

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) closeModal();
  });

  window.__openAeHelp = openModal;
  window.__closeAeHelp = closeModal;
}

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (window.__closeAeHelp && window.__closeAeHelp()) return;
    if (window.__closeAeSettings && window.__closeAeSettings()) return;
    if (sidebar && sidebar.classList.contains("open")) {
      sidebar.classList.remove("open");
    }
    return;
  }

  // Open Help with "?" when not typing in a field or using another modal
  if (event.key === "?" && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    const isTyping =
      tag === "input" ||
      tag === "textarea" ||
      tag === "select" ||
      document.activeElement?.isContentEditable;
    if (isTyping) return;

    const settingsModal = document.getElementById("settings-modal");
    const pixlEditor = document.getElementById("px-editor-modal");
    if (settingsModal && !settingsModal.hidden) return;
    if (pixlEditor && !pixlEditor.hidden) return;

    event.preventDefault();
    if (window.__openAeHelp) window.__openAeHelp();
  }
});

// ===== Initialize Shared UI =====
renderSidebarTools();
renderLauncherSections();
setupSettingsModal();
setupHelpModal();

// ===== Saved Tool Progress (IndexedDB — stores images + settings locally) =====
window.AEStore = (() => {
  const DB_NAME = "ae-studio-store";
  const DB_VERSION = 1;
  const STORE_NAME = "sessions";
  let dbPromise = null;
  const fileTokens = new Map();

  function openDb() {
    if (!("indexedDB" in window)) return Promise.resolve(null);
    if (dbPromise) return dbPromise;

    dbPromise = new Promise((resolve) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };

        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });

    return dbPromise;
  }

  async function put(key, value) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function get(key) {
    const db = await openDb();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const request = tx.objectStore(STORE_NAME).get(key);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function remove(key) {
    const db = await openDb();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  async function saveFile(toolId, file) {
    const token = (fileTokens.get(toolId) || 0) + 1;
    fileTokens.set(toolId, token);

    if (!file) {
      return remove(`${toolId}:file`);
    }

    try {
      const buffer = await file.arrayBuffer();
      if (fileTokens.get(toolId) !== token) return false;
      const packed = {
        blob: new Blob([buffer], { type: file.type || "application/octet-stream" }),
        name: file.name || "image",
        type: file.type || "",
        lastModified: file.lastModified || Date.now(),
      };
      return put(`${toolId}:file`, packed);
    } catch {
      return false;
    }
  }

  async function loadFile(toolId) {
    const packed = await get(`${toolId}:file`);
    if (!packed || !packed.blob) return null;
    try {
      return new File([packed.blob], packed.name || "image", {
        type: packed.type || packed.blob.type || "",
        lastModified: packed.lastModified || Date.now(),
      });
    } catch {
      return packed.blob;
    }
  }

  function saveState(toolId, state) {
    return put(`${toolId}:state`, state);
  }

  function loadState(toolId) {
    return get(`${toolId}:state`);
  }

  async function clear(toolId) {
    fileTokens.set(toolId, (fileTokens.get(toolId) || 0) + 1);
    await remove(`${toolId}:file`);
    await remove(`${toolId}:state`);
  }

  return { saveFile, loadFile, saveState, loadState, clear };
})();

