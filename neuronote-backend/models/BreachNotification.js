const mongoose = require("mongoose");

const breachNotificationSchema = new mongoose.Schema(
  {
    notificationId: { type: String, required: true, unique: true, index: true },
    incidentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SecurityIncident",
      required: true,
      index: true,
    },
    recipientType: {
      type: String,
      enum: ["affected_users", "data_protection_board_initial", "data_protection_board_72h_update"],
      required: true,
    },
    subject: { type: String, required: true, maxlength: 240 },
    summaryPayload: { type: String, required: true, maxlength: 5000 },
    mitigationGuidance: { type: String, default: "", maxlength: 2000 },
    deliveryStatus: {
      type: String,
      enum: ["draft", "approved_pending_config", "dry_run_logged", "dispatched", "failed"],
      default: "draft",
    },
    requiresAuthorizedApproval: { type: Boolean, default: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BreachNotification", breachNotificationSchema);
