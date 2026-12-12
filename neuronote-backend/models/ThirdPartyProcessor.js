const mongoose = require("mongoose");

const thirdPartyProcessorSchema = new mongoose.Schema(
  {
    processorKey: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ["database", "analytics", "cloud_hosting", "fonts_cdn", "email_smtp", "ai_llm", "auth"],
      required: true,
    },
    purpose: { type: String, required: true },
    dataTransmitted: { type: [String], default: [] },
    processingRegion: { type: String, required: true },
    crossBorderTransfer: { type: Boolean, default: false },
    safeguards: { type: String, required: true },
    requiresUserConsent: { type: Boolean, default: false },
    enabled: { type: Boolean, default: true },
    dpdpRuleReference: { type: String, default: "Rule 15 & Rule 6(1)(d)" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ThirdPartyProcessor", thirdPartyProcessorSchema);
