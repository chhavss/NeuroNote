const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ["security", "consent", "privacy_request", "retention", "breach", "admin", "processor"],
      default: "security",
      index: true,
    },
    action: { type: String, required: true, index: true },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    targetType: { type: String, default: null },
    targetId: { type: String, default: null },
    ipMasked: { type: String, default: "unknown" },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    retentionRule: { type: String, default: "Rule 6(1)(e) / Rule 8(3)" },
    retentionExpiresAt: { type: Date, required: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);
