const express = require("express");
const router = express.Router();
const User = require("../models/user");
const Note = require("../models/Note");
const Book = require("../models/Book");
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  getAdminDpdpOverview,
  updatePrivacyRequestAdmin,
  createSecurityIncident,
  updateSecurityIncident,
  approveBreachNotification,
  triggerRetentionCleanup,
  updateThirdPartyProcessor,
  publishPrivacyPolicyVersion,
} = require("../controllers/dpdpController");

// All admin routes require authentication AND admin role
router.use(protect, authorize("admin"));

// GET /api/admin/stats
router.get("/stats", async (_req, res) => {
  try {
    const [users, notes, books] = await Promise.all([
      User.countDocuments(),
      Note.countDocuments(),
      Book.countDocuments(),
    ]);
    res.status(200).json({ users, notes, books });
  } catch (_err) {
    res.status(500).json({ error: "Failed to fetch admin stats" });
  }
});

// GET /api/admin/users
router.get("/users", async (_req, res) => {
  try {
    const users = await User.find().select("-password").sort({ createdAt: -1 });
    res.status(200).json(users);
  } catch (_err) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

// Admin DPDP Privacy, Retention, Breach & Accountability Dashboard routes
router.get("/dpdp/overview", getAdminDpdpOverview);
router.post("/dpdp/policy", publishPrivacyPolicyVersion);
router.put("/dpdp/requests/:requestId", updatePrivacyRequestAdmin);
router.post("/dpdp/incidents", createSecurityIncident);
router.put("/dpdp/incidents/:incidentId", updateSecurityIncident);
router.post("/dpdp/notifications/:notificationId/approve", approveBreachNotification);
router.post("/dpdp/retention/cleanup", triggerRetentionCleanup);
router.put("/dpdp/processors/:processorKey", updateThirdPartyProcessor);

module.exports = router;
