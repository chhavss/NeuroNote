const crypto = require("crypto");

const ALGO = "aes-256-gcm";
const PREFIX = "enc:v1:";

/**
 * Derive a 32-byte encryption key from DATA_ENCRYPTION_KEY (preferred) or HKDF from JWT_SECRET.
 * Never hardcodes fallback credentials.
 */
function getEncryptionKey() {
  const rawKey = process.env.DATA_ENCRYPTION_KEY;
  if (rawKey && rawKey.length >= 32) {
    return crypto.createHash("sha256").update(rawKey).digest();
  }
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error("Encryption key configuration missing: set DATA_ENCRYPTION_KEY or JWT_SECRET.");
  }
  return crypto.hkdfSync(
    "sha256",
    Buffer.from(jwtSecret, "utf8"),
    Buffer.from("neuronote-at-rest-salt", "utf8"),
    Buffer.from("neuronote-field-encryption-v1", "utf8"),
    32
  );
}

function encryptText(plaintext) {
  if (plaintext === null || plaintext === undefined) return plaintext;
  const str = String(plaintext);
  if (!str) return str;
  if (str.startsWith(PREFIX)) return str;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(str, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decryptText(value) {
  if (value === null || value === undefined) return value;
  const str = String(value);
  if (!str.startsWith(PREFIX)) {
    // Graceful backward compatibility for legacy unencrypted records
    return str;
  }

  const parts = str.slice(PREFIX.length).split(":");
  if (parts.length !== 3) return str;

  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGO, key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

function maskEmail(email) {
  if (typeof email !== "string" || !email.includes("@")) return "***";
  const [local, domain] = email.split("@");
  const visible = local.slice(0, 2);
  return `${visible}***@${domain}`;
}

function maskIp(ip) {
  if (typeof ip !== "string" || !ip) return "unknown";
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.x.x`;
  }
  if (ip.includes(":")) {
    return `${ip.split(":").slice(0, 3).join(":")}:xxxx`;
  }
  return "masked";
}

module.exports = {
  encryptText,
  decryptText,
  maskEmail,
  maskIp,
  PREFIX,
};
