// server.js
const dotenv = require("dotenv");
dotenv.config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const multer = require("multer");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const noteRoutes = require("./routes/noteRoutes");
const bookRoutes = require("./routes/bookRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const contactRoutes = require("./routes/contactRoutes");
const dpdpRoutes = require("./routes/dpdpRoutes");
const { protect } = require("./middleware/authMiddleware");
const { ensureDpdpDefaults } = require("./services/dpdpSeedService");
const { runRetentionCleanup } = require("./services/retentionService");
const { sanitizeRequest } = require("./utils/validation");
const { securityAuditMiddleware, logSecurityEvent } = require("./utils/logger");
const { botProtection } = require("./middleware/botProtection");

// Fail fast if critical environment variables are missing or weak
if (!process.env.MONGO_URI) {
  console.error("FATAL: MONGO_URI environment variable is not set.");
  process.exit(1);
}
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error("FATAL: JWT_SECRET must be set and at least 32 characters long.");
  process.exit(1);
}

const isProduction = process.env.NODE_ENV === "production";
const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
connectDB();

mongoose.connection.once("open", async () => {
  try {
    await ensureDpdpDefaults();
    if (process.env.NODE_ENV !== "test") {
      const retentionTimer = setInterval(() => {
        runRetentionCleanup({ dryRun: false }).catch((err) => {
          console.error("Retention cleanup error:", err.message);
        });
      }, 12 * 60 * 60 * 1000);
      retentionTimer.unref();
    }
  } catch (err) {
    console.error("DPDP seed initialization failed:", err.message);
  }
});

// Enforce HTTPS in production for non-localhost deployments
app.use((req, res, next) => {
  const host = (req.hostname || "").toLowerCase();
  const isLocalHost = host === "localhost" || host === "127.0.0.1";
  const isHttps = req.secure || req.headers["x-forwarded-proto"] === "https";

  if (isProduction && process.env.ENFORCE_HTTPS !== "false" && !isLocalHost && !isHttps) {
    logSecurityEvent("INSECURE_HTTP_REDIRECT", { ip: req.ip, host, path: req.originalUrl });
    return res.redirect(308, `https://${req.headers.host}${req.originalUrl}`);
  }
  next();
});

// Security headers
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "blob:", "data:"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
      },
    },
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
  })
);

// Restrictive CORS allowlist
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 600,
  })
);

// Security audit logging & bot protection
app.use(securityAuditMiddleware);
app.use("/api", botProtection);

// Granular rate limiters for abuse protection
const makeLimiter = (windowMs, max, errorMsg) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logSecurityEvent("RATE_LIMIT_EXCEEDED", {
        ip: req.ip,
        path: req.originalUrl,
        method: req.method,
      });
      res.status(429).json({ error: errorMsg });
    },
  });

const apiLimiter = makeLimiter(15 * 60 * 1000, 150, "Too many requests, please try again later.");
const loginLimiter = makeLimiter(15 * 60 * 1000, 10, "Too many login attempts, please try again later.");
const registerLimiter = makeLimiter(60 * 60 * 1000, 5, "Too many accounts created from this IP, please try again later.");
const recoveryLimiter = makeLimiter(15 * 60 * 1000, 5, "Too many verification/reset requests, please try again later.");
const aiLimiter = makeLimiter(60 * 60 * 1000, 20, "AI generation rate limit exceeded, please try again later.");
const contactLimiter = makeLimiter(60 * 60 * 1000, 10, "Too many contact messages sent. Please email thechhavi13@gmail.com directly.");
const dpdpPublicLimiter = makeLimiter(60 * 60 * 1000, 20, "Too many privacy requests from this IP. Please try again later.");

app.use("/api", apiLimiter);
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth/register", registerLimiter);
app.use("/api/auth/forgot-password", recoveryLimiter);
app.use("/api/auth/reset-password", recoveryLimiter);
app.use("/api/auth/resend-verification", recoveryLimiter);
app.use("/api/ai", aiLimiter);
app.use("/api/contact", contactLimiter);
app.use("/api/dpdp/grievance", dpdpPublicLimiter);
app.use("/api/dpdp/guardian-verify", dpdpPublicLimiter);

// Body parsing with size limits + strict input/query sanitization
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(sanitizeRequest);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/notes", protect, noteRoutes);
app.use("/api/books", protect, bookRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/dpdp", dpdpRoutes);

app.get("/", (_req, res) => {
  res.json({ message: "NeuroNote API is running" });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// Production-safe error handler
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: err.message });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "CORS policy: origin not allowed" });
  }
  if (
    err.message &&
    (err.message.startsWith("Unsupported file type") ||
      err.message.startsWith("Uploaded file"))
  ) {
    return res.status(400).json({ error: err.message });
  }

  if (!isProduction) {
    console.error(err.stack);
  } else {
    console.error(`[ERROR] ${err.name || "Error"}: ${err.message}`);
  }

  res.status(err.status || 500).json({
    error: isProduction ? "Internal Server Error" : err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ NeuroNote server running on http://localhost:${PORT} (${isProduction ? "production" : "development"})`);
});
