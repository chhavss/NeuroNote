const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/user");
const Note = require("../models/Note");
const Book = require("../models/Book");
const { isString, isValidEmail, sanitizeString } = require("../utils/validation");
const { logSecurityEvent } = require("../utils/logger");

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

// Generate a signed JWT with short-lived session expiration (default 1d)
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

    if (!cleanName) return res.status(400).json({ error: "Name is required" });
    if (!isValidEmail(rawEmail)) return res.status(400).json({ error: "Valid email is required" });
    const pwErr = validatePassword(password);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const email = rawEmail.trim().toLowerCase();
    const exists = await User.findOne({ email });
    if (exists) {
      logSecurityEvent("AUTH_REGISTER_DUPLICATE", { ip, email });
      return res.status(400).json({ error: "Email already in use" });
    }

    const user = new User({
      name: cleanName,
      email,
      password,
      role: "user",
      isVerified: false,
    });

    const verificationToken = user.createEmailVerificationToken();
    await user.save();

    // Never expose raw verification tokens in API responses or production logs
    logSecurityEvent("AUTH_REGISTER_SUCCESS", {
      ip,
      userId: user._id.toString(),
      email: user.email,
      verificationIssued: Boolean(verificationToken),
    });

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified,
      message: "Account created. Please verify your email before logging in.",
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
      isVerified: user.isVerified,
      token: generateToken(user),
    });
  } catch (_error) {
    res.status(500).json({ error: "Login failed" });
  }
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

    // Always return generic success to prevent user enumeration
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

    // Generic response prevents email enumeration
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

// DELETE /api/auth/account
const deleteAccount = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    await Note.deleteMany({ userId: req.user._id });
    await Book.deleteMany({ userId: req.user._id });
    await User.findByIdAndDelete(req.user._id);
    logSecurityEvent("AUTH_ACCOUNT_DELETED", { ip, userId: req.user._id.toString() });
    res.json({ message: "Account deleted" });
  } catch (_err) {
    res.status(500).json({ error: "Could not delete account" });
  }
};

module.exports = {
  register,
  login,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  updateProfile,
  changePassword,
  deleteAccount,
};
