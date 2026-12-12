const express = require("express");
const ContactMessage = require("../models/ContactMessage");
const { isValidEmail, sanitizeString } = require("../utils/validation");
const { logSecurityEvent } = require("../utils/logger");

const router = express.Router();

const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "thechhavi13@gmail.com";

// POST /api/contact — public contact/support route
router.post("/", async (req, res) => {
  try {
    const name = sanitizeString(req.body.name, 100);
    const rawEmail = req.body.email;
    const subject = sanitizeString(req.body.subject || "General Inquiry", 160) || "General Inquiry";
    const message = sanitizeString(req.body.message, 4000);

    if (!name) {
      return res.status(400).json({ error: "Please enter your name." });
    }
    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (!message || message.length < 10) {
      return res.status(400).json({ error: "Message must be at least 10 characters." });
    }

    const email = rawEmail.trim().toLowerCase();
    const saved = await ContactMessage.create({
      name,
      email,
      subject,
      message,
      ip: req.ip || "unknown",
    });

    logSecurityEvent("CONTACT_MESSAGE_RECEIVED", {
      id: saved._id.toString(),
      email,
      subject,
      supportEmail: SUPPORT_EMAIL,
    });

    return res.status(201).json({
      success: true,
      id: saved._id,
      supportEmail: SUPPORT_EMAIL,
      message: `Thank you! Your message has been received and routed to ${SUPPORT_EMAIL}.`,
    });
  } catch (_err) {
    return res.status(500).json({ error: "Failed to submit contact message. Please email thechhavi13@gmail.com directly." });
  }
});

module.exports = router;
