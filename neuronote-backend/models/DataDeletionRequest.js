const mongoose = require("mongoose");

const dataDeletionRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    emailMasked: { type: String, required: true },
    reason: { type: String, default: "User requested account erasure", maxlength: 1000 },
    status: {
      type: String,
      enum: [
        "pending_review",
        "workspace_purged_logs_retained",
        "completed_fully_erased",
        "cancelled",
      ],
      default: "workspace_purged_logs_retained",
      index: true,
    },
    requestedAt: { type: Date, default: Date.now },
    workspaceContentPurgedAt: { type: Date, default: null },
    // DPDP Rule 8(3) & Rule 6(1)(e): minimum 1-year (365 days) statutory/security log retention
    retentionRuleApplied: {
      type: String,
      default: "DPDP Rule 8(3) & Rule 6(1)(e) — 365-day statutory/security log retention",
    },
    retentionExpiresAt: { type: Date, required: true, index: true },
    completedAt: { type: Date, default: null },
    auditNotes: [
      {
        note: { type: String, required: true },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("DataDeletionRequest", dataDeletionRequestSchema);
