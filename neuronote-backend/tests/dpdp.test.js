const test = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_key_with_more_than_thirty_two_chars_12345";
process.env.DATA_ENCRYPTION_KEY = "test_data_encryption_key_32_bytes_plus_xyz";

const User = require("../models/user");
const Note = require("../models/Note");
const Book = require("../models/Book");
const UserConsent = require("../models/UserConsent");
const ConsentHistory = require("../models/ConsentHistory");
const PrivacyPolicyVersion = require("../models/PrivacyPolicyVersion");
const PrivacyRequest = require("../models/PrivacyRequest");
const DataDeletionRequest = require("../models/DataDeletionRequest");
const SecurityIncident = require("../models/SecurityIncident");
const BreachNotification = require("../models/BreachNotification");
const AuditLog = require("../models/AuditLog");
const ContactMessage = require("../models/ContactMessage");
const GuardianVerification = require("../models/GuardianVerification");

const { encryptText, decryptText, maskEmail, maskIp } = require("../utils/crypto");
const { sanitizeLogDetails } = require("../utils/logger");
const { authorize } = require("../middleware/authMiddleware");
const authController = require("../controllers/authController");
const dpdpController = require("../controllers/dpdpController");
const { serializeNote } = require("../controllers/noteController");
const { initiateAccountErasure, runRetentionCleanup } = require("../services/retentionService");

function makeRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test("1. AES-256-GCM encryption at rest protects note content and maintains legacy readability", () => {
  const secretNote = "Sensitive personal medical & tax reminder";
  const cipher = encryptText(secretNote);
  assert.ok(cipher.startsWith("enc:v1:"));
  assert.notEqual(cipher, secretNote);
  assert.equal(decryptText(cipher), secretNote);
  assert.equal(decryptText("Legacy plaintext note"), "Legacy plaintext note");

  const serialized = serializeNote({
    _id: "n1",
    title: "Test",
    content: cipher,
    attachments: [{ _id: "a1", filename: "doc.pdf", mimetype: "application/pdf", data: "secret-blob" }],
  });
  assert.equal(serialized.content, secretNote);
  assert.equal(serialized.attachments[0].data, undefined);
});

test("2. Audit log sanitization masks PII emails/IPs and strips secrets", () => {
  const safe = sanitizeLogDetails({
    email: "chhavi.user@example.com",
    ip: "192.168.14.22",
    password: "PlaintextPassword123!",
    token: "raw-jwt-token",
  });
  assert.equal(safe.email, "ch***@example.com");
  assert.equal(safe.ip, "192.168.x.x");
  assert.equal(safe.password, undefined);
  assert.equal(safe.token, undefined);
  assert.equal(maskEmail("ab@cd.in"), "ab***@cd.in");
  assert.equal(maskIp("2001:0db8:85a3:0000:0000:8a2e:0370:7334"), "2001:0db8:85a3:xxxx");
});

test("3. Explicit consent required on signup (cannot register without consentCore === true)", async () => {
  const req = {
    ip: "127.0.0.1",
    body: {
      name: "Ananya",
      email: "ananya@example.com",
      password: "Password123!",
      ageCategory: "adult_18_plus",
      consentCore: false,
    },
    get: () => "test-agent",
  };
  const res = makeRes();
  await authController.register(req, res);
  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /Explicit consent/i);
});

test("4. Children's data safeguard: minor_under_18 requires guardian details & verifiable OTP (not checkbox)", async (t) => {
  const reqMissingGuardian = {
    ip: "127.0.0.1",
    body: {
      name: "Kid User",
      email: "kid@example.com",
      password: "Password123!",
      ageCategory: "minor_under_18",
      consentCore: true,
    },
    get: () => "test-agent",
  };
  const res1 = makeRes();
  await authController.register(reqMissingGuardian, res1);
  assert.equal(res1.statusCode, 400);
  assert.match(res1.body.error, /guardian/i);

  // Test GuardianVerification OTP issuance and verification
  const gv = new GuardianVerification({
    userId: "507f1f77bcf86cd799439011",
    guardianName: "Parent Name",
    guardianEmail: "parent@example.com",
    relationship: "parent",
    expiresAt: new Date(Date.now() + 100000),
  });
  const code = gv.issueOtpCode();
  assert.equal(code.length, 6);
  assert.equal(gv.verifyOtpCode("000000"), false);
  assert.equal(gv.verifyOtpCode(code), true);
});

test("5. Consent withdrawal updates consent state and appends ConsentHistory", async (t) => {
  const savedConsent = {
    userId: "507f1f77bcf86cd799439011",
    purposeCode: "product_analytics",
    granted: true,
    save: async function () { return this; },
  };
  const historyRows = [];

  t.mock.method(PrivacyPolicyVersion, "findOne", () => ({
    sort: async () => ({ version: "2.0-dpdp-2025" }),
  }));
  t.mock.method(UserConsent, "findOne", async () => savedConsent);
  t.mock.method(ConsentHistory, "create", async (doc) => {
    historyRows.push(doc);
    return doc;
  });

  const req = {
    ip: "10.0.0.5",
    user: { _id: "507f1f77bcf86cd799439011" },
    params: { purposeCode: "product_analytics" },
    body: { granted: false },
    get: () => "jest-ua",
  };
  const res = makeRes();
  await dpdpController.updateUserConsent(req, res);

  assert.equal(res.statusCode, 200);
  assert.equal(savedConsent.granted, false);
  assert.ok(savedConsent.withdrawnAt instanceof Date);
  assert.equal(historyRows.length, 1);
  assert.equal(historyRows[0].action, "withdrawn");
  assert.equal(historyRows[0].previousState, true);
  assert.equal(historyRows[0].newState, false);
});

