const mongoose = require("mongoose");

const consentHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    purposeCode: { type: String, required: true },
    action: {
      type: String,
      enum: ["granted", "withdrawn", "updated", "guardian_verified"],
      required: true,
    },
    previousState: { type: Boolean, default: null },
    newState: { type: Boolean, required: true },
    policyVersion: { type: String, required: true },
    ipMasked: { type: String, default: "unknown" },
    userAgent: { type: String, default: "" },
    recordedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("ConsentHistory", consentHistorySchema);
