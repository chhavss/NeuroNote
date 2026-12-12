const crypto = require("crypto");
const User = require("../models/user");
const Note = require("../models/Note");
const Book = require("../models/Book");
const PrivacyPolicyVersion = require("../models/PrivacyPolicyVersion");
const UserConsent = require("../models/UserConsent");
const ConsentHistory = require("../models/ConsentHistory");
const PrivacyRequest = require("../models/PrivacyRequest");
const DataDeletionRequest = require("../models/DataDeletionRequest");
const DataRetentionPolicy = require("../models/DataRetentionPolicy");
const SecurityIncident = require("../models/SecurityIncident");
const BreachNotification = require("../models/BreachNotification");
const AuditLog = require("../models/AuditLog");
const ThirdPartyProcessor = require("../models/ThirdPartyProcessor");
const GuardianVerification = require("../models/GuardianVerification");
const { isValidEmail, isValidObjectId, sanitizeString } = require("../utils/validation");
const { maskEmail, maskIp } = require("../utils/crypto");
const { logSecurityEvent } = require("../utils/logger");
const { serializeNote } = require("./noteController");
const { runRetentionCleanup } = require("../services/retentionService");

function makeId(prefix) {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${datePart}-${rand}`;
}

// GET /api/dpdp/notice — Public itemized DPDP notice, retention policies & processors
const getPrivacyNotice = async (_req, res) => {
  try {
    const [policy, retentionPolicies, processors] = await Promise.all([
      PrivacyPolicyVersion.findOne({ isActive: true }).sort({ effectiveDate: -1 }),
      DataRetentionPolicy.find({ isActive: true }).sort({ retentionDays: 1 }),
      ThirdPartyProcessor.find().sort({ processorKey: 1 }),
    ]);

    res.status(200).json({
      policy,
      retentionPolicies,
      processors,
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to load DPDP Privacy Notice" });
  }
};

// POST /api/dpdp/guardian-verify — Verifiable parental/guardian OTP check (DPDP Rule 10 & 11)
const verifyGuardianConsent = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const { guardianVerificationId, email, otpCode } = req.body;
    if (!otpCode || String(otpCode).trim().length !== 6) {
      return res.status(400).json({ error: "A valid 6-digit verification code is required." });
    }

    let user = null;
    let gv = null;

    if (guardianVerificationId && isValidObjectId(guardianVerificationId)) {
      gv = await GuardianVerification.findById(guardianVerificationId).select("+otpHash");
      if (gv) user = await User.findById(gv.userId);
    } else if (isValidEmail(email)) {
      user = await User.findOne({ email: email.trim().toLowerCase() });
      if (user) {
        gv = await GuardianVerification.findOne({ userId: user._id, verified: false })
          .sort({ createdAt: -1 })
          .select("+otpHash");
      }
    }

    if (!gv || !user) {
      return res.status(404).json({ error: "Pending guardian verification record not found." });
    }
    if (gv.verified) {
      return res.status(200).json({ message: "Guardian consent already verified." });
    }
    if (gv.attempts >= 5) {
      return res.status(429).json({ error: "Maximum OTP attempts exceeded. Request a new code." });
    }

    const ok = gv.verifyOtpCode(otpCode);
    if (!ok) {
      gv.attempts += 1;
      await gv.save();
      logSecurityEvent("DPDP_GUARDIAN_VERIFY_FAILED", {
        category: "consent",
        ip,
        userId: user._id.toString(),
      });
      return res.status(400).json({ error: "Invalid or expired guardian verification code." });
    }

    const now = new Date();
    gv.verified = true;
    gv.verifiedAt = now;
    await gv.save();

    user.guardianVerified = true;
    user.accountStatus = "active";
    await user.save({ validateBeforeSave: false });

    const policyVersion = user.policyVersionAccepted || "2.0-dpdp-2025";
    await UserConsent.updateOne(
      { userId: user._id, purposeCode: "core_account_workspace" },
      {
        $set: {
          granted: true,
          grantedAt: now,
          withdrawnAt: null,
          source: "guardian_verification",
        },
      }
    );

    await ConsentHistory.create({
      userId: user._id,
      purposeCode: "core_account_workspace",
      action: "guardian_verified",
      previousState: false,
      newState: true,
      policyVersion,
      ipMasked: maskIp(ip),
      userAgent: (req.get("user-agent") || "").slice(0, 200),
      recordedAt: now,
    });

    logSecurityEvent("DPDP_GUARDIAN_VERIFIED", {
      category: "consent",
      ip,
      userId: user._id.toString(),
      relationship: gv.relationship,
    });

    res.status(200).json({
      message: "Parent/guardian consent verified. The account is now active (email verification may still apply).",
      accountStatus: user.accountStatus,
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to verify guardian consent" });
  }
};

// GET /api/dpdp/consents — Authenticated user's consents & consent history
const getUserConsents = async (req, res) => {
  try {
    const [consents, history, deletionRequests, activePolicy] = await Promise.all([
      UserConsent.find({ userId: req.user._id }).sort({ purposeCode: 1 }),
      ConsentHistory.find({ userId: req.user._id }).sort({ recordedAt: -1 }).limit(50),
      DataDeletionRequest.find({ userId: req.user._id }).sort({ createdAt: -1 }),
      PrivacyPolicyVersion.findOne({ isActive: true }).sort({ effectiveDate: -1 }),
    ]);

    res.status(200).json({
      consents,
      history,
      deletionRequests,
      activePolicyVersion: activePolicy?.version || "2.0-dpdp-2025",
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to fetch consent preferences" });
  }
};

// PUT /api/dpdp/consents/:purposeCode — Grant or withdraw consent (DPDP Section 6(4))
const updateUserConsent = async (req, res) => {
  const ip = req.ip || "unknown";
  try {
    const { purposeCode } = req.params;
    const allowed = ["core_account_workspace", "security_sms_alerts", "product_analytics"];
    if (!allowed.includes(purposeCode)) {
      return res.status(400).json({ error: "Invalid consent purpose code" });
    }
    if (typeof req.body.granted !== "boolean") {
      return res.status(400).json({ error: "Boolean 'granted' field is required" });
    }

    if (purposeCode === "core_account_workspace" && req.body.granted === false) {
      return res.status(400).json({
        error:
          "Withdrawing core workspace processing consent requires submitting an Account Erasure request so data retention rules are applied safely.",
      });
    }

    const activePolicy = await PrivacyPolicyVersion.findOne({ isActive: true }).sort({ effectiveDate: -1 });
    const policyVersion = activePolicy?.version || "2.0-dpdp-2025";
    const now = new Date();

    let consent = await UserConsent.findOne({ userId: req.user._id, purposeCode });
    const previousState = consent ? consent.granted : null;

    if (!consent) {
      const labelMap = {
        core_account_workspace: "Account Creation & Encrypted Notes Workspace",
        security_sms_alerts: "Optional Phone & SMS Security Alerts",
        product_analytics: "Optional Cookieless Product Analytics (Plausible)",
      };
      consent = new UserConsent({
        userId: req.user._id,
        purposeCode,
        purposeLabel: labelMap[purposeCode],
        policyVersion,
        noticeShownAt: now,
      });
    }

    consent.granted = req.body.granted;
    consent.policyVersion = policyVersion;
    consent.source = "privacy_settings";
    if (req.body.granted) {
      consent.grantedAt = now;
      consent.withdrawnAt = null;
    } else {
      consent.withdrawnAt = now;
    }
    await consent.save();

    await ConsentHistory.create({
      userId: req.user._id,
      purposeCode,
      action: req.body.granted ? "granted" : "withdrawn",
      previousState,
      newState: req.body.granted,
      policyVersion,
      ipMasked: maskIp(ip),
      userAgent: (req.get("user-agent") || "").slice(0, 200),
      recordedAt: now,
    });

    logSecurityEvent("DPDP_CONSENT_UPDATED", {
      category: "consent",
      ip,
      userId: req.user._id.toString(),
      purposeCode,
      granted: req.body.granted,
    });

    res.status(200).json({ consent });
  } catch (_err) {
    res.status(500).json({ error: "Failed to update consent preference" });
  }
};

// GET /api/dpdp/export — Download My Data (Rule 14 data access)
const exportUserData = async (req, res) => {
  try {
    const [notes, books, consents, history, requests] = await Promise.all([
      Note.find({ userId: req.user._id }).select("-attachments.data").sort({ createdAt: -1 }),
      Book.find({ userId: req.user._id }).sort({ createdAt: -1 }),
      UserConsent.find({ userId: req.user._id }),
      ConsentHistory.find({ userId: req.user._id }).sort({ recordedAt: -1 }),
      PrivacyRequest.find({ userId: req.user._id }).sort({ createdAt: -1 }),
    ]);

    logSecurityEvent("DPDP_DATA_EXPORTED", {
      category: "privacy_request",
      ip: req.ip || "unknown",
      userId: req.user._id.toString(),
      noteCount: notes.length,
    });

    res.status(200).json({
      exportedAt: new Date().toISOString(),
      dataPrincipal: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        ageCategory: req.user.ageCategory,
        accountStatus: req.user.accountStatus,
        policyVersionAccepted: req.user.policyVersionAccepted,
        createdAt: req.user.createdAt,
      },
      notes: notes.map(serializeNote),
      books,
      consents,
      consentHistory: history,
      privacyRequests: requests,
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to export personal data" });
  }
};

// POST /api/dpdp/requests — Authenticated user submits rights request or grievance (Rule 14)
const createPrivacyRequest = async (req, res) => {
  try {
    const allowedTypes = [
      "access",
      "correction",
      "update",
      "erasure",
      "consent_withdrawal",
      "grievance",
    ];
    const type = req.body.type;
    const subject = sanitizeString(req.body.subject, 200);
    const details = sanitizeString(req.body.details, 4000);

    if (!allowedTypes.includes(type)) {
      return res.status(400).json({ error: "Invalid privacy request type" });
    }
    if (!subject || !details) {
      return res.status(400).json({ error: "Subject and details are required" });
    }

    const requestId = makeId("PR");
    const doc = await PrivacyRequest.create({
      requestId,
      userId: req.user._id,
      requesterEmail: req.user.email,
      requesterName: req.user.name,
      type,
      subject,
      details,
      status: "submitted",
      auditHistory: [
        {
          status: "submitted",
          note: "Request submitted by authenticated Data Principal.",
          actorId: req.user._id,
        },
      ],
    });

    logSecurityEvent("DPDP_PRIVACY_REQUEST_CREATED", {
      category: "privacy_request",
      ip: req.ip || "unknown",
      userId: req.user._id.toString(),
      targetType: "PrivacyRequest",
      targetId: requestId,
      requestType: type,
    });

    res.status(201).json({ request: doc });
  } catch (_err) {
    res.status(500).json({ error: "Failed to submit privacy request" });
  }
};

// GET /api/dpdp/requests — Authenticated user's privacy & grievance requests
const getUserPrivacyRequests = async (req, res) => {
  try {
    const requests = await PrivacyRequest.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json({ requests });
  } catch (_err) {
    res.status(500).json({ error: "Failed to fetch privacy requests" });
  }
};

// POST /api/dpdp/grievance — Public privacy contact / grievance submission (Rule 9 & Rule 14)
const submitPublicGrievance = async (req, res) => {
  try {
    const name = sanitizeString(req.body.name, 100);
    const rawEmail = req.body.email;
    const type = ["access", "correction", "erasure", "grievance"].includes(req.body.type)
      ? req.body.type
      : "grievance";
    const subject = sanitizeString(req.body.subject, 200);
    const details = sanitizeString(req.body.details, 4000);

    if (!name || !isValidEmail(rawEmail) || !subject || !details) {
      return res.status(400).json({
        error: "Name, valid email, subject, and details are required.",
      });
    }

    const email = rawEmail.trim().toLowerCase();
    const matchedUser = await User.findOne({ email }).select("_id");
    const requestId = makeId("GRV");

    const doc = await PrivacyRequest.create({
      requestId,
      userId: matchedUser?._id || null,
      requesterEmail: email,
      requesterName: name,
      type,
      subject,
      details,
      status: "submitted",
      auditHistory: [
        {
          status: "submitted",
          note: "Submitted via public DPDP Privacy Contact & Grievance form.",
        },
      ],
    });

    logSecurityEvent("DPDP_PUBLIC_GRIEVANCE_SUBMITTED", {
      category: "privacy_request",
      ip: req.ip || "unknown",
      email,
      targetType: "PrivacyRequest",
      targetId: requestId,
    });

    res.status(201).json({
      requestId: doc.requestId,
      status: doc.status,
      createdAt: doc.createdAt,
      message: `Your privacy request (${doc.requestId}) has been logged for review.`,
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to submit grievance" });
  }
};

// GET /api/dpdp/requests/track/:requestId?email=...
const trackPublicPrivacyRequest = async (req, res) => {
  try {
    const requestId = sanitizeString(req.params.requestId, 40);
    const email = req.query.email;
    if (!requestId || !isValidEmail(email)) {
      return res.status(400).json({ error: "Request ID and matching email are required." });
    }

    const doc = await PrivacyRequest.findOne({
      requestId: requestId.toUpperCase(),
      requesterEmail: email.trim().toLowerCase(),
    }).select("requestId type subject status resolutionDetails resolvedAt createdAt updatedAt auditHistory");

    if (!doc) {
      return res.status(404).json({ error: "No matching privacy request found." });
    }

    res.status(200).json({ request: doc });
  } catch (_err) {
    res.status(500).json({ error: "Failed to track request" });
  }
};

// ───────────────────────────────────────────────────────────────
// ADMIN PRIVACY & COMPLIANCE CONTROLLERS (role === "admin" only)
// ───────────────────────────────────────────────────────────────

// GET /api/admin/dpdp/overview
const getAdminDpdpOverview = async (_req, res) => {
  try {
    const [
      activePolicy,
      policyVersions,
      consents,
      consentHistory,
      privacyRequests,
      deletionRequests,
      retentionPolicies,
      incidents,
      breachNotifications,
      processors,
      auditLogs,
    ] = await Promise.all([
      PrivacyPolicyVersion.findOne({ isActive: true }).sort({ effectiveDate: -1 }),
      PrivacyPolicyVersion.find().sort({ effectiveDate: -1 }).limit(10),
      UserConsent.find().populate("userId", "name email accountStatus ageCategory").sort({ updatedAt: -1 }).limit(100),
      ConsentHistory.find().sort({ recordedAt: -1 }).limit(100),
      PrivacyRequest.find().sort({ createdAt: -1 }).limit(100),
      DataDeletionRequest.find().sort({ createdAt: -1 }).limit(100),
      DataRetentionPolicy.find().sort({ retentionDays: 1 }),
      SecurityIncident.find().sort({ detectedAt: -1 }).limit(50),
      BreachNotification.find().sort({ createdAt: -1 }).limit(50),
      ThirdPartyProcessor.find().sort({ processorKey: 1 }),
      AuditLog.find().sort({ createdAt: -1 }).limit(100),
    ]);

    // Mask emails in consent rows so admin views minimize PII exposure
    const maskedConsents = consents.map((c) => {
      const obj = c.toObject();
      if (obj.userId && obj.userId.email) {
        obj.userId.email = maskEmail(obj.userId.email);
      }
      return obj;
    });

    const maskedRequests = privacyRequests.map((r) => {
      const obj = r.toObject();
      obj.requesterEmail = maskEmail(obj.requesterEmail);
      return obj;
    });

    const now = new Date();
    const pendingTasks = [];
    const openRequests = privacyRequests.filter((r) => ["submitted", "in_review"].includes(r.status)).length;
    if (openRequests > 0) {
      pendingTasks.push(`${openRequests} open user privacy/grievance request(s) awaiting review`);
    }
    const openIncidents = incidents.filter((i) => !["resolved", "closed"].includes(i.status)).length;
    if (openIncidents > 0) {
      pendingTasks.push(`${openIncidents} active security incident(s) requiring investigation or 72h Board update`);
    }
    const dueDeletions = deletionRequests.filter(
      (d) => d.status === "workspace_purged_logs_retained" && d.retentionExpiresAt <= now
    ).length;
    if (dueDeletions > 0) {
      pendingTasks.push(`${dueDeletions} expired deletion retention record(s) ready for cleanup job`);
    }

    res.status(200).json({
      activePolicy,
      policyVersions,
      consents: maskedConsents,
      consentHistory,
      privacyRequests: maskedRequests,
      deletionRequests,
      retentionPolicies,
      incidents,
      breachNotifications,
      processors,
      auditLogs,
      pendingTasks,
      realNotificationEnabled:
        process.env.ALLOW_REAL_BREACH_NOTIFICATIONS === "true" && Boolean(process.env.SMTP_HOST),
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to load admin DPDP dashboard" });
  }
};

// PUT /api/admin/dpdp/requests/:requestId
const updatePrivacyRequestAdmin = async (req, res) => {
  try {
    const requestId = sanitizeString(req.params.requestId, 40);
    const { status, resolutionDetails } = req.body;
    if (!["submitted", "in_review", "resolved", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Invalid request status" });
    }

    const doc = await PrivacyRequest.findOne({ requestId });
    if (!doc) return res.status(404).json({ error: "Privacy request not found" });

    doc.status = status;
    if (resolutionDetails !== undefined) {
      doc.resolutionDetails = sanitizeString(resolutionDetails, 2000) || "";
    }
    doc.handledBy = req.user._id;
    if (status === "resolved" || status === "rejected") {
      doc.resolvedAt = new Date();
    }
    doc.auditHistory.push({
      status,
      note: doc.resolutionDetails || `Status updated to ${status}`,
      actorId: req.user._id,
    });
    await doc.save();

    logSecurityEvent("DPDP_ADMIN_REQUEST_UPDATED", {
      category: "admin",
      actorId: req.user._id.toString(),
      targetType: "PrivacyRequest",
      targetId: doc.requestId,
      status,
    });

    res.status(200).json({ request: doc });
  } catch (_err) {
    res.status(500).json({ error: "Failed to update privacy request" });
  }
};

// POST /api/admin/dpdp/incidents — Create security incident + Rule 7 draft notifications
const createSecurityIncident = async (req, res) => {
  try {
    const title = sanitizeString(req.body.title, 200);
    const description = sanitizeString(req.body.description, 5000);
    const severity = ["low", "medium", "high", "critical"].includes(req.body.severity)
      ? req.body.severity
      : "medium";
    const affectedDataCategories = Array.isArray(req.body.affectedDataCategories)
      ? req.body.affectedDataCategories.map((c) => sanitizeString(c, 80)).filter(Boolean)
      : ["account_email"];
    const estimatedAffectedCount = Math.max(0, Number(req.body.estimatedAffectedCount || 0));

    if (!title || !description) {
      return res.status(400).json({ error: "Incident title and description are required." });
    }

    const detectedAt = new Date();
    const board72HourDeadline = new Date(detectedAt.getTime() + 72 * 60 * 60 * 1000);
    const incidentId = makeId("INC");

    const incident = await SecurityIncident.create({
      incidentId,
      title,
      description,
      severity,
      status: "investigating",
      affectedDataCategories,
      estimatedAffectedCount,
      detectedAt,
      board72HourDeadline,
      reportedBy: req.user._id,
      auditTrail: [
        {
          action: "incident_created",
          note: `Incident logged (${severity}). 72-hour Board update deadline: ${board72HourDeadline.toISOString()}`,
          actorId: req.user._id,
          timestamp: detectedAt,
        },
      ],
    });

    // Generate Rule 7 draft notifications (never auto-dispatched without approval + config)
    const drafts = [
      {
        notificationId: makeId("NTF"),
        incidentId: incident._id,
        recipientType: "affected_users",
        subject: `[Draft] Security Notice: ${title}`,
        summaryPayload: `We detected a security incident (${incidentId}) affecting: ${affectedDataCategories.join(", ")}. We are investigating and containing the issue without delay.`,
        mitigationGuidance: "Change your NeuroNote password and monitor account activity.",
        deliveryStatus: "draft",
      },
      {
        notificationId: makeId("NTF"),
        incidentId: incident._id,
        recipientType: "data_protection_board_initial",
        subject: `[Draft] DPDP Rule 7 Initial Breach Intimation — ${incidentId}`,
        summaryPayload: `Initial notice without delay for incident ${incidentId}. Estimated affected principals: ${estimatedAffectedCount}.`,
        deliveryStatus: "draft",
      },
      {
        notificationId: makeId("NTF"),
        incidentId: incident._id,
        recipientType: "data_protection_board_72h_update",
        subject: `[Draft] DPDP Rule 7 72-Hour Detailed Update — ${incidentId}`,
        summaryPayload: `Detailed update due by ${board72HourDeadline.toISOString()} (subject to permitted extension).`,
        deliveryStatus: "draft",
      },
    ];

    const notifications = await BreachNotification.insertMany(drafts);

    logSecurityEvent("DPDP_SECURITY_INCIDENT_CREATED", {
      category: "breach",
      actorId: req.user._id.toString(),
      targetType: "SecurityIncident",
      targetId: incidentId,
      severity,
    });

    res.status(201).json({ incident, notifications });
  } catch (_err) {
    res.status(500).json({ error: "Failed to create security incident" });
  }
};

// PUT /api/admin/dpdp/incidents/:incidentId
const updateSecurityIncident = async (req, res) => {
  try {
    const incidentId = sanitizeString(req.params.incidentId, 40);
    const incident = await SecurityIncident.findOne({ incidentId });
    if (!incident) return res.status(404).json({ error: "Security incident not found" });

    const allowedStatuses = [
      "detected",
      "investigating",
      "contained",
      "notified_initial",
      "board_updated_72h",
      "resolved",
      "closed",
    ];
    if (req.body.status && allowedStatuses.includes(req.body.status)) {
      incident.status = req.body.status;
      if (req.body.status === "contained" && !incident.containedAt) {
        incident.containedAt = new Date();
      }
    }
    if (req.body.rootCause !== undefined) {
      incident.rootCause = sanitizeString(req.body.rootCause, 3000) || "";
    }
    if (req.body.remediationSteps !== undefined) {
      incident.remediationSteps = sanitizeString(req.body.remediationSteps, 3000) || "";
    }
    if (req.body.extensionReason !== undefined) {
      incident.extensionReason = sanitizeString(req.body.extensionReason, 1000) || "";
    }
    if (req.body.extensionRequestedUntil) {
      const extDate = new Date(req.body.extensionRequestedUntil);
      if (!Number.isNaN(extDate.getTime())) {
        incident.extensionRequestedUntil = extDate;
      }
    }

    incident.auditTrail.push({
      action: `status_${incident.status}`,
      note: sanitizeString(req.body.auditNote || `Updated incident status to ${incident.status}`, 500),
      actorId: req.user._id,
      timestamp: new Date(),
    });
    await incident.save();

    logSecurityEvent("DPDP_SECURITY_INCIDENT_UPDATED", {
      category: "breach",
      actorId: req.user._id.toString(),
      targetType: "SecurityIncident",
      targetId: incident.incidentId,
      status: incident.status,
    });

    res.status(200).json({ incident });
  } catch (_err) {
    res.status(500).json({ error: "Failed to update security incident" });
  }
};

// POST /api/admin/dpdp/notifications/:notificationId/approve
const approveBreachNotification = async (req, res) => {
  try {
    const notificationId = sanitizeString(req.params.notificationId, 40);
    const notif = await BreachNotification.findOne({ notificationId });
    if (!notif) return res.status(404).json({ error: "Breach notification draft not found" });

    const now = new Date();
    notif.approvedBy = req.user._id;
    notif.approvedAt = now;

    // Strict safeguard: never send real external breach notifications without authorized config + explicit approval
    const realSendingConfigured =
      process.env.ALLOW_REAL_BREACH_NOTIFICATIONS === "true" && Boolean(process.env.SMTP_HOST);

    if (!realSendingConfigured) {
      notif.deliveryStatus = "dry_run_logged";
    } else if (req.body.dispatch === true) {
      notif.deliveryStatus = "dispatched";
      notif.dispatchedAt = now;
    } else {
      notif.deliveryStatus = "approved_pending_config";
    }
    await notif.save();

    logSecurityEvent("DPDP_BREACH_NOTIFICATION_APPROVED", {
      category: "breach",
      actorId: req.user._id.toString(),
      targetType: "BreachNotification",
      targetId: notif.notificationId,
      deliveryStatus: notif.deliveryStatus,
    });

    res.status(200).json({
      notification: notif,
      message: realSendingConfigured
        ? "Notification approved."
        : "Notification approved in safe dry-run mode (real dispatch disabled until ALLOW_REAL_BREACH_NOTIFICATIONS=true and SMTP_HOST are configured).",
    });
  } catch (_err) {
    res.status(500).json({ error: "Failed to approve breach notification" });
  }
};

// POST /api/admin/dpdp/retention/cleanup
const triggerRetentionCleanup = async (req, res) => {
  try {
    const dryRun = req.body.dryRun !== false;
    const result = await runRetentionCleanup({ dryRun, actorId: req.user._id });
    res.status(200).json(result);
  } catch (_err) {
    res.status(500).json({ error: "Retention cleanup check failed" });
  }
};

// PUT /api/admin/dpdp/processors/:processorKey
const updateThirdPartyProcessor = async (req, res) => {
  try {
    const processorKey = sanitizeString(req.params.processorKey, 80);
    const proc = await ThirdPartyProcessor.findOne({ processorKey });
    if (!proc) return res.status(404).json({ error: "Processor not found" });

    if (typeof req.body.enabled === "boolean") proc.enabled = req.body.enabled;
    if (typeof req.body.crossBorderTransfer === "boolean") {
      proc.crossBorderTransfer = req.body.crossBorderTransfer;
    }
    if (req.body.processingRegion !== undefined) {
      proc.processingRegion = sanitizeString(req.body.processingRegion, 160) || proc.processingRegion;
    }
    await proc.save();

    logSecurityEvent("DPDP_PROCESSOR_UPDATED", {
      category: "processor",
      actorId: req.user._id.toString(),
      targetType: "ThirdPartyProcessor",
      targetId: proc.processorKey,
      enabled: proc.enabled,
    });

    res.status(200).json({ processor: proc });
  } catch (_err) {
    res.status(500).json({ error: "Failed to update processor configuration" });
  }
};

// POST /api/admin/dpdp/policy
const publishPrivacyPolicyVersion = async (req, res) => {
  try {
    const version = sanitizeString(req.body.version, 40);
    const title = sanitizeString(req.body.title, 200);
    const summary = sanitizeString(req.body.summary, 2000);
    if (!version || !title || !summary) {
      return res.status(400).json({ error: "Version, title, and summary are required." });
    }

    const current = await PrivacyPolicyVersion.findOne({ isActive: true }).sort({ effectiveDate: -1 });
    await PrivacyPolicyVersion.updateMany({ isActive: true }, { $set: { isActive: false } });

    const created = await PrivacyPolicyVersion.create({
      version,
      title,
      effectiveDate: new Date(),
      summary,
      itemizedPurposes: current?.itemizedPurposes || [],
      privacyContactEmail:
        sanitizeString(req.body.privacyContactEmail, 254) ||
        current?.privacyContactEmail ||
        "thechhavi13@gmail.com",
      grievanceOfficerName:
        sanitizeString(req.body.grievanceOfficerName, 160) ||
        current?.grievanceOfficerName ||
        "NeuroNote Privacy Desk",
      isActive: true,
      publishedBy: req.user._id,
    });

    logSecurityEvent("DPDP_POLICY_PUBLISHED", {
      category: "admin",
      actorId: req.user._id.toString(),
      targetType: "PrivacyPolicyVersion",
      targetId: created.version,
    });

    res.status(201).json({ policy: created });
  } catch (_err) {
    res.status(400).json({ error: "Failed to publish privacy policy version (ensure version is unique)." });
  }
};

module.exports = {
  getPrivacyNotice,
  verifyGuardianConsent,
  getUserConsents,
  updateUserConsent,
  exportUserData,
  createPrivacyRequest,
  getUserPrivacyRequests,
  submitPublicGrievance,
  trackPublicPrivacyRequest,
  getAdminDpdpOverview,
  updatePrivacyRequestAdmin,
  createSecurityIncident,
  updateSecurityIncident,
  approveBreachNotification,
  triggerRetentionCleanup,
  updateThirdPartyProcessor,
  publishPrivacyPolicyVersion,
};