test("6. Unauthorized (non-admin) users are blocked from privacy admin routes with 403", () => {
  const adminOnly = authorize("admin");
  const req = {
    ip: "127.0.0.1",
    originalUrl: "/api/admin/dpdp/overview",
    user: { _id: "507f1f77bcf86cd799439011", role: "user" },
  };
  const res = makeRes();
  let nextCalled = false;
  adminOnly(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.match(res.body.error, /Forbidden/i);
});

test("7. Users can submit tracked DPDP privacy requests", async (t) => {
  let createdDoc = null;
  t.mock.method(PrivacyRequest, "create", async (doc) => {
    createdDoc = doc;
    return doc;
  });

  const req = {
    ip: "127.0.0.1",
    user: { _id: "507f1f77bcf86cd799439011", email: "user@example.com", name: "Riya" },
    body: {
      type: "access",
      subject: "Copy of stored metadata",
      details: "Please share confirmation of my stored consents.",
    },
  };
  const res = makeRes();
  await dpdpController.createPrivacyRequest(req, res);

  assert.equal(res.statusCode, 201);
  assert.ok(createdDoc.requestId.startsWith("PR-"));
  assert.equal(createdDoc.status, "submitted");
  assert.equal(createdDoc.auditHistory.length, 1);
});

test("8. Account deletion follows Rule 8(3) & Rule 6(1)(e) 1-year retention before final purge", async (t) => {
  const fakeUser = {
    _id: "507f1f77bcf86cd799439099",
    name: "Vikram",
    email: "vikram@example.com",
    accountStatus: "active",
    save: async function () { return this; },
  };

  let createdDelReq = null;
  t.mock.method(DataDeletionRequest, "findOne", async () => null);
  t.mock.method(Note, "deleteMany", async () => ({ deletedCount: 3 }));
  t.mock.method(Book, "deleteMany", async () => ({ deletedCount: 1 }));
  t.mock.method(UserConsent, "updateMany", async () => ({ modifiedCount: 2 }));
  t.mock.method(DataDeletionRequest, "create", async (doc) => {
    createdDelReq = doc;
    return doc;
  });

  const delReq = await initiateAccountErasure(fakeUser, { reason: "Closing account" });
  assert.equal(fakeUser.accountStatus, "pending_erasure");
  assert.equal(fakeUser.name, "Erased User");
  assert.ok(fakeUser.email.endsWith("@redacted.local"));
  assert.equal(delReq.status, "workspace_purged_logs_retained");
  assert.ok(createdDelReq.retentionExpiresAt.getTime() > Date.now() + 360 * 24 * 60 * 60 * 1000);

  // Test scheduled cleanup skips active retention records and purges only expired ones
  t.mock.method(DataDeletionRequest, "find", async () => []);
  t.mock.method(AuditLog, "countDocuments", async () => 2);
  t.mock.method(ContactMessage, "countDocuments", async () => 1);
  t.mock.method(AuditLog, "deleteMany", async () => ({ deletedCount: 2 }));
  t.mock.method(ContactMessage, "deleteMany", async () => ({ deletedCount: 1 }));

  const cleanupResult = await runRetentionCleanup({ dryRun: false });
  assert.equal(cleanupResult.purgedAuditLogs, 2);
  assert.equal(cleanupResult.purgedContacts, 1);
});

test("9. Breach incidents create 72-hour Board deadline & draft notifications never auto-dispatch", async (t) => {
  let createdIncident = null;
  let insertedDrafts = [];
  t.mock.method(SecurityIncident, "create", async (doc) => {
    createdIncident = doc;
    return { ...doc, _id: "inc-obj-1" };
  });
  t.mock.method(BreachNotification, "insertMany", async (docs) => {
    insertedDrafts = docs;
    return docs;
  });

  const req = {
    user: { _id: "507f1f77bcf86cd799439001" },
    body: {
      title: "Suspicious unauthorized token export",
      description: "Detected anomalous export endpoint access.",
      severity: "high",
      affectedDataCategories: ["email", "audit_logs"],
      estimatedAffectedCount: 12,
    },
  };
  const res = makeRes();
  await dpdpController.createSecurityIncident(req, res);

  assert.equal(res.statusCode, 201);
  assert.ok(createdIncident.incidentId.startsWith("INC-"));
  const diffHours = (createdIncident.board72HourDeadline - createdIncident.detectedAt) / (1000 * 60 * 60);
  assert.equal(Math.round(diffHours), 72);
  assert.equal(insertedDrafts.length, 3);
  assert.ok(insertedDrafts.every((d) => d.deliveryStatus === "draft"));

  // Approving without ALLOW_REAL_BREACH_NOTIFICATIONS=true stays in dry_run_logged
  delete process.env.ALLOW_REAL_BREACH_NOTIFICATIONS;
  const mockNotif = {
    notificationId: "NTF-1",
    deliveryStatus: "draft",
    save: async function () { return this; },
  };
  t.mock.method(BreachNotification, "findOne", async () => mockNotif);

  const approveRes = makeRes();
  await dpdpController.approveBreachNotification(
    { user: { _id: "admin-1" }, params: { notificationId: "NTF-1" }, body: { dispatch: true } },
    approveRes
  );
  assert.equal(approveRes.statusCode, 200);
  assert.equal(mockNotif.deliveryStatus, "dry_run_logged");
});
