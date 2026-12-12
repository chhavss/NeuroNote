const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const { maskEmail, maskIp } = require("./crypto");

const LOG_DIR = path.join(__dirname, "..", "logs");
const LOG_FILE = path.join(LOG_DIR, "security.log");

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

// Track recent suspicious 401/403/404 bursts per IP in memory
const anomalyTracker = new Map();
const ANOMALY_WINDOW_MS = 5 * 60 * 1000;
const ANOMALY_THRESHOLD = 20;
const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function sanitizeLogDetails(details = {}) {
  const safe = { ...details };
  if (safe.email) safe.email = maskEmail(safe.email);
  if (safe.ip) safe.ip = maskIp(safe.ip);
  delete safe.password;
  delete safe.token;
  delete safe.jwt;
  return safe;
}

const logSecurityEvent = (event, details = {}) => {
  const safeDetails = sanitizeLogDetails(details);
  const now = new Date();
  const entry = {
    timestamp: now.toISOString(),
    event,
    retentionRule: "DPDP_RULE_6_1_E_1YR",
    retentionExpiresAt: new Date(now.getTime() + ONE_YEAR_MS).toISOString(),
    ...safeDetails,
  };
  const line = JSON.stringify(entry);
  if (process.env.NODE_ENV !== "test") {
    console.log(`[SECURITY] ${line}`);
  }
  fs.appendFile(LOG_FILE, line + "\n", (err) => {
    if (err) console.error("Failed to write security log:", err.message);
  });

  // Persist structured AuditLog when MongoDB is connected
  if (mongoose.connection && mongoose.connection.readyState === 1) {
    try {
      const AuditLog = require("../models/AuditLog");
      AuditLog.create({
        category: safeDetails.category || "security",
        action: event,
        actorId: safeDetails.actorId || safeDetails.userId || null,
        targetType: safeDetails.targetType || null,
        targetId: safeDetails.targetId || null,
        ipMasked: safeDetails.ip || "unknown",
        metadata: safeDetails,
        retentionRule: "Rule 6(1)(e) / Rule 8(3)",
        retentionExpiresAt: new Date(now.getTime() + ONE_YEAR_MS),
      }).catch(() => {});
    } catch {
      // Never crash request flow on async audit write
    }
  }
};

const trackSuspiciousTraffic = (ip, statusCode, pathName) => {
  if (![401, 403, 404, 429].includes(statusCode)) return;
  const now = Date.now();
  const record = anomalyTracker.get(ip) || { count: 0, start: now };
  if (now - record.start > ANOMALY_WINDOW_MS) {
    record.count = 1;
    record.start = now;
  } else {
    record.count += 1;
  }
  anomalyTracker.set(ip, record);

  if (record.count === ANOMALY_THRESHOLD) {
    logSecurityEvent("UNUSUAL_TRAFFIC_BURST", {
      ip,
      count: record.count,
      windowSeconds: ANOMALY_WINDOW_MS / 1000,
      lastStatus: statusCode,
      lastPath: pathName,
    });
  }
};

const securityAuditMiddleware = (req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const status = res.statusCode;
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    trackSuspiciousTraffic(ip, status, req.originalUrl);

    if (status >= 400) {
      logSecurityEvent(status >= 500 ? "API_SERVER_ERROR" : "API_CLIENT_ERROR", {
        ip,
        method: req.method,
        path: req.originalUrl,
        status,
        durationMs: Date.now() - start,
        userId: req.user?._id?.toString() || null,
        userAgent: req.get("user-agent") || "missing",
      });
    }
  });
  next();
};

module.exports = { logSecurityEvent, securityAuditMiddleware, sanitizeLogDetails };
