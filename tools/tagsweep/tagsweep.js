// ===== AE TagSweep: Local Byte-Safe Metadata Inspector & Cleaner =====
(() => {
  const dropzone = document.getElementById("ts-dropzone");
  const fileInput = document.getElementById("ts-file-input");
  const clearBtn = document.getElementById("ts-clear-btn");

  const resultArea = document.getElementById("ts-result-area");
  const thumbImg = document.getElementById("ts-thumb");
  const fileNameEl = document.getElementById("ts-file-name");
  const formatEl = document.getElementById("ts-format");
  const fileSizeEl = document.getElementById("ts-file-size");
  const cameraStatusEl = document.getElementById("ts-camera-status");
  const noticeEl = document.getElementById("ts-notice");
  const tagsBody = document.getElementById("ts-tags-body");

  const optDst = document.getElementById("ts-opt-dst");
  const optC2pa = document.getElementById("ts-opt-c2pa");
  const optProv = document.getElementById("ts-opt-prov");
  const optProtectAi = document.getElementById("ts-opt-protect-ai");

  const sumFoundEl = document.getElementById("ts-sum-found");
  const sumRemoveEl = document.getElementById("ts-sum-remove");
  const sumKeptEl = document.getElementById("ts-sum-kept");

  const cleanBtn = document.getElementById("ts-clean-btn");
  const reportBtn = document.getElementById("ts-report-btn");
  const statusEl = document.getElementById("ts-status");

  // ===== Constants =====
  const JPEG_SOI = [0xff, 0xd8];
  const PNG_SIG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const XMP_HEADER_BYTES = new TextEncoder().encode("http://ns.adobe.com/xap/1.0/\0");
  const EXT_XMP_HEADER_BYTES = new TextEncoder().encode("http://ns.adobe.com/xmp/extension/\0");
  const EXIF_HEADER_BYTES = new TextEncoder().encode("Exif\0\0");
  const ICC_HEADER_BYTES = new TextEncoder().encode("ICC_PROFILE\0");
  const PHOTOSHOP_HEADER_BYTES = new TextEncoder().encode("Photoshop 3.0\0");

  const AI_DST_CODES = new Set([
    "trainedalgorithmicmedia",
    "algorithmicmedia",
    "compositewithtrainedalgorithmicmedia",
    "compositesynthetic",
    "algorithmicallyenhanced",
  ]);

  const FULL_AI_DST_CODES = new Set(["trainedalgorithmicmedia", "algorithmicmedia"]);

  const utf8Decoder = new TextDecoder("utf-8", { fatal: false });
  const utf8Encoder = new TextEncoder();
  const latin1Decoder = new TextDecoder("latin1");

  // Precompute IEEE CRC-32 table for PNG chunks
  const CRC_TABLE = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    CRC_TABLE[n] = c >>> 0;
  }

  let state = null;
  let thumbUrl = null;
  let lastCleanedSha256 = null;
  let lastCleanedSize = null;
  let loadRunId = 0;

  // ===== Low-Level Helpers =====
  function formatBytes(bytes) {
    if (bytes === 0) return "0 B";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    const val = bytes / Math.pow(1024, i);
    return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function truncate(str, max = 140) {
    const clean = String(str || "").replace(/\s+/g, " ").trim();
    return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
  }

  function startsWithBytes(haystack, needle, offset = 0) {
    if (offset + needle.length > haystack.length) return false;
    for (let i = 0; i < needle.length; i++) {
      if (haystack[offset + i] !== needle[i]) return false;
    }
    return true;
  }

  function readUint32BE(bytes, offset) {
    return (
      ((bytes[offset] << 24) >>> 0) +
      (bytes[offset + 1] << 16) +
      (bytes[offset + 2] << 8) +
      bytes[offset + 3]
    );
  }

  function writeUint32BE(arr, offset, val) {
    arr[offset] = (val >>> 24) & 0xff;
    arr[offset + 1] = (val >>> 16) & 0xff;
    arr[offset + 2] = (val >>> 8) & 0xff;
    arr[offset + 3] = val & 0xff;
  }

  function concatUint8Arrays(parts) {
    let total = 0;
    for (const part of parts) total += part.length;
    const out = new Uint8Array(total);
    let pos = 0;
    for (const part of parts) {
      out.set(part, pos);
      pos += part.length;
    }
    return out;
  }

  function crc32(typeBytes, dataBytes) {
    let c = 0xffffffff;
    for (let i = 0; i < typeBytes.length; i++) {
      c = CRC_TABLE[(c ^ typeBytes[i]) & 0xff] ^ (c >>> 8);
    }
    for (let i = 0; i < dataBytes.length; i++) {
      c = CRC_TABLE[(c ^ dataBytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  async function sha256Hex(uint8Array) {
    if (!window.crypto || !crypto.subtle) return null;
    try {
      const digest = await crypto.subtle.digest("SHA-256", uint8Array);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    } catch {
      return null;
    }
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function decodeXmlEntities(str) {
    return str
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  }

  function setStatus(message, isError = false) {
    statusEl.textContent = message;
    statusEl.classList.toggle("is-error", isError);
  }

  function setNotice(message, variant = "") {
    if (!message) {
      noticeEl.hidden = true;
      noticeEl.textContent = "";
      noticeEl.className = "ts-notice";
      return;
    }
    noticeEl.hidden = false;
    noticeEl.textContent = message;
    noticeEl.className = variant ? `ts-notice ${variant}` : "ts-notice";
  }

  function detectFormat(bytes) {
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xd8) return "JPEG";
    if (startsWithBytes(bytes, PNG_SIG, 0)) return "PNG";
    return null;
  }

  // ===== Deflate Helpers (for compressed PNG iTXt XMP) =====
  async function inflateDeflate(bytes) {
    if (typeof DecompressionStream !== "function") {
      throw new Error("DecompressionStream unavailable");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  async function deflateCompress(bytes) {
    if (typeof CompressionStream !== "function") {
      throw new Error("CompressionStream unavailable");
    }
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
    const buf = await new Response(stream).arrayBuffer();
    return new Uint8Array(buf);
  }

  // ===== TIFF / EXIF Reader (defensive, read-only) =====
  function parseTiffExif(bytes, tiffStart) {
    const empty = { hasCameraExif: false, summary: "", detail: "" };
    if (tiffStart + 8 > bytes.length) return empty;

    let littleEndian;
    if (bytes[tiffStart] === 0x49 && bytes[tiffStart + 1] === 0x49) {
      littleEndian = true;
    } else if (bytes[tiffStart] === 0x4d && bytes[tiffStart + 1] === 0x4d) {
      littleEndian = false;
    } else {
      return empty;
    }

    const view = new DataView(bytes.buffer, bytes.byteOffset + tiffStart, bytes.length - tiffStart);
    const readU16 = (off) => (off + 2 <= view.byteLength ? view.getUint16(off, littleEndian) : null);
    const readU32 = (off) => (off + 4 <= view.byteLength ? view.getUint32(off, littleEndian) : null);

    if (readU16(2) !== 0x002a) return empty;
    const ifd0Offset = readU32(4);
    if (ifd0Offset === null || ifd0Offset + 2 > view.byteLength) return empty;

    const info = {
      make: "",
      model: "",
      software: "",
      dateTimeOriginal: "",
      lensModel: "",
      exposureTime: "",
      fNumber: "",
      iso: "",
      focalLength: "",
    };

    function readAscii(entryOff, count) {
      if (!count || count > 2048) return "";
      let start = entryOff + 8;
      if (count > 4) {
        const ptr = readU32(entryOff + 8);
        if (ptr === null) return "";
        start = ptr;
      }
      if (start + count > view.byteLength) return "";
      const slice = bytes.subarray(tiffStart + start, tiffStart + start + count);
      return latin1Decoder.decode(slice).replace(/\0+$/, "").trim();
    }

    function readRational(entryOff) {
      const ptr = readU32(entryOff + 8);
      if (ptr === null || ptr + 8 > view.byteLength) return null;
      const num = readU32(ptr);
      const den = readU32(ptr + 4);
      if (num === null || den === null || den === 0) return null;
      return { num, den, value: num / den };
    }

    function scanIfd(ifdOff, isSubIfd) {
      const entryCount = readU16(ifdOff);
      if (entryCount === null || entryCount > 500) return null;
      let exifPtr = null;

      for (let i = 0; i < entryCount; i++) {
        const entryOff = ifdOff + 2 + i * 12;
        if (entryOff + 12 > view.byteLength) break;
        const tag = readU16(entryOff);
        const type = readU16(entryOff + 2);
        const count = readU32(entryOff + 4);
        if (tag === null || type === null || count === null) continue;

        if (!isSubIfd) {
          if (tag === 0x010f && type === 2) info.make = readAscii(entryOff, count);
          else if (tag === 0x0110 && type === 2) info.model = readAscii(entryOff, count);
          else if (tag === 0x0131 && type === 2) info.software = readAscii(entryOff, count);
          else if (tag === 0x8769) exifPtr = readU32(entryOff + 8);
        } else {
          if (tag === 0x9003 && type === 2) info.dateTimeOriginal = readAscii(entryOff, count);
          else if (tag === 0xa434 && type === 2) info.lensModel = readAscii(entryOff, count);
          else if (tag === 0x829a && type === 5) {
            const r = readRational(entryOff);
            if (r) {
              info.exposureTime = r.value < 1 && r.num > 0 ? `1/${Math.round(r.den / r.num)}s` : `${r.value.toFixed(1)}s`;
            }
          } else if (tag === 0x829d && type === 5) {
            const r = readRational(entryOff);
            if (r) info.fNumber = `f/${Number(r.value.toFixed(1))}`;
          } else if (tag === 0x920a && type === 5) {
            const r = readRational(entryOff);
            if (r) info.focalLength = `${Math.round(r.value)}mm`;
          } else if (tag === 0x8827 && type === 3) {
            let isoVal = null;
            if (count * 2 <= 4) {
              isoVal = readU16(entryOff + 8);
            } else {
              const ptr = readU32(entryOff + 8);
              if (ptr !== null) isoVal = readU16(ptr);
            }
            if (isoVal) info.iso = `ISO ${isoVal}`;
          }
        }
      }
      return exifPtr;
    }

    const exifSubOffset = scanIfd(ifd0Offset, false);
    if (exifSubOffset && exifSubOffset !== ifd0Offset && exifSubOffset + 2 <= view.byteLength) {
      scanIfd(exifSubOffset, true);
    }

    const cameraName = [info.make, info.model]
      .filter(Boolean)
      .reduce((acc, part) => {
        if (!acc) return part;
        return part.toLowerCase().includes(acc.toLowerCase()) ? part : `${acc} ${part}`;
      }, "");

    const hasCameraExif = Boolean(
      info.make ||
        info.model ||
        info.lensModel ||
        info.exposureTime ||
        info.fNumber ||
        info.iso ||
        info.focalLength ||
        info.dateTimeOriginal
    );

    const bits = [];
    if (cameraName) bits.push(cameraName);
    if (info.focalLength) bits.push(info.focalLength);
    if (info.fNumber) bits.push(info.fNumber);
    if (info.exposureTime) bits.push(info.exposureTime);
    if (info.iso) bits.push(info.iso);
    if (info.dateTimeOriginal) bits.push(info.dateTimeOriginal);
    if (!bits.length && info.software) bits.push(`Software: ${info.software}`);

    const summary = cameraName
      ? `Found (${truncate(cameraName, 26)})`
      : hasCameraExif
      ? "Found (EXIF data)"
      : "No camera data";

    return {
      hasCameraExif,
      summary,
      detail: bits.length ? bits.join(" · ") : "EXIF container present with no camera tags.",
    };
  }

  // ===== XMP Inspection & Surgical Cleaning =====
  function extractDstCode(raw) {
    const cleaned = decodeXmlEntities(String(raw || "")).trim();
    if (!cleaned) return "";
    const parts = cleaned.split(/[\/#]/);
    return parts[parts.length - 1].trim().toLowerCase();
  }

  function extractDstLabel(raw) {
    const cleaned = decodeXmlEntities(String(raw || "")).trim();
    const parts = cleaned.split(/[\/#]/);
    return parts[parts.length - 1].trim() || cleaned;
  }

  function getDeclaredPrefixes(xml, namespaceUri, defaults) {
    const set = new Set(defaults);
    const re = /xmlns:([A-Za-z_][\w.-]*)\s*=\s*["']([^"']+)["']/gi;
    let m;
    while ((m = re.exec(xml)) !== null) {
      if (m[2].toLowerCase().includes(namespaceUri.toLowerCase())) {
        set.add(m[1]);
      }
    }
    return Array.from(set);
  }

  function buildPrefixGroup(prefixes) {
    return `(?:${prefixes.map(escapeRegExp).join("|")})`;
  }

  function inspectXmpText(xml, locationLabel, writable, unwritableReason = "") {
    const entries = [];
    const dstPrefixes = getDeclaredPrefixes(xml, "iptc.org/std/Iptc4xmpExt", ["Iptc4xmpExt", "iptcExt"]);
    const provPrefixes = getDeclaredPrefixes(xml, "purl.org/dc/terms", ["dcterms"]);
    const dstPrefixRe = buildPrefixGroup(dstPrefixes);
    const provPrefixRe = buildPrefixGroup(provPrefixes);

    let hasAiMarker = false;
    let hasFullAiDst = false;
    let hasCompositeAiDst = false;

    // 1. DigitalSourceType attributes
    const dstAttrRe = new RegExp(`\\b(${dstPrefixRe}:DigitalSourceType)\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "gi");
    let m;
    while ((m = dstAttrRe.exec(xml)) !== null) {
      const value = m[2] !== undefined ? m[2] : m[3];
      const code = extractDstCode(value);
      const label = extractDstLabel(value);
      const isAi = AI_DST_CODES.has(code);
      if (isAi) {
        hasAiMarker = true;
        if (FULL_AI_DST_CODES.has(code)) hasFullAiDst = true;
        else hasCompositeAiDst = true;
      }
      entries.push({
        tag: "DigitalSourceType",
        category: "XMP (IPTC)",
        targetType: isAi ? "dst" : "none",
        writable: isAi && writable,
        location: locationLabel,
        detail: isAi
          ? `${label}${writable ? "" : ` (${unwritableReason})`}`
          : `${label} — non-AI capture value (kept intact).`,
      });
    }

    // 2. DigitalSourceType elements (handles plain text or rdf:Bag / rdf:li)
    const dstElRe = new RegExp(`<(${dstPrefixRe}:DigitalSourceType)\\b[^>]*>([\\s\\S]*?)<\\/\\1\\s*>`, "gi");
    while ((m = dstElRe.exec(xml)) !== null) {
      const body = m[2];
      const liRe = /<rdf:li\b[^>]*>([\s\S]*?)<\/rdf:li\s*>/gi;
      const values = [];
      let lm;
      while ((lm = liRe.exec(body)) !== null) {
        values.push(lm[1].trim());
      }
      if (!values.length) {
        const plain = body.replace(/<[^>]+>/g, "").trim();
        if (plain) values.push(plain);
      }
      for (const value of values) {
        const code = extractDstCode(value);
        const label = extractDstLabel(value);
        const isAi = AI_DST_CODES.has(code);
        if (isAi) {
          hasAiMarker = true;
          if (FULL_AI_DST_CODES.has(code)) hasFullAiDst = true;
          else hasCompositeAiDst = true;
        }
        entries.push({
          tag: "DigitalSourceType",
          category: "XMP (IPTC)",
          targetType: isAi ? "dst" : "none",
          writable: isAi && writable,
          location: locationLabel,
          detail: isAi
            ? `${label}${writable ? "" : ` (${unwritableReason})`}`
            : `${label} — non-AI capture value (kept intact).`,
        });
      }
    }

    // 3. dcterms:provenance attributes
    const provAttrRe = new RegExp(`\\b(${provPrefixRe}:provenance)\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "gi");
    while ((m = provAttrRe.exec(xml)) !== null) {
      const val = decodeXmlEntities(m[2] !== undefined ? m[2] : m[3]);
      entries.push({
        tag: "dcterms:provenance",
        category: "XMP",
        targetType: "prov",
        writable,
        location: locationLabel,
        detail: `${truncate(val, 120)}${writable ? "" : ` (${unwritableReason})`}`,
      });
    }

    // 4. dcterms:provenance elements (full & self-closing)
    const provElRe = new RegExp(`<(${provPrefixRe}:provenance)\\b([^>]*?)(?:\\/>|>([\\s\\S]*?)<\\/\\1\\s*>)`, "gi");
    while ((m = provElRe.exec(xml)) !== null) {
      const attrs = m[2] || "";
      const body = (m[3] || "").replace(/<[^>]+>/g, "").trim();
      const resMatch = attrs.match(/\brdf:resource\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const val = decodeXmlEntities(body || (resMatch ? resMatch[1] || resMatch[2] : "Provenance link"));
      entries.push({
        tag: "dcterms:provenance",
        category: "XMP",
        targetType: "prov",
        writable,
        location: locationLabel,
        detail: `${truncate(val, 120)}${writable ? "" : ` (${unwritableReason})`}`,
      });
    }

    // 5. Preserved XMP items (informational only, always kept)
    const keptItems = [];
    if (/<dc:rights\b/i.test(xml) || /\bdc:rights\s*=/i.test(xml)) keptItems.push("Copyright");
    if (/<dc:description\b/i.test(xml) || /\bdc:description\s*=/i.test(xml)) keptItems.push("Caption");
    if (/<dc:creator\b/i.test(xml) || /\bdc:creator\s*=/i.test(xml)) keptItems.push("Creator");
    if (/<xmpMM:History\b/i.test(xml)) keptItems.push("Editor history");
    if (/<xmp:CreatorTool\b/i.test(xml) || /\bxmp:CreatorTool\s*=/i.test(xml)) keptItems.push("CreatorTool");
    if (/<xmp:(?:MetadataDate|ModifyDate|CreateDate)\b/i.test(xml) || /\bxmp:(?:MetadataDate|ModifyDate|CreateDate)\s*=/i.test(xml)) {
      keptItems.push("XMP timestamps");
    }

    if (keptItems.length) {
      entries.push({
        tag: "Standard XMP",
        category: "XMP",
        targetType: "none",
        writable: false,
        location: locationLabel,
        detail: `Preserved: ${keptItems.join(", ")}.`,
      });
    }

    return { entries, hasAiMarker, hasFullAiDst, hasCompositeAiDst };
  }

  function cleanXmpText(xml, removeDst, removeProv) {
    let out = xml;
    const dstPrefixes = getDeclaredPrefixes(out, "iptc.org/std/Iptc4xmpExt", ["Iptc4xmpExt", "iptcExt"]);
    const provPrefixes = getDeclaredPrefixes(out, "purl.org/dc/terms", ["dcterms"]);
    const dstPrefixRe = buildPrefixGroup(dstPrefixes);
    const provPrefixRe = buildPrefixGroup(provPrefixes);

    if (removeDst) {
      const dstAttrRe = new RegExp(`\\s+(?:${dstPrefixRe}:DigitalSourceType)\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "gi");
      out = out.replace(dstAttrRe, (full, dq, sq) => {
        const val = dq !== undefined ? dq : sq;
        return AI_DST_CODES.has(extractDstCode(val)) ? "" : full;
      });

      const dstElRe = new RegExp(`\\s*<(${dstPrefixRe}:DigitalSourceType)\\b[^>]*>([\\s\\S]*?)<\\/\\1\\s*>`, "gi");
      out = out.replace(dstElRe, (full, _tagName, body) => {
        const liMatches = [...body.matchAll(/<rdf:li\b[^>]*>([\s\S]*?)<\/rdf:li\s*>/gi)];
        if (liMatches.length) {
          let removedAny = false;
          let keptAny = false;
          const updatedBody = body.replace(/\s*<rdf:li\b[^>]*>([\s\S]*?)<\/rdf:li\s*>/gi, (liFull, liVal) => {
            if (AI_DST_CODES.has(extractDstCode(liVal))) {
              removedAny = true;
              return "";
            }
            keptAny = true;
            return liFull;
          });
          if (!removedAny) return full;
          if (!keptAny) return "";
          return full.replace(body, updatedBody);
        }
        const plain = body.replace(/<[^>]+>/g, "").trim();
        return AI_DST_CODES.has(extractDstCode(plain)) ? "" : full;
      });
    }

    if (removeProv) {
      const provAttrRe = new RegExp(`\\s+(?:${provPrefixRe}:provenance)\\s*=\\s*(?:"[^"]*"|'[^']*')`, "gi");
      out = out.replace(provAttrRe, "");

      const provElRe = new RegExp(`\\s*<(${provPrefixRe}:provenance)\\b[^>]*?(?:\\/>|>[\\s\\S]*?<\\/\\1\\s*>)`, "gi");
      out = out.replace(provElRe, "");
    }

    return out;
  }

  // ===== C2PA / JUMBF Payload Inspection =====
  function inspectC2paBytes(rawBytes) {
    const text = latin1Decoder.decode(rawBytes);
    const isC2pa = /c2pa|urn:c2pa|c2ma|c2cl|c2as/i.test(text);
    if (!isC2pa) return { isC2pa: false };

    const foundCodes = [];
    const codeMatchers = [
      { code: "trainedAlgorithmicMedia", label: "trainedAlgorithmicMedia (AI-generated)" },
      { code: "algorithmicMedia", label: "algorithmicMedia (algorithmic)" },
      { code: "compositeWithTrainedAlgorithmicMedia", label: "compositeWithTrainedAlgorithmicMedia (AI-edited)" },
      { code: "compositeSynthetic", label: "compositeSynthetic (synthetic edit)" },
      { code: "algorithmicallyEnhanced", label: "algorithmicallyEnhanced (AI-enhanced)" },
      { code: "digitalCapture", label: "digitalCapture (camera)" },
    ];

    for (const item of codeMatchers) {
      if (text.toLowerCase().includes(item.code.toLowerCase())) {
        foundCodes.push(item);
      }
    }

    const aiCodes = foundCodes.filter((c) => AI_DST_CODES.has(c.code.toLowerCase()));
    const hasAiTag = aiCodes.length > 0;
    const hasTrainedOrAlg = aiCodes.some((c) => FULL_AI_DST_CODES.has(c.code.toLowerCase()));
    const hasComposite = aiCodes.some((c) => !FULL_AI_DST_CODES.has(c.code.toLowerCase()));
    const hasEditContext = /c2pa\.(?:edited|opened)|parentOf/i.test(text);

    // Avoid flagging an edited camera photo (e.g. Generative Fill with parentOf/opened) as fully AI-made
    const markedFullyAi = hasTrainedOrAlg && !hasComposite && !hasEditContext;

    const detail = hasAiTag
      ? `AI marker(s): ${aiCodes.map((c) => c.label).join(", ")} · ${formatBytes(rawBytes.length)}`
      : `Content Credentials present — no AI-edit DigitalSourceType tag detected (${formatBytes(rawBytes.length)}).`;

    return {
      isC2pa: true,
      hasAiTag,
      markedFullyAi,
      detail,
    };
  }

  // ===== JPEG Parser =====
  function parseJpeg(bytes) {
    const segments = [];
    const entries = [];
    let pos = 2;
    let cameraExif = { hasCameraExif: false, summary: "None found", detail: "" };
    let hasAiMarker = false;
    let markedFullyAi = false;
    let hasCompositeAi = false;
    let hasUnwritableAiTag = false;

    const app11Groups = new Map();

    while (pos < bytes.length) {
      const segStart = pos;
      if (bytes[pos] !== 0xff) {
        // Unexpected non-marker byte; keep remainder intact
        segments.push({ kind: "tail", start: segStart, end: bytes.length });
        break;
      }
      while (pos < bytes.length && bytes[pos] === 0xff) pos++;
      if (pos >= bytes.length) {
        segments.push({ kind: "tail", start: segStart, end: bytes.length });
        break;
      }
      const marker = bytes[pos++];

      if (marker === 0xda || marker === 0xd9) {
        // Start of Scan or End of Image: keep everything verbatim to EOF
        segments.push({ kind: "tail", marker, start: segStart, end: bytes.length });
        break;
      }

      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
        segments.push({ kind: "standalone", marker, start: segStart, end: pos });
        continue;
      }

      if (pos + 2 > bytes.length) {
        segments.push({ kind: "tail", start: segStart, end: bytes.length });
        break;
      }
      const segLen = (bytes[pos] << 8) | bytes[pos + 1];
      if (segLen < 2 || pos + segLen > bytes.length) {
        throw new Error("This JPEG file appears truncated or malformed.");
      }

      const payloadStart = pos + 2;
      const segEnd = pos + segLen;
      const payload = bytes.subarray(payloadStart, segEnd);
      const segIndex = segments.length;

      const segObj = {
        kind: "segment",
        marker,
        start: segStart,
        end: segEnd,
        payloadStart,
        payload,
        xmpXml: null,
        c2paGroupId: null,
      };
      segments.push(segObj);

      if (marker === 0xe1 && startsWithBytes(payload, EXIF_HEADER_BYTES, 0)) {
        const parsed = parseTiffExif(bytes, payloadStart + EXIF_HEADER_BYTES.length);
        cameraExif = parsed;
        entries.push({
          tag: "EXIF (APP1)",
          category: "Camera / EXIF",
          targetType: "none",
          writable: false,
          location: "JPEG APP1",
          detail: parsed.detail,
        });
      } else if (marker === 0xe1 && startsWithBytes(payload, XMP_HEADER_BYTES, 0)) {
        const xml = utf8Decoder.decode(payload.subarray(XMP_HEADER_BYTES.length));
        segObj.kind = "xmp";
        segObj.xmpXml = xml;
        const xmpInfo = inspectXmpText(xml, "JPEG APP1 (XMP)", true);
        if (xmpInfo.hasAiMarker) hasAiMarker = true;
        if (xmpInfo.hasFullAiDst) markedFullyAi = true;
        if (xmpInfo.hasCompositeAiDst) hasCompositeAi = true;
        for (const e of xmpInfo.entries) {
          entries.push({ ...e, segmentIndex: segIndex });
        }
      } else if (marker === 0xe1 && startsWithBytes(payload, EXT_XMP_HEADER_BYTES, 0)) {
        // ExtendedXMP header: 35-byte namespace + 32-byte GUID + 4-byte total + 4-byte offset
        const bodyOffset = EXT_XMP_HEADER_BYTES.length + 40;
        if (payload.length > bodyOffset) {
          const extXml = utf8Decoder.decode(payload.subarray(bodyOffset));
          const extInfo = inspectXmpText(
            extXml,
            "JPEG APP1 (ExtendedXMP)",
            false,
            "cannot safely rewrite multi-part ExtendedXMP GUID"
          );
          if (extInfo.hasAiMarker) {
            hasAiMarker = true;
            hasUnwritableAiTag = true;
          }
          if (extInfo.hasFullAiDst) markedFullyAi = true;
          if (extInfo.hasCompositeAiDst) hasCompositeAi = true;
          entries.push(...extInfo.entries);
        }
      } else if (marker === 0xe2 && startsWithBytes(payload, ICC_HEADER_BYTES, 0)) {
        if (!entries.some((e) => e.tag === "ICC Profile (APP2)")) {
          entries.push({
            tag: "ICC Profile (APP2)",
            category: "Color Profile",
            targetType: "none",
            writable: false,
            location: "JPEG APP2",
            detail: "Color management profile preserved intact.",
          });
        }
      } else if (marker === 0xed && startsWithBytes(payload, PHOTOSHOP_HEADER_BYTES, 0)) {
        entries.push({
          tag: "Photoshop / IPTC (APP13)",
          category: "Editor Data",
          targetType: "none",
          writable: false,
          location: "JPEG APP13",
          detail: `Editor/IPTC block preserved intact (${formatBytes(payload.length)}).`,
        });
      } else if (marker === 0xeb && payload.length >= 8 && payload[0] === 0x4a && payload[1] === 0x50) {
        // APP11 JUMBF packet ("JP" common identifier)
        const en = (payload[2] << 8) | payload[3];
        const z = readUint32BE(payload, 4);
        if (!app11Groups.has(en)) app11Groups.set(en, []);
        app11Groups.get(en).push({ segIndex, z, data: payload.subarray(8) });
      }

      pos = segEnd;
    }

    // Assemble multi-packet APP11 JUMBF boxes per instance ID (En)
    for (const [en, packets] of app11Groups.entries()) {
      packets.sort((a, b) => a.z - b.z);
      const combined = concatUint8Arrays(packets.map((p) => p.data));
      const c2paInfo = inspectC2paBytes(combined);
      if (c2paInfo.isC2pa) {
        const segIndices = packets.map((p) => p.segIndex);
        for (const idx of segIndices) {
          segments[idx].c2paGroupId = en;
        }
        if (c2paInfo.hasAiTag) {
          hasAiMarker = true;
          if (c2paInfo.markedFullyAi) markedFullyAi = true;
        }
        entries.push({
          tag: "C2PA Manifest",
          category: "JUMBF (APP11)",
          targetType: c2paInfo.hasAiTag ? "c2pa" : "none",
          writable: c2paInfo.hasAiTag,
          location: `JPEG APP11 (box ${en}, ${packets.length} packet${packets.length > 1 ? "s" : ""})`,
          detail: c2paInfo.detail,
          c2paGroupId: en,
        });
      } else {
        entries.push({
          tag: "JUMBF Data (APP11)",
          category: "APP11",
          targetType: "none",
          writable: false,
          location: `JPEG APP11 (box ${en})`,
          detail: `Non-C2PA JUMBF container preserved (${formatBytes(combined.length)}).`,
        });
      }
    }

    // If composite AI edit is explicitly present without standalone full-AI XMP, don't block solely on C2PA text
    if (hasCompositeAi && !entries.some((e) => e.tag === "DigitalSourceType" && FULL_AI_DST_CODES.has(extractDstCode(e.detail)))) {
      markedFullyAi = false;
    }

    return { format: "JPEG", segments, entries, cameraExif, hasAiMarker, markedFullyAi, hasUnwritableAiTag };
  }

  // ===== PNG Parser =====
  async function parsePng(bytes) {
    const chunks = [];
    const entries = [];
    let pos = 8;
    let cameraExif = { hasCameraExif: false, summary: "None found", detail: "" };
    let hasAiMarker = false;
    let markedFullyAi = false;
    let hasCompositeAi = false;
    let hasUnwritableAiTag = false;
    const keptTextKeys = [];

    while (pos < bytes.length) {
      if (pos + 12 > bytes.length) {
        throw new Error("This PNG file appears truncated or malformed.");
      }
      const start = pos;
      const length = readUint32BE(bytes, pos);
      const end = pos + 12 + length;
      if (end > bytes.length) {
        throw new Error("This PNG chunk exceeds file length.");
      }

      const typeBytes = bytes.subarray(pos + 4, pos + 8);
      const type = latin1Decoder.decode(typeBytes);
      const data = bytes.subarray(pos + 8, pos + 8 + length);
      const chunkIndex = chunks.length;

      const chunkObj = {
        type,
        typeBytes,
        start,
        end,
        data,
        xmpXml: null,
        itxtHeader: null,
        compressed: false,
      };
      chunks.push(chunkObj);

      if (type === "eXIf") {
        const parsed = parseTiffExif(bytes, pos + 8);
        cameraExif = parsed;
        entries.push({
          tag: "EXIF (eXIf)",
          category: "Camera / EXIF",
          targetType: "none",
          writable: false,
          location: "PNG eXIf",
          detail: parsed.detail,
        });
      } else if (type === "iCCP") {
        entries.push({
          tag: "ICC Profile (iCCP)",
          category: "Color Profile",
          targetType: "none",
          writable: false,
          location: "PNG iCCP",
          detail: "Color management profile preserved intact.",
        });
      } else if (type === "caBX") {
        const c2paInfo = inspectC2paBytes(data);
        if (c2paInfo.hasAiTag) {
          hasAiMarker = true;
          if (c2paInfo.markedFullyAi) markedFullyAi = true;
        }
        entries.push({
          tag: "C2PA Manifest",
          category: "caBX (PNG)",
          targetType: c2paInfo.isC2pa && c2paInfo.hasAiTag ? "c2pa" : "none",
          writable: c2paInfo.isC2pa && c2paInfo.hasAiTag,
          location: "PNG caBX",
          detail: c2paInfo.isC2pa
            ? c2paInfo.detail
            : `caBX chunk present — no C2PA AI tag detected (${formatBytes(data.length)}).`,
          chunkIndex,
        });
      } else if (type === "iTXt") {
        const kwEnd = data.indexOf(0);
        if (kwEnd !== -1 && kwEnd + 2 < data.length) {
          const keyword = latin1Decoder.decode(data.subarray(0, kwEnd));
          const compFlag = data[kwEnd + 1];
          const compMethod = data[kwEnd + 2];
          const langEnd = data.indexOf(0, kwEnd + 3);
          const transEnd = langEnd !== -1 ? data.indexOf(0, langEnd + 1) : -1;

          if (keyword === "XML:com.adobe.xmp" && transEnd !== -1) {
            const headerBytes = data.subarray(0, transEnd + 1);
            const rawText = data.subarray(transEnd + 1);
            chunkObj.itxtHeader = headerBytes;

            let xml = null;
            let writable = true;
            let reason = "";

            if (compFlag === 0) {
              xml = utf8Decoder.decode(rawText);
            } else if (compFlag === 1 && compMethod === 0) {
              try {
                const inflated = await inflateDeflate(rawText);
                xml = utf8Decoder.decode(inflated);
                chunkObj.compressed = true;
                if (typeof CompressionStream !== "function") {
                  writable = false;
                  reason = "browser cannot recompress deflated XMP";
                }
              } catch {
                writable = false;
                reason = "could not decompress PNG XMP block";
              }
            } else {
              writable = false;
              reason = "unsupported compression method";
            }

            if (xml !== null) {
              chunkObj.xmpXml = xml;
              const xmpInfo = inspectXmpText(xml, "PNG iTXt (XMP)", writable, reason);
              if (xmpInfo.hasAiMarker) {
                hasAiMarker = true;
                if (!writable) hasUnwritableAiTag = true;
              }
              if (xmpInfo.hasFullAiDst) markedFullyAi = true;
              if (xmpInfo.hasCompositeAiDst) hasCompositeAi = true;
              for (const e of xmpInfo.entries) {
                entries.push({ ...e, chunkIndex });
              }
            } else {
              entries.push({
                tag: "XMP (iTXt)",
                category: "XMP",
                targetType: "none",
                writable: false,
                location: "PNG iTXt",
                detail: `Compressed XMP block preserved (${reason}).`,
              });
            }
          } else if (keyword) {
            keptTextKeys.push(keyword);
          }
        }
      } else if (type === "tEXt" || type === "zTXt") {
        const kwEnd = data.indexOf(0);
        if (kwEnd > 0) {
          keptTextKeys.push(latin1Decoder.decode(data.subarray(0, kwEnd)));
        }
      }

      pos = end;
      if (type === "IEND") break;
    }

    if (keptTextKeys.length) {
      const uniqueKeys = [...new Set(keptTextKeys)];
      entries.push({
        tag: "PNG Text Chunks",
        category: "Text Metadata",
        targetType: "none",
        writable: false,
        location: "PNG tEXt/iTXt/zTXt",
        detail: `Preserved: ${truncate(uniqueKeys.join(", "), 120)}.`,
      });
    }

    if (hasCompositeAi && !entries.some((e) => e.tag === "DigitalSourceType" && FULL_AI_DST_CODES.has(extractDstCode(e.detail)))) {
      markedFullyAi = false;
    }

    return { format: "PNG", chunks, entries, cameraExif, hasAiMarker, markedFullyAi, hasUnwritableAiTag };
  }

  // ===== Plan Calculation & Table Rendering =====
  function getOptions() {
    return {
      removeDst: optDst.checked,
      removeC2pa: optC2pa.checked,
      removeProv: optProv.checked,
      protectAi: optProtectAi.checked,
    };
  }

  function evaluatePlan() {
    if (!state) return null;
    const opts = getOptions();
    const { parsed } = state;

    const wantsRemoval = (entry) => {
      if (!entry.writable) return false;
      if (entry.targetType === "dst") return opts.removeDst;
      if (entry.targetType === "c2pa") return opts.removeC2pa;
      if (entry.targetType === "prov") return opts.removeProv && parsed.hasAiMarker;
      return false;
    };

    const anyCandidate = parsed.entries.some(wantsRemoval);
    let blocked = false;
    let blockReason = "";

    if (anyCandidate && opts.protectAi) {
      if (parsed.markedFullyAi) {
        blocked = true;
        blockReason =
          "Cleaning skipped: this file is marked as fully AI-generated (trainedAlgorithmicMedia). Uncheck \"Skip fully AI-made files\" only if you intend to override this safeguard.";
      } else if (!parsed.cameraExif.hasCameraExif) {
        blocked = true;
        blockReason =
          "Cleaning skipped: no camera EXIF (Make/Model or exposure data) was found, so AE TagSweep cannot confirm this is a real camera photo. Uncheck \"Skip fully AI-made files\" only if you know this is an edited photo.";
      }
    }

    const plannedEntries = parsed.entries.map((entry) => {
      let action = "keep";
      let note = entry.detail;

      if (entry.targetType === "prov" && !parsed.hasAiMarker) {
        action = "keep";
        note = `${entry.detail} — kept (no AI marker found in this file).`;
      } else if (entry.targetType !== "none" && !entry.writable) {
        action = "skip";
      } else if (wantsRemoval(entry)) {
        action = blocked ? "skip" : "remove";
      }

      return { ...entry, action, displayDetail: note };
    });

    const removedCount = plannedEntries.filter((e) => e.action === "remove").length;
    const keptCount = plannedEntries.filter((e) => e.action === "keep").length;
    const skippedCount = plannedEntries.filter((e) => e.action === "skip").length;

    return { opts, blocked, blockReason, plannedEntries, removedCount, keptCount, skippedCount };
  }

  function renderPlan() {
    if (!state) return;
    const plan = evaluatePlan();

    sumFoundEl.textContent = String(plan.plannedEntries.length);
    sumRemoveEl.textContent = String(plan.removedCount);
    sumKeptEl.textContent = String(plan.keptCount + plan.skippedCount);

    // Table rows (built safely with textContent)
    tagsBody.innerHTML = "";
    if (!plan.plannedEntries.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 4;
      td.className = "ts-empty-cell";
      td.textContent = "No metadata segments detected in this file.";
      tr.appendChild(td);
      tagsBody.appendChild(tr);
    } else {
      for (const entry of plan.plannedEntries) {
        const tr = document.createElement("tr");

        const tdTag = document.createElement("td");
        tdTag.className = "ts-tag-name";
        tdTag.textContent = entry.tag;
        tr.appendChild(tdTag);

        const tdCat = document.createElement("td");
        tdCat.textContent = entry.category;
        tr.appendChild(tdCat);

        const tdDetail = document.createElement("td");
        tdDetail.className = "ts-tag-detail";
        tdDetail.textContent = entry.displayDetail;
        tr.appendChild(tdDetail);

        const tdAction = document.createElement("td");
        const badge = document.createElement("span");
        if (entry.action === "remove") {
          badge.className = "ts-badge ts-badge-remove";
          badge.textContent = "Remove";
        } else if (entry.action === "skip") {
          badge.className = "ts-badge ts-badge-skip";
          badge.textContent = "Skip";
        } else {
          badge.className = "ts-badge ts-badge-keep";
          badge.textContent = "Keep";
        }
        tdAction.appendChild(badge);
        tr.appendChild(tdAction);

        tagsBody.appendChild(tr);
      }
    }

    // Notice banner
    if (plan.blocked) {
      setNotice(plan.blockReason, "is-blocked");
    } else if (plan.removedCount > 0) {
      const msg = `${plan.removedCount} AI-edit tag${plan.removedCount > 1 ? "s" : ""} selected for removal. Image pixels and camera metadata stay untouched.`;
      setNotice(msg, "is-warning");
    } else if (state.parsed.hasUnwritableAiTag) {
      setNotice(
        "An AI-edit tag was found inside a block this browser tool cannot safely rewrite (ExtendedXMP or compressed XMP). No bytes will be modified.",
        "is-warning"
      );
    } else if (state.parsed.hasAiMarker) {
      setNotice("AI-edit tags were detected, but none are currently checked for removal.", "is-warning");
    } else {
      setNotice("No target AI-edit metadata tags were found in this file.", "is-safe");
    }

    cleanBtn.disabled = plan.blocked || plan.removedCount === 0;
    reportBtn.disabled = false;
  }

  // ===== Byte-Safe Rebuilders =====
  function buildCleanedJpeg(bytes, parsed, opts) {
    const removeDst = opts.removeDst;
    const removeProv = opts.removeProv && parsed.hasAiMarker;
    const removeC2paIds = new Set();

    if (opts.removeC2pa) {
      for (const entry of parsed.entries) {
        if (entry.targetType === "c2pa" && entry.writable && entry.c2paGroupId !== undefined) {
          removeC2paIds.add(entry.c2paGroupId);
        }
      }
    }

    const parts = [new Uint8Array(JPEG_SOI)];

    for (const seg of parsed.segments) {
      if (seg.c2paGroupId !== null && removeC2paIds.has(seg.c2paGroupId)) {
        continue; // Drop entire C2PA APP11 segment
      }

      if (seg.kind === "xmp" && (removeDst || removeProv)) {
        const cleanedXml = cleanXmpText(seg.xmpXml, removeDst, removeProv);
        if (cleanedXml !== seg.xmpXml) {
          const newPayload = concatUint8Arrays([XMP_HEADER_BYTES, utf8Encoder.encode(cleanedXml)]);
          const header = new Uint8Array(4);
          header[0] = 0xff;
          header[1] = 0xe1;
          header[2] = ((newPayload.length + 2) >>> 8) & 0xff;
          header[3] = (newPayload.length + 2) & 0xff;
          parts.push(header, newPayload);
          continue;
        }
      }

      parts.push(bytes.subarray(seg.start, seg.end));
    }

    return concatUint8Arrays(parts);
  }

  async function buildCleanedPng(bytes, parsed, opts) {
    const removeDst = opts.removeDst;
    const removeProv = opts.removeProv && parsed.hasAiMarker;
    const removeC2paChunks = new Set();

    if (opts.removeC2pa) {
      for (const entry of parsed.entries) {
        if (entry.targetType === "c2pa" && entry.writable && entry.chunkIndex !== undefined) {
          removeC2paChunks.add(entry.chunkIndex);
        }
      }
    }

    const parts = [PNG_SIG];

    for (let i = 0; i < parsed.chunks.length; i++) {
      const chunk = parsed.chunks[i];
      if (removeC2paChunks.has(i)) continue; // Drop AI-marked caBX chunk

      if (chunk.type === "iTXt" && chunk.xmpXml !== null && chunk.itxtHeader && (removeDst || removeProv)) {
        const cleanedXml = cleanXmpText(chunk.xmpXml, removeDst, removeProv);
        if (cleanedXml !== chunk.xmpXml) {
          let newTextBytes = utf8Encoder.encode(cleanedXml);
          if (chunk.compressed) {
            newTextBytes = await deflateCompress(newTextBytes);
          }
          const newData = concatUint8Arrays([chunk.itxtHeader, newTextBytes]);
          const lenBytes = new Uint8Array(4);
          writeUint32BE(lenBytes, 0, newData.length);
          const crcBytes = new Uint8Array(4);
          writeUint32BE(crcBytes, 0, crc32(chunk.typeBytes, newData));
          parts.push(lenBytes, chunk.typeBytes, newData, crcBytes);
          continue;
        }
      }

      // Verbatim copy for all unmodified chunks (including IDAT pixels)
      parts.push(bytes.subarray(chunk.start, chunk.end));
    }

    return concatUint8Arrays(parts);
  }

  // ===== Actions =====
  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleCleanDownload() {
    if (!state) return;
    const plan = evaluatePlan();
    if (plan.blocked || plan.removedCount === 0) return;

    cleanBtn.disabled = true;
    setStatus("Cleaning metadata bytes...");

    try {
      const cleanedBytes =
        state.parsed.format === "JPEG"
          ? buildCleanedJpeg(state.bytes, state.parsed, plan.opts)
          : await buildCleanedPng(state.bytes, state.parsed, plan.opts);

      lastCleanedSize = cleanedBytes.length;
      lastCleanedSha256 = await sha256Hex(cleanedBytes);

      const dotIdx = state.file.name.lastIndexOf(".");
      const baseName = dotIdx > 0 ? state.file.name.slice(0, dotIdx) : state.file.name;
      const ext = state.parsed.format === "JPEG" ? "jpg" : "png";
      const outName = `${baseName}-clean.${ext}`;
      const mime = state.parsed.format === "JPEG" ? "image/jpeg" : "image/png";

      triggerDownload(new Blob([cleanedBytes], { type: mime }), outName);

      const savedBytes = state.bytes.length - cleanedBytes.length;
      setStatus(
        `Downloaded ${outName} (${savedBytes >= 0 ? `${formatBytes(savedBytes)} smaller` : formatBytes(cleanedBytes.length)}). No pixels were re-encoded.`
      );
    } catch (err) {
      setStatus(`Failed to clean file: ${err.message}`, true);
    } finally {
      renderPlan();
    }
  }

  function handleReportDownload() {
    if (!state) return;
    const plan = evaluatePlan();

    const report = {
      tool: "AE TagSweep",
      generatedAt: new Date().toISOString(),
      mode: "local-byte-safe (no re-encoding)",
      file: {
        name: state.file.name,
        format: state.parsed.format,
        originalSizeBytes: state.bytes.length,
        originalSha256: state.origSha256,
        cleanedSizeBytes: lastCleanedSize,
        cleanedSha256: lastCleanedSha256,
      },
      cameraExif: {
        detected: state.parsed.cameraExif.hasCameraExif,
        summary: state.parsed.cameraExif.summary,
      },
      protection: {
        skipFullyAiEnabled: plan.opts.protectAi,
        blocked: plan.blocked,
        blockReason: plan.blockReason || null,
        markedFullyAi: state.parsed.markedFullyAi,
      },
      options: {
        removeDigitalSourceType: plan.opts.removeDst,
        removeC2paManifest: plan.opts.removeC2pa,
        removeDctermsProvenance: plan.opts.removeProv,
      },
      summary: {
        entriesFound: plan.plannedEntries.length,
        removedCount: plan.removedCount,
        keptCount: plan.keptCount,
        skippedCount: plan.skippedCount,
      },
      entries: plan.plannedEntries.map((e) => ({
        tag: e.tag,
        category: e.category,
        location: e.location,
        detail: e.displayDetail,
        action: e.action,
      })),
      limitations: [
        "Does not remove invisible pixel watermarks (such as SynthID).",
        "Browser downloads receive the current file timestamp.",
      ],
    };

    const dotIdx = state.file.name.lastIndexOf(".");
    const baseName = dotIdx > 0 ? state.file.name.slice(0, dotIdx) : state.file.name;
    const reportName = `${baseName}-tagsweep-report.json`;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    triggerDownload(blob, reportName);
    setStatus(`Downloaded ${reportName}.`);
  }

  // ===== File Loading & Reset =====
  function resetWorkspace() {
    loadRunId += 1;
    if (window.AEStore) window.AEStore.clear("tagsweep");
    state = null;
    lastCleanedSha256 = null;
    lastCleanedSize = null;

    if (thumbUrl) {
      URL.revokeObjectURL(thumbUrl);
      thumbUrl = null;
    }

    fileInput.value = "";
    thumbImg.removeAttribute("src");
    dropzone.hidden = false;
    resultArea.hidden = true;
    clearBtn.hidden = true;

    fileNameEl.textContent = "—";
    formatEl.textContent = "—";
    fileSizeEl.textContent = "—";
    cameraStatusEl.textContent = "—";
    sumFoundEl.textContent = "—";
    sumRemoveEl.textContent = "—";
    sumKeptEl.textContent = "—";

    setNotice("");
    setStatus("");
    cleanBtn.disabled = true;
    reportBtn.disabled = true;
    tagsBody.innerHTML = '<tr><td colspan="4" class="ts-empty-cell">No file loaded yet.</td></tr>';
  }

  async function loadFile(file, shouldSave = true) {
    if (!file) return;
    const currentRun = ++loadRunId;
    setStatus("Scanning metadata locally...");
    setNotice("");

    try {
      const buffer = await file.arrayBuffer();
      if (currentRun !== loadRunId) return;

      const bytes = new Uint8Array(buffer);
      const format = detectFormat(bytes);

      if (!format) {
        setStatus("Only JPEG and PNG files are supported. (WebP/GIF/other formats were skipped.)", true);
        return;
      }

      const parsed = format === "JPEG" ? parseJpeg(bytes) : await parsePng(bytes);
      const origSha256 = await sha256Hex(bytes);
      if (currentRun !== loadRunId) return;

      if (thumbUrl) URL.revokeObjectURL(thumbUrl);
      thumbUrl = URL.createObjectURL(file);
      thumbImg.src = thumbUrl;

      lastCleanedSha256 = null;
      lastCleanedSize = null;
      state = { file, bytes, parsed, origSha256 };

      fileNameEl.textContent = file.name;
      fileNameEl.title = file.name;
      formatEl.textContent = format;
      fileSizeEl.textContent = formatBytes(bytes.length);
      cameraStatusEl.textContent = parsed.cameraExif.summary;
      cameraStatusEl.title = parsed.cameraExif.detail || "";

      dropzone.hidden = true;
      resultArea.hidden = false;
      clearBtn.hidden = false;

      renderPlan();
      setStatus(`Scan complete (${format}).`);
      if (shouldSave && window.AEStore) {
        window.AEStore.saveFile("tagsweep", file);
        saveTagSweepState();
      }
    } catch (err) {
      if (currentRun !== loadRunId) return;
      setStatus(`Could not inspect file: ${err.message}`, true);
    }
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
    if (file) loadFile(file);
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
    if (file) loadFile(file);
  });

  clearBtn.addEventListener("click", resetWorkspace);
  optDst.addEventListener("change", renderPlan);
  optC2pa.addEventListener("change", renderPlan);
  optProv.addEventListener("change", renderPlan);
  optProtectAi.addEventListener("change", renderPlan);
  cleanBtn.addEventListener("click", handleCleanDownload);
  reportBtn.addEventListener("click", handleReportDownload);
  function saveTagSweepState() {
    if (!window.AEStore) return;
    window.AEStore.saveState("tagsweep", {
      removeDst: optDst.checked,
      removeC2pa: optC2pa.checked,
      removeProv: optProv.checked,
      protectAi: optProtectAi.checked,
    });
  }

  [optDst, optC2pa, optProv, optProtectAi].forEach((el) => {
    el.addEventListener("change", saveTagSweepState);
  });

  async function restoreTagSweepState() {
    if (!window.AEStore) return;
    const startRun = loadRunId;
    const [savedState, savedFile] = await Promise.all([
      window.AEStore.loadState("tagsweep"),
      window.AEStore.loadFile("tagsweep"),
    ]);
    if (startRun !== loadRunId) return;

    if (savedState) {
      if (typeof savedState.removeDst === "boolean") optDst.checked = savedState.removeDst;
      if (typeof savedState.removeC2pa === "boolean") optC2pa.checked = savedState.removeC2pa;
      if (typeof savedState.removeProv === "boolean") optProv.checked = savedState.removeProv;
      if (typeof savedState.protectAi === "boolean") optProtectAi.checked = savedState.protectAi;
    }

    if (savedFile && !state) {
      await loadFile(savedFile, false);
    }
  }

  restoreTagSweepState();
})();
