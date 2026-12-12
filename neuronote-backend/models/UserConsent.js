const mongoose = require("mongoose");

const userConsentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    purposeCode: {
      type: String,
      required: true,
      enum: ["core_account_workspace", "security_sms_alerts", "product_analytics"],
    },
    purposeLabel: { type: String, required: true },
    granted: { type: Boolean, required: true, default: false },
    policyVersion: { type: String, required: true },
    noticeShownAt: { type: Date, required: true, default: Date.now },
    grantedAt: { type: Date, default: null },
    withdrawnAt: { type: Date, default: null },
    source: {
      type: String,
      enum: ["signup", "privacy_settings", "cookie_banner", "guardian_verification"],
      default: "signup",
    },
  },
  { timestamps: true }
);

userConsentSchema.index({ userId: 1, purposeCode: 1 }, { unique: true });

module.exports = mongoose.model("UserConsent", userConsentSchema);
