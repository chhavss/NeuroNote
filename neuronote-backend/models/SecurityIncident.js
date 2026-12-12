const mongoose = require("mongoose");

const securityIncidentSchema = new mongoose.Schema(
  {
    incidentId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 200 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    severity: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
      index: true,
    },
    status: {
      type: String,
      enum: [
        "detected",
        "investigating",
        "contained",
        "notified_initial",
        "board_updated_72h",
        "resolved",
        "closed",
      ],
      default: "detected",
      index: true,
    },
    affectedDataCategories: { type: [String], default: [] },
    affectedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    estimatedAffectedCount: { type: Number, default: 0, min: 0 },
    detectedAt: { type: Date, required: true, default: Date.now },
    occurredAt: { type: Date, default: null },
    containedAt: { type: Date, default: null },
    // DPDP Rule 7: initial notice without delay + detailed Board update within 72 hours
    board72HourDeadline: { type: Date, required: true },
    extensionRequestedUntil: { type: Date, default: null },
    extensionReason: { type: String, default: "", maxlength: 1000 },
    rootCause: { type: String, default: "", maxlength: 3000 },
    remediationSteps: { type: String, default: "", maxlength: 3000 },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    auditTrail: [
      {
        action: { type: String, required: true },
        note: { type: String, default: "" },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("SecurityIncident", securityIncidentSchema);
