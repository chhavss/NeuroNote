const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/user");
const PrivacyPolicyVersion = require("../models/PrivacyPolicyVersion");
const UserConsent = require("../models/UserConsent");
const ConsentHistory = require("../models/ConsentHistory");
const GuardianVerification = require("../models/GuardianVerification");
const { isString, isValidEmail, sanitizeString } = require("../utils/validation");
const { logSecurityEvent } = require("../utils/logger");
const { maskEmail, maskIp } = require("../utils/crypto");
const { initiateAccountErasure } = require("../services/retentionService");

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

const generateToken = (user) =>
  jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  });

const validatePassword = (password) => {
  if (!isString(password)) return "Invalid password format";
  if (password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 72) return "Password cannot exceed 72 characters";
  return null;
};

// POST /api/auth/register
const register = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const cleanName = sanitizeString(req.body.name, 100);
    const rawEmail = req.body.email;
    const password = req.body.password;
    const ageCategory = req.body.ageCategory;
    const consentCore = req.body.consentCore === true;
    const consentSms = req.body.consentSms === true;
    const consentAnalytics = req.body.consentAnalytics === true;

    if (!cleanName) return res.status(400).json({ error: "Name is required" });
    if (!isValidEmail(rawEmail)) return res.status(400).json({ error: "Valid email is required" });
    const pwErr = validatePassword(password);
    if (pwErr) return res.status(400).json({ error: pwErr });

    if (!["adult_18_plus", "minor_under_18"].includes(ageCategory)) {
      return res.status(400).json({
        error: "Please specify your age category (18+ or under 18) for DPDP Rule 10 safeguards.",
      });
    }

    if (!consentCore) {
      return res.status(400).json({
        error: "Explicit consent for core account and workspace processing is required.",
      });
    }

    const isMinor = ageCategory === "minor_under_18";
    let guardianName = null;
    let guardianEmail = null;
    let guardianRelationship = null;

    if (isMinor) {
      guardianName = sanitizeString(req.body.guardianName, 100);
      guardianEmail = req.body.guardianEmail;
      guardianRelationship = req.body.guardianRelationship;
      if (!guardianName) {
        return res.status(400).json({
          error: "Parent or lawful guardian name is required for users under 18 (DPDP Rule 10).",
        });
      }
      if (!isValidEmail(guardianEmail)) {
        return res.status(400).json({
          error: "Valid parent or lawful guardian email is required for verifiable consent.",
        });
      }
      if (!["parent", "lawful_guardian"].includes(guardianRelationship)) {
        return res.status(400).json({
          error: "Guardian relationship must be 'parent' or 'lawful_guardian'.",
        });
      }
    }

    const email = rawEmail.trim().toLowerCase();
    const exists = await User.findOne({ email });
    if (exists) {
      logSecurityEvent("AUTH_REGISTER_DUPLICATE", { ip, email });
      return res.status(400).json({ error: "Email already in use" });
    }

    const activePolicy = await PrivacyPolicyVersion.findOne({ isActive: true }).sort({ effectiveDate: -1 });
    const policyVersion = activePolicy?.version || "2.0-dpdp-2025";

    const user = new User({
      name: cleanName,
      email,
      password,
      role: "user",
      isVerified: false,
      ageCategory,
      accountStatus: isMinor ? "pending_guardian_verification" : "active",
      guardianVerified: !isMinor,
      guardianEmailMasked: isMinor ? maskEmail(guardianEmail.trim().toLowerCase()) : null,
      policyVersionAccepted: policyVersion,
    });

    const verificationToken = user.createEmailVerificationToken();
    await user.save();

    const now = new Date();
    const consentRows = [
      {
        purposeCode: "core_account_workspace",
        purposeLabel: "Account Creation & Encrypted Notes Workspace",
        granted: !isMinor, // For minors, core processing stays pending until guardian OTP verification
      },
      {
        purposeCode: "security_sms_alerts",
        purposeLabel: "Optional Phone & SMS Security Alerts",
        granted: isMinor ? false : consentSms,
      },
      {
        purposeCode: "product_analytics",
        purposeLabel: "Optional Cookieless Product Analytics (Plausible)",
        granted: isMinor ? false : consentAnalytics,
      },
    ];

    const userAgent = (req.get("user-agent") || "").slice(0, 200);
    for (const row of consentRows) {
      await UserConsent.create({
        userId: user._id,
        purposeCode: row.purposeCode,
        purposeLabel: row.purposeLabel,
        granted: row.granted,
        policyVersion,
        noticeShownAt: now,
        grantedAt: row.granted ? now : null,
        source: "signup",
      });

      if (row.granted) {
        await ConsentHistory.create({
          userId: user._id,
          purposeCode: row.purposeCode,
          action: "granted",
          previousState: null,
          newState: true,
          policyVersion,
          ipMasked: maskIp(ip),
          userAgent,
          recordedAt: now,
        });
      }
    }

    let guardianVerificationId = null;
    if (isMinor) {
      const gv = new GuardianVerification({
        userId: user._id,
        guardianName,
        guardianEmail: guardianEmail.trim().toLowerCase(),
        relationship: guardianRelationship,
        verificationMethod: "email_otp_token",
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      });
      gv.issueOtpCode();
      await gv.save();
      guardianVerificationId = gv._id;

      logSecurityEvent("DPDP_GUARDIAN_VERIFICATION_INITIATED", {
        category: "consent",
        ip,
        userId: user._id.toString(),
        guardianEmail: guardianEmail.trim().toLowerCase(),
      });
    }

    logSecurityEvent("AUTH_REGISTER_SUCCESS", {
      ip,
      userId: user._id.toString(),
      email: user.email,
      ageCategory,
      policyVersion,
      verificationIssued: Boolean(verificationToken),
    });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      accountStatus: user.accountStatus,
      ageCategory: user.ageCategory,
      requiresGuardianConsent: isMinor,
      guardianVerificationId,
      guardianEmailMasked: user.guardianEmailMasked,
      isVerified: user.isVerified,
      policyVersion,
      message: isMinor
        ? "Account created in pending status. Verifiable parent/guardian OTP confirmation is required before processing begins."
        : "Account created with recorded DPDP consent. Please verify your email before logging in.",
    });
  } catch (_error) {
    res.status(400).json({ error: "Registration failed" });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const rawEmail = req.body.email;
    const password = req.body.password;

    if (!isValidEmail(rawEmail) || !isString(password) || password.length === 0) {
      logSecurityEvent("AUTH_LOGIN_INVALID_INPUT", { ip });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const email = rawEmail.trim().toLowerCase();
    const user = await User.findOne({ email }).select("+password +failedLoginAttempts +lockUntil");
    if (!user) {
      logSecurityEvent("AUTH_LOGIN_FAILED", { ip, email, reason: "user_not_found" });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (user.accountStatus === "pending_erasure" || user.accountStatus === "erased") {
      return res.status(403).json({
        error: "This account is pending erasure under DPDP retention controls and cannot be accessed.",
      });
    }

    if (user.lockUntil && user.lockUntil > new Date()) {
      logSecurityEvent("AUTH_LOGIN_LOCKED_OUT", { ip, userId: user._id.toString(), email });
      return res.status(423).json({
        error: "Account temporarily locked due to repeated failed attempts. Try again later.",
      });
    }

    const match = await user.matchPassword(password);
    if (!match) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
        user.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        logSecurityEvent("AUTH_ACCOUNT_LOCKED", { ip, userId: user._id.toString(), email });
      } else {
        logSecurityEvent("AUTH_LOGIN_FAILED", { ip, userId: user._id.toString(), email, reason: "bad_password" });
      }
      await user.save({ validateBeforeSave: false });
      return res.status(401).json({ error: "Invalid email or password" });
    }

    if (user.accountStatus === "pending_guardian_verification") {
      return res.status(403).json({
        error: "Parent or lawful guardian verification is still pending (DPDP Rule 10).",
        requiresGuardianConsent: true,
        guardianEmailMasked: user.guardianEmailMasked,
      });
    }

    if (process.env.REQUIRE_EMAIL_VERIFICATION !== "false" && !user.isVerified) {
      logSecurityEvent("AUTH_LOGIN_UNVERIFIED", { ip, userId: user._id.toString(), email });
      return res.status(403).json({
        error: "Please verify your email address before logging in.",
        requiresVerification: true,
      });
    }

    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save({ validateBeforeSave: false });

    logSecurityEvent("AUTH_LOGIN_SUCCESS", { ip, userId: user._id.toString(), email });

    res.status(200).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      accountStatus: user.accountStatus,
      ageCategory: user.ageCategory,
      isVerified: user.isVerified,
      token: generateToken(user),
    });
  } catch (_error) {
    res.status(500).json({ error: "Login failed" });
  }
};

