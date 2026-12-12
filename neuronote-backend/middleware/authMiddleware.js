const jwt = require("jsonwebtoken");
const User = require("../models/user");
const { isValidObjectId } = require("../utils/validation");
const { logSecurityEvent } = require("../utils/logger");

const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const ip = req.ip || req.socket?.remoteAddress || "unknown";

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Not authorised — no token" });
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (!decoded || !isValidObjectId(decoded.id)) {
      logSecurityEvent("AUTH_INVALID_TOKEN_PAYLOAD", { ip, path: req.originalUrl });
      return res.status(401).json({ error: "Not authorised — invalid token" });
    }

    const user = await User.findById(decoded.id).select("+passwordChangedAt -password");
    if (!user) {
      return res.status(401).json({ error: "Not authorised — user not found" });
    }

    if (user.accountStatus === "pending_erasure" || user.accountStatus === "erased") {
      return res.status(401).json({ error: "Account is scheduled for erasure and access has been revoked." });
    }

    if (user.accountStatus === "pending_guardian_verification") {
      return res.status(403).json({
        error: "Verifiable parental or guardian consent is required before accessing this account.",
        requiresGuardianConsent: true,
      });
    }

    if (user.changedPasswordAfter(decoded.iat)) {
      logSecurityEvent("AUTH_STALE_TOKEN_REJECTED", {
        ip,
        userId: user._id.toString(),
        path: req.originalUrl,
      });
      return res.status(401).json({ error: "Session expired after password change. Please log in again." });
    }

    req.user = user;
    next();
  } catch (_error) {
    logSecurityEvent("AUTH_TOKEN_VERIFICATION_FAILED", { ip, path: req.originalUrl });
    res.status(401).json({ error: "Not authorised — invalid or expired token" });
  }
};

/**
 * Role-based access control middleware.
 */
const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    logSecurityEvent("RBAC_FORBIDDEN", {
      ip: req.ip || "unknown",
      userId: req.user?._id?.toString() || null,
      role: req.user?.role || null,
      path: req.originalUrl,
    });
    return res.status(403).json({ error: "Forbidden — insufficient permissions" });
  }
  next();
};

module.exports = { protect, authorize };
