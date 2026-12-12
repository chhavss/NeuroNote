const crypto = require("crypto");
const User = require("../models/user");
const Note = require("../models/Note");
const Book = require("../models/Book");
const UserConsent = require("../models/UserConsent");
const ConsentHistory = require("../models/ConsentHistory");
const GuardianVerification = require("../models/GuardianVerification");
const DataDeletionRequest = require("../models/DataDeletionRequest");
const AuditLog = require("../models/AuditLog");
const ContactMessage = require("../models/ContactMessage");
const { maskEmail } = require("../utils/crypto");
const { logSecurityEvent } = require("../utils/logger");

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

function makeDeletionRequestId() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `DEL-${datePart}-${rand}`;
}

/**
 * DPDP Rule 8(3) & Rule 6(1)(e) compliant erasure:
 * 1. Immediately deletes active workspace Notes & Books (purpose ended) and revokes sessions.
 * 2. Pseudonymizes active User profile & preserves deletion/audit/consent records for 365 days.
 * 3. Schedules full purge after retentionExpiresAt rather than indiscriminate immediate deletion.
 */
async function initiateAccountErasure(user, { reason = "User requested account erasure", actorId = null, ip = "unknown" } = {}) {
  const now = new Date();
  const retentionExpiresAt = new Date(now.getTime() + ONE_YEAR_MS);
  const emailMasked = maskEmail(user.email);

  const existingOpen = await DataDeletionRequest.findOne({
    userId: user._id,
    status: { $in: ["pending_review", "workspace_purged_logs_retained"] },
  });
  if (existingOpen) {
    return existingOpen;
  }

  const deletedNotes = await Note.deleteMany({ userId: user._id });
  const deletedBooks = await Book.deleteMany({ userId: user._id });

  // Pseudonymize active profile and revoke all issued JWT tokens
  user.name = "Erased User";
  user.email = `erased-${user._id.toString()}@redacted.local`;
  user.accountStatus = "pending_erasure";
  user.deletionScheduledAt = now;
  user.retentionExpiresAt = retentionExpiresAt;
  user.passwordChangedAt = now;
  await user.save({ validateBeforeSave: false });

  // Withdraw all active consents
  await UserConsent.updateMany(
    { userId: user._id, granted: true },
    { $set: { granted: false, withdrawnAt: now } }
  );

  const deletionRequest = await DataDeletionRequest.create({
    requestId: makeDeletionRequestId(),
    userId: user._id,
    emailMasked,
    reason,
    status: "workspace_purged_logs_retained",
    requestedAt: now,
    workspaceContentPurgedAt: now,
    retentionExpiresAt,
    auditNotes: [
      {
        note: `Purged ${deletedNotes.deletedCount || 0} notes and ${deletedBooks.deletedCount || 0} books. Retained pseudonymized audit/deletion record for 365 days per DPDP Rule 8(3) & Rule 6(1)(e).`,
        actorId: actorId || user._id,
        timestamp: now,
      },
    ],
  });

  logSecurityEvent("DPDP_ERASURE_INITIATED", {
    category: "retention",
    ip,
    userId: user._id.toString(),
    targetType: "DataDeletionRequest",
    targetId: deletionRequest.requestId,
    notesPurged: deletedNotes.deletedCount || 0,
    booksPurged: deletedBooks.deletedCount || 0,
    retentionExpiresAt: retentionExpiresAt.toISOString(),
  });

  return deletionRequest;
}

/**
 * Scheduled / admin-triggered cleanup job.
 * Only purges records whose retentionExpiresAt has passed.
 */
async function runRetentionCleanup({ dryRun = false, actorId = null } = {}) {
  const now = new Date();
  const expiredDeletions = await DataDeletionRequest.find({
    status: "workspace_purged_logs_retained",
    retentionExpiresAt: { $lte: now },
  });

  const expiredAuditCount = await AuditLog.countDocuments({
    retentionExpiresAt: { $lte: now },
  });
  const expiredContactCount = await ContactMessage.countDocuments({
    retentionExpiresAt: { $lte: now },
  });

  let finalizedUsers = 0;
  let purgedAuditLogs = 0;
  let purgedContacts = 0;

  if (!dryRun) {
    for (const reqDoc of expiredDeletions) {
      await UserConsent.deleteMany({ userId: reqDoc.userId });
      await ConsentHistory.deleteMany({ userId: reqDoc.userId });
      await GuardianVerification.deleteMany({ userId: reqDoc.userId });
      await User.findByIdAndDelete(reqDoc.userId);

      reqDoc.status = "completed_fully_erased";
      reqDoc.completedAt = now;
      reqDoc.auditNotes.push({
        note: "1-year retention period expired; finalized permanent account & consent purge.",
        actorId,
        timestamp: now,
      });
      await reqDoc.save();
      finalizedUsers += 1;
    }

    const auditRes = await AuditLog.deleteMany({ retentionExpiresAt: { $lte: now } });
    const contactRes = await ContactMessage.deleteMany({ retentionExpiresAt: { $lte: now } });
    purgedAuditLogs = auditRes.deletedCount || 0;
    purgedContacts = contactRes.deletedCount || 0;

    logSecurityEvent("DPDP_RETENTION_CLEANUP_EXECUTED", {
      category: "retention",
      actorId: actorId ? actorId.toString() : "scheduler",
      finalizedUsers,
      purgedAuditLogs,
      purgedContacts,
    });
  }

  return {
    dryRun,
    checkedAt: now.toISOString(),
    eligibleAccountDeletions: expiredDeletions.length,
    eligibleAuditLogs: expiredAuditCount,
    eligibleContactMessages: expiredContactCount,
    finalizedUsers,
    purgedAuditLogs,
    purgedContacts,
  };
}

module.exports = {
  initiateAccountErasure,
  runRetentionCleanup,
  ONE_YEAR_MS,
};
