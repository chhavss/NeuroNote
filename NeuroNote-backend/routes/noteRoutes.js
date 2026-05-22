const express = require("express");
const router  = express.Router();

const {
  getNotes, getNoteById, getAttachment,
  createNote, updateNote, deleteNote,
  uploadMiddleware,
} = require("../controllers/noteController");

router.route("/").get(getNotes).post(uploadMiddleware, createNote);
router.route("/:id").get(getNoteById).put(uploadMiddleware, updateNote).delete(deleteNote);
router.get("/:id/attachments/:attachmentId", getAttachment);

module.exports = router;