const mongoose = require("mongoose");

const dataRetentionPolicySchema = new mongoose.Schema(
  {
    dataCategory: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    purpose: { type: String, required: true },
    legalBasis: { type: String, required: true },
    dpdpRuleReference: { type: String, required: true },
    retentionDays: { type: Number, required: true, min: 1 },
    postExpiryAction: {
      type: String,
      enum: ["hard_delete", "anonymize", "archive_legal_hold"],
      default: "hard_delete",
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("DataRetentionPolicy", dataRetentionPolicySchema);
