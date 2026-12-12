const PrivacyPolicyVersion = require("../models/PrivacyPolicyVersion");
const DataRetentionPolicy = require("../models/DataRetentionPolicy");
const ThirdPartyProcessor = require("../models/ThirdPartyProcessor");

const DEFAULT_PRIVACY_EMAIL = process.env.PRIVACY_CONTACT_EMAIL || process.env.SUPPORT_EMAIL || "thechhavi13@gmail.com";
const DEFAULT_GRIEVANCE_OFFICER = process.env.GRIEVANCE_OFFICER_NAME || "NeuroNote Privacy & Grievance Desk (Chhavi)";

const DEFAULT_POLICY_DATA = {
  version: "2.0-dpdp-2025",
  title: "NeuroNote DPDP Privacy Notice & Data Protection Policy",
  effectiveDate: new Date("2026-12-12T00:00:00.000Z"),
  summary:
    "Itemized notice of personal data collected, processing purposes, 1-year statutory/security log retention under DPDP Rules 6(1)(e) and 8(3), user rights, children's safeguards, and third-party processors.",
  itemizedPurposes: [
    {
      purposeCode: "core_account_workspace",
      title: "Account Creation & Encrypted Notes Workspace",
      dataCollected: ["Name", "Email address", "Hashed password", "Notes, Books, and uploaded attachments"],
      whyNeeded: "To authenticate you, verify your account, and store/display your private workspace content.",
      required: true,
      retentionSummary: "Notes/Books purged upon account erasure; account/audit logs retained 1 year under Rule 8(3) & Rule 6(1)(e).",
    },
    {
      purposeCode: "security_sms_alerts",
      title: "Optional Phone & SMS Security Alerts",
      dataCollected: ["Opt-in preference (phone number only if separately provided later)"],
      whyNeeded: "To send optional security alerts or two-step verification notifications.",
      required: false,
      retentionSummary: "Retained until withdrawn or account erasure + 1 year consent audit log.",
    },
    {
      purposeCode: "product_analytics",
      title: "Optional Cookieless Product Analytics (Plausible)",
      dataCollected: ["Page URL path", "Form submission event name (no advertising cookies or PII)"],
      whyNeeded: "To measure aggregate feature usage and page performance when explicitly accepted.",
      required: false,
      retentionSummary: "Only active when consented; can be withdrawn anytime via Cookie Preferences.",
    },
  ],
  privacyContactEmail: DEFAULT_PRIVACY_EMAIL,
  grievanceOfficerName: DEFAULT_GRIEVANCE_OFFICER,
  isActive: true,
};

const DEFAULT_RETENTION_POLICIES = [
  {
    dataCategory: "workspace_notes_and_attachments",
    description: "User-created notes, Books, and encrypted file attachments",
    purpose: "Private personal workspace storage and retrieval",
    legalBasis: "Explicit consent (DPDP Act Section 6)",
    dpdpRuleReference: "Rule 8(1)-(2) — Purpose limitation & erasure when purpose ends",
    retentionDays: 1,
    postExpiryAction: "hard_delete",
  },
  {
    dataCategory: "security_and_traffic_logs",
    description: "Security audit logs, failed login tracking, and masked IP access records",
    purpose: "Abuse prevention, intrusion detection, and forensic traceability",
    legalBasis: "Reasonable security safeguards & statutory compliance",
    dpdpRuleReference: "Rule 6(1)(e) & Rule 8(3) — Minimum 1-year (365 days) security & processing log retention",
    retentionDays: 365,
    postExpiryAction: "hard_delete",
  },
  {
    dataCategory: "account_lifecycle_and_consent_records",
    description: "Pseudonymized account erasure metadata, consent history, and rights request logs",
    purpose: "Demonstrating verifiable consent, withdrawal, and statutory accountability",
    legalBasis: "Legal obligation & Seventh Schedule / Rule 8(3)",
    dpdpRuleReference: "Rule 8(3) — 1-year retention prior to final purge",
    retentionDays: 365,
    postExpiryAction: "hard_delete",
  },
  {
    dataCategory: "contact_and_grievance_messages",
    description: "Support inquiries and DPDP grievance submissions",
    purpose: "Resolving user support requests and privacy grievances",
    legalBasis: "User-initiated request & Rule 14 grievance redressal",
    dpdpRuleReference: "Rule 14 & Rule 8(3) — 365-day resolution & audit retention",
    retentionDays: 365,
    postExpiryAction: "hard_delete",
  },
];

