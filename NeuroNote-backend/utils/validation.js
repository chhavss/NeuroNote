const mongoose = require("mongoose");
const path = require("path");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ALLOWED_EXTENSIONS = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/gif": [".gif"],
  "image/webp": [".webp"],
  "application/pdf": [".pdf"],
};

const isString = (val) => typeof val === "string";

const isValidEmail = (email) =>
  isString(email) && email.trim().length <= 254 && EMAIL_REGEX.test(email.trim());

const isValidObjectId = (id) =>
  isString(id) && mongoose.Types.ObjectId.isValid(id);

const sanitizeString = (val, maxLength = 5000) => {
  if (!isString(val)) return null;
  // Strip null bytes and ASCII control characters except newline/tab
  return val
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, "")
    .trim()
    .slice(0, maxLength);
};

const sanitizeFilename = (name) => {
  if (!isString(name) || !name.trim()) return "attachment";
  return (
    name
      .replace(/[/\\?%*:|"<>]/g, "_")
      .replace(/[\r\n\t\x00-\x1f\x7f]/g, "")
      .trim()
      .slice(0, 150) || "attachment"
  );
};

const isAllowedExtension = (filename, mimetype) => {
  const allowed = ALLOWED_EXTENSIONS[mimetype];
  if (!allowed || !isString(filename)) return false;
  const ext = path.extname(filename).toLowerCase();
  return allowed.includes(ext);
};

const parseStringArray = (raw, maxItems = 20, maxItemLen = 50) => {
  let arr = raw;
  if (isString(raw)) {
    try {
      arr = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(arr)) return null;
  return arr
    .filter((item) => isString(item) && item.trim().length > 0)
    .slice(0, maxItems)
    .map((item) => sanitizeString(item, maxItemLen))
    .filter(Boolean);
};

const verifyFileMagicBytes = (buffer, mimetype) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  switch (mimetype) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case "image/gif":
      return (
        buffer[0] === 0x47 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x38
      );
    case "image/webp":
      return (
        buffer.length >= 12 &&
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    case "application/pdf":
      return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-";
    default:
      return false;
  }
};

const stripDangerousKeys = (obj) => {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) {
    return obj.map(stripDangerousKeys);
  }
  for (const key of Object.keys(obj)) {
    if (key.startsWith("$") || key.includes(".")) {
      delete obj[key];
    } else if (typeof obj[key] === "object" && obj[key] !== null) {
      stripDangerousKeys(obj[key]);
    }
  }
  return obj;
};

/**
 * Express 5-compatible input & query sanitizer middleware.
 * Strips '$' and '.' keys from req.body/req.params and rejects object/operator injection in req.query.
 */
const sanitizeRequest = (req, res, next) => {
  if (req.body && typeof req.body === "object") stripDangerousKeys(req.body);
  if (req.params && typeof req.params === "object") stripDangerousKeys(req.params);

  if (req.query && typeof req.query === "object") {
    for (const [key, val] of Object.entries(req.query)) {
      if (key.startsWith("$") || key.includes(".") || typeof val !== "string") {
        return res.status(400).json({ error: "Invalid query parameters" });
      }
    }
  }
  next();
};

module.exports = {
  isString,
  isValidEmail,
  isValidObjectId,
  sanitizeString,
  sanitizeFilename,
  isAllowedExtension,
  parseStringArray,
  verifyFileMagicBytes,
  sanitizeRequest,
};
