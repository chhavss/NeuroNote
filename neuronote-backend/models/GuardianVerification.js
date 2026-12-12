const mongoose = require("mongoose");
const crypto = require("crypto");

const guardianVerificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    guardianName: { type: String, required: true, trim: true, maxlength: 100 },
    guardianEmail: { type: String, required: true, trim: true, lowercase: true },
    relationship: {
      type: String,
      enum: ["parent", "lawful_guardian"],
      required: true,
    },
    verificationMethod: {
      type: String,
      enum: ["email_otp_token", "digilocker_pending_integration"],
      default: "email_otp_token",
    },
    otpHash: { type: String, select: false },
    expiresAt: { type: Date, required: true },
    verified: { type: Boolean, default: false },
    verifiedAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

guardianVerificationSchema.methods.issueOtpCode = function () {
  // 6-digit numeric OTP hashed with SHA-256 (never stored in plaintext)
  const code = String(crypto.randomInt(100000, 999999));
  this.otpHash = crypto.createHash("sha256").update(code).digest("hex");
  this.expiresAt = new Date(Date.now() + 30 * 60 * 1000);
  this.attempts = 0;
  return code;
};

guardianVerificationSchema.methods.verifyOtpCode = function (rawCode) {
  if (!this.otpHash || !rawCode) return false;
  if (this.expiresAt < new Date()) return false;
  const candidateHash = crypto.createHash("sha256").update(String(rawCode).trim()).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(this.otpHash), Buffer.from(candidateHash));
};

module.exports = mongoose.model("GuardianVerification", guardianVerificationSchema);
