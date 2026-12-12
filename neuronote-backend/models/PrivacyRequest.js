const mongoose = require("mongoose");

const privacyRequestSchema = new mongoose.Schema(
  {
    requestId: { type: String, required: true, unique: true, index: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    requesterEmail: { type: String, required: true, trim: true, lowercase: true },
    requesterName: { type: String, default: "", trim: true },
    type: {
      type: String,
      required: true,
      enum: [
        "access",
        "correction",
        "update",
        "erasure",
        "consent_withdrawal",
        "grievance",
      ],
    },
    subject: { type: String, required: true, trim: true, maxlength: 200 },
    details: { type: String, required: true, trim: true, maxlength: 4000 },
    status: {
      type: String,
      enum: ["submitted", "in_review", "resolved", "rejected"],
      default: "submitted",
      index: true,
    },
    resolutionDetails: { type: String, default: "", trim: true, maxlength: 2000 },
    resolvedAt: { type: Date, default: null },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    auditHistory: [
      {
        status: { type: String, required: true },
        note: { type: String, default: "" },
        actorId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("PrivacyRequest", privacyRequestSchema);
