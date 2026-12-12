const mongoose = require("mongoose");

const privacyPolicyVersionSchema = new mongoose.Schema(
  {
    version: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true, trim: true },
    effectiveDate: { type: Date, required: true },
    summary: { type: String, required: true, trim: true },
    itemizedPurposes: [
      {
        purposeCode: { type: String, required: true },
        title: { type: String, required: true },
        dataCollected: { type: [String], default: [] },
        whyNeeded: { type: String, required: true },
        required: { type: Boolean, default: false },
        retentionSummary: { type: String, required: true },
      },
    ],
    privacyContactEmail: { type: String, required: true, trim: true },
    grievanceOfficerName: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PrivacyPolicyVersion", privacyPolicyVersionSchema);
