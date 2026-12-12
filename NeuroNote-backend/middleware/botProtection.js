const { logSecurityEvent } = require("../utils/logger");

const BLOCKED_BOT_PATTERNS = [
  /sqlmap/i,
  /nikto/i,
  /nmap/i,
  /masscan/i,
  /dirbuster/i,
  /gobuster/i,
  /wpscan/i,
  /acunetix/i,
  /nessus/i,
  /scrapy/i,
  /httrack/i,
];

const botProtection = (req, res, next) => {
  const ua = req.get("user-agent") || "";
  const ip = req.ip || req.socket?.remoteAddress || "unknown";

  if (!ua.trim() || BLOCKED_BOT_PATTERNS.some((re) => re.test(ua))) {
    logSecurityEvent("BOT_BLOCKED", { ip, path: req.originalUrl, userAgent: ua || "empty" });
    return res.status(403).json({ error: "Automated requests are not permitted" });
  }

  // Enforce expected Content-Type on state-changing requests with bodies
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    const ct = req.get("content-type") || "";
    const hasBody = Number(req.get("content-length") || 0) > 0;
    if (
      hasBody &&
      !ct.startsWith("application/json") &&
      !ct.startsWith("multipart/form-data") &&
      !ct.startsWith("application/x-www-form-urlencoded")
    ) {
      logSecurityEvent("INVALID_CONTENT_TYPE", { ip, path: req.originalUrl, contentType: ct });
      return res.status(415).json({ error: "Unsupported Content-Type" });
    }
  }

  next();
};

module.exports = { botProtection };