// GET /api/auth/me
const getMe = async (req, res) => {
  res.status(200).json({
    _id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
    accountStatus: req.user.accountStatus,
    ageCategory: req.user.ageCategory,
    guardianVerified: req.user.guardianVerified,
    policyVersionAccepted: req.user.policyVersionAccepted,
    isVerified: req.user.isVerified,
    createdAt: req.user.createdAt,
  });
};

// GET /api/auth/verify-email/:token
const verifyEmail = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const rawToken = req.params.token;
    if (!isString(rawToken) || rawToken.length < 32) {
      return res.status(400).json({ error: "Invalid verification token" });
    }

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    }).select("+emailVerificationTokenHash +emailVerificationExpires");

    if (!user) {
      logSecurityEvent("AUTH_VERIFY_EMAIL_FAILED", { ip });
      return res.status(400).json({ error: "Verification token is invalid or expired" });
    }

    user.isVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    logSecurityEvent("AUTH_VERIFY_EMAIL_SUCCESS", { ip, userId: user._id.toString() });
    res.status(200).json({ message: "Email verified successfully. You can now log in." });
  } catch (_err) {
    res.status(400).json({ error: "Email verification failed" });
  }
};

// POST /api/auth/resend-verification
const resendVerification = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const rawEmail = req.body.email;
    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({ error: "Valid email is required" });
    }

    const email = rawEmail.trim().toLowerCase();
    const user = await User.findOne({ email });
    if (user && !user.isVerified) {
      user.createEmailVerificationToken();
      await user.save({ validateBeforeSave: false });
      logSecurityEvent("AUTH_RESEND_VERIFICATION", { ip, userId: user._id.toString() });
    }

    res.status(200).json({
      message: "If an unverified account exists for that email, a verification link has been sent.",
    });
  } catch (_err) {
    res.status(500).json({ error: "Could not process request" });
  }
};

