const fs = require("fs");
const path = require("path");

const LOG_DIR = path.join(__dirname, "..", "logs");
const LOG_FILE = path.join(LOG_DIR, "security.log");

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

// Track recent suspicious 401/403/404 bursts per IP in memory
const anomalyTracker = new Map();
const ANOMALY_WINDOW_MS = 5 * 60 * 1000;
const ANOMALY_THRESHOLD = 20;

const logSecurityEvent = (event, details = {}) => {
  const entry = {
    timestamp: new Date().toISOString(),
    event,
    ...details,
  };
  const line = JSON.stringify(entry);
  if (process.env.NODE_ENV !== "test") {
    console.log(`[SECURITY] ${line}`);
  }
  fs.appendFile(LOG_FILE, line + "\n", (err) => {
    if (err) console.error("Failed to write security log:", err.message);
  });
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

module.exports = { logSecurityEvent, securityAuditMiddleware };