const DEFAULT_PROCESSORS = [
  {
    processorKey: "mongodb_database",
    name: "MongoDB Database",
    category: "database",
    purpose: "Persistent storage of accounts, AES-256-GCM encrypted notes, Books, consents, and audit records",
    dataTransmitted: ["Name", "Email", "Hashed password", "Encrypted notes/attachments", "Consent & audit logs"],
    processingRegion: process.env.DB_PROCESSING_REGION || "Configurable (India / Self-Hosted / Cloud Atlas)",
    crossBorderTransfer: process.env.DB_CROSS_BORDER === "true",
    safeguards: "TLS transport encryption, credentialed access, AES-256-GCM field encryption",
    requiresUserConsent: false,
    enabled: true,
    dpdpRuleReference: "Rule 6 & Rule 15",
  },
  {
    processorKey: "plausible_analytics",
    name: "Plausible Analytics",
    category: "analytics",
    purpose: "Privacy-first aggregate page view and form submission metrics",
    dataTransmitted: ["Page path", "Event name (Form Submit)", "Browser user-agent metadata"],
    processingRegion: "EU (European Union)",
    crossBorderTransfer: true,
    safeguards: "Cookieless, no cross-site identifiers, strictly gated behind explicit Accept consent",
    requiresUserConsent: true,
    enabled: process.env.ENABLE_PLAUSIBLE_ANALYTICS !== "false",
    dpdpRuleReference: "Rule 3, Rule 15 & Section 6 Consent",
  },
  {
    processorKey: "google_fonts",
    name: "Google Fonts CDN",
    category: "fonts_cdn",
    purpose: "Delivering Syne and DM Sans display typography",
    dataTransmitted: ["HTTP request headers", "IP address during font stylesheet fetch"],
    processingRegion: "Global CDN (US/Edge)",
    crossBorderTransfer: true,
    safeguards: "Minimal metadata only; no cookies or account identifiers transmitted",
    requiresUserConsent: false,
    enabled: true,
    dpdpRuleReference: "Rule 3 & Rule 15",
  },
  {
    processorKey: "email_smtp_service",
    name: "Transactional Email Provider (Optional)",
    category: "email_smtp",
    purpose: "Sending email verification, password reset, and authorized breach notifications",
    dataTransmitted: ["Recipient email address", "Verification/notification content"],
    processingRegion: process.env.SMTP_REGION || "Not Configured (Local/Dry-Run Mode)",
    crossBorderTransfer: process.env.SMTP_CROSS_BORDER === "true",
    safeguards: "Disabled unless SMTP configuration and admin approval are enabled",
    requiresUserConsent: false,
    enabled: Boolean(process.env.SMTP_HOST),
    dpdpRuleReference: "Rule 6, Rule 7 & Rule 15",
  },
  {
    processorKey: "ai_llm_provider",
    name: "External AI / LLM API",
    category: "ai_llm",
    purpose: "Reserved future feature — no user data is currently sent to any AI/LLM provider",
    dataTransmitted: [],
    processingRegion: "None (Disabled)",
    crossBorderTransfer: false,
    safeguards: "No integration active; user notes never leave the primary database",
    requiresUserConsent: true,
    enabled: false,
    dpdpRuleReference: "Rule 3 & Rule 15",
  },
];

async function ensureDpdpDefaults() {
  const existingPolicy = await PrivacyPolicyVersion.findOne({ version: DEFAULT_POLICY_DATA.version });
  if (!existingPolicy) {
    await PrivacyPolicyVersion.create(DEFAULT_POLICY_DATA);
  }

  for (const policy of DEFAULT_RETENTION_POLICIES) {
    await DataRetentionPolicy.updateOne(
      { dataCategory: policy.dataCategory },
      { $setOnInsert: policy },
      { upsert: true }
    );
  }

  for (const proc of DEFAULT_PROCESSORS) {
    await ThirdPartyProcessor.updateOne(
      { processorKey: proc.processorKey },
      { $setOnInsert: proc },
      { upsert: true }
    );
  }
}

module.exports = {
  ensureDpdpDefaults,
  DEFAULT_PRIVACY_EMAIL,
  DEFAULT_GRIEVANCE_OFFICER,
};