// POST /api/auth/forgot-password
const forgotPassword = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const rawEmail = req.body.email;
    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({ error: "Valid email is required" });
    }

    const email = rawEmail.trim().toLowerCase();
    const user = await User.findOne({ email });
    if (user) {
      user.createPasswordResetToken();
      await user.save({ validateBeforeSave: false });
      logSecurityEvent("AUTH_PASSWORD_RESET_REQUESTED", { ip, userId: user._id.toString() });
    }

    res.status(200).json({
      message: "If an account exists for that email, a password reset link (valid for 15 minutes) has been sent.",
    });
  } catch (_err) {
    res.status(500).json({ error: "Could not process password reset request" });
  }
};

// POST /api/auth/reset-password/:token
const resetPassword = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const rawToken = req.params.token;
    const newPassword = req.body.password;
    if (!isString(rawToken) || rawToken.length < 32) {
      return res.status(400).json({ error: "Invalid reset token" });
    }
    const pwErr = validatePassword(newPassword);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    }).select("+passwordResetTokenHash +passwordResetExpires");

    if (!user) {
      logSecurityEvent("AUTH_PASSWORD_RESET_FAILED", { ip });
      return res.status(400).json({ error: "Password reset token is invalid or expired" });
    }

    user.password = newPassword;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    user.failedLoginAttempts = 0;
    user.lockUntil = null;
    await user.save();

    logSecurityEvent("AUTH_PASSWORD_RESET_SUCCESS", { ip, userId: user._id.toString() });
    res.status(200).json({ message: "Password has been reset successfully." });
  } catch (_err) {
    res.status(400).json({ error: "Could not reset password" });
  }
};

// PUT /api/auth/profile
const updateProfile = async (req, res) => {
  try {
    const cleanName = sanitizeString(req.body.name, 100);
    const rawEmail = req.body.email;

    if (!cleanName) return res.status(400).json({ error: "Name is required" });
    if (!isValidEmail(rawEmail)) return res.status(400).json({ error: "Valid email is required" });

    const email = rawEmail.trim().toLowerCase();
    const conflict = await User.findOne({ email, _id: { $ne: req.user._id } });
    if (conflict) return res.status(400).json({ error: "Email already in use" });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: cleanName, email },
      { new: true, runValidators: true }
    ).select("-password");

    if (!user) return res.status(404).json({ error: "User not found" });
    logSecurityEvent("USER_PROFILE_UPDATED", {
      category: "privacy_request",
      userId: user._id.toString(),
    });
    res.json(user);
  } catch (_err) {
    res.status(400).json({ error: "Could not update profile" });
  }
};

// PUT /api/auth/password
const changePassword = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const { oldPassword, newPassword } = req.body;
    if (!isString(oldPassword) || !oldPassword) {
      return res.status(400).json({ error: "Current password is required" });
    }
    const pwErr = validatePassword(newPassword);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const user = await User.findById(req.user._id).select("+password");
    if (!user) return res.status(404).json({ error: "User not found" });

    const match = await user.matchPassword(oldPassword);
    if (!match) {
      logSecurityEvent("AUTH_CHANGE_PASSWORD_FAILED", { ip, userId: user._id.toString() });
      return res.status(401).json({ error: "Current password is incorrect" });
    }

    user.password = newPassword;
    await user.save();
    logSecurityEvent("AUTH_CHANGE_PASSWORD_SUCCESS", { ip, userId: user._id.toString() });
    res.json({ message: "Password updated" });
  } catch (_err) {
    res.status(400).json({ error: "Could not update password" });
  }
};

// DELETE /api/auth/account — DPDP-compliant retention & erasure workflow
const deleteAccount = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const reason = sanitizeString(req.body?.reason || "User requested account erasure", 1000);
    const deletionRequest = await initiateAccountErasure(req.user, {
      reason,
      actorId: req.user._id,
      ip,
    });

    res.json({
      message:
        "Workspace notes and books purged. Account pseudonymized and access revoked; statutory & security audit records retained for 1 year under DPDP Rule 8(3) and Rule 6(1)(e).",
      deletionRequest: {
        requestId: deletionRequest.requestId,
        status: deletionRequest.status,
        retentionExpiresAt: deletionRequest.retentionExpiresAt,
      },
    });
  } catch (_err) {
    res.status(500).json({ error: "Could not process account erasure" });
  }
};

module.exports = {
  register,
  login,
  getMe,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  updateProfile,
  changePassword,
  deleteAccount,
};
