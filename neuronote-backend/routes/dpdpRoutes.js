const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  getPrivacyNotice,
  verifyGuardianConsent,
  getUserConsents,
  updateUserConsent,
  exportUserData,
  createPrivacyRequest,
  getUserPrivacyRequests,
  submitPublicGrievance,
  trackPublicPrivacyRequest,
} = require("../controllers/dpdpController");

const router = express.Router();

// Public DPDP routes
router.get("/notice", getPrivacyNotice);
router.post("/guardian-verify", verifyGuardianConsent);
router.post("/grievance", submitPublicGrievance);
router.get("/requests/track/:requestId", trackPublicPrivacyRequest);

// Authenticated Data Principal routes
router.get("/consents", protect, getUserConsents);
router.put("/consents/:purposeCode", protect, updateUserConsent);
router.get("/export", protect, exportUserData);
router.get("/requests", protect, getUserPrivacyRequests);
router.post("/requests", protect, createPrivacyRequest);

module.exports = router;
