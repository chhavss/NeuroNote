// Client-side image compression: compresses images over 200KB and converts to WebP where supported
const MAX_UNCOMPRESSED_BYTES = 200 * 1024;
const MAX_DIMENSION = 1920;

function supportsWebpCanvas() {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL("image/webp").startsWith("data:image/webp");
  } catch {
    return false;
  }
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image"));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

export async function compressImageIfNeeded(file) {
  if (!file || !file.type || !file.type.startsWith("image/")) {
    return file;
  }
  // Preserve animated GIFs and files already <= 200KB
  if (file.type === "image/gif" || file.size <= MAX_UNCOMPRESSED_BYTES) {
    return file;
  }

  try {
    const img = await loadImageElement(file);
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const scale = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const targetMime = supportsWebpCanvas() ? "image/webp" : "image/jpeg";
    const targetExt = targetMime === "image/webp" ? ".webp" : ".jpg";

    let bestBlob = null;
    for (const quality of [0.82, 0.72, 0.6, 0.48]) {
      const blob = await canvasToBlob(canvas, targetMime, quality);
      if (!blob) continue;
      bestBlob = blob;
      if (blob.size <= MAX_UNCOMPRESSED_BYTES) break;
    }

    if (!bestBlob || bestBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([bestBlob], `${baseName}${targetExt}`, {
      type: targetMime,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}

export async function compressAttachments(files) {
  const results = [];
  for (const file of files) {
    results.push(await compressImageIfNeeded(file));
  }
  return results;
}
