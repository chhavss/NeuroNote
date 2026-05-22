const Note   = require("../models/Note");
const multer = require("multer");

const ALLOWED_MIME = [
  "image/jpeg", "image/png", "image/gif", "image/webp",
  "application/pdf",
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error(`Unsupported file type: ${file.mimetype}`));
  },
});

const uploadMiddleware = upload.array("attachments", 5);

const filesToAttachments = (files = []) =>
  files.map(f => ({
    filename: f.originalname,
    mimetype: f.mimetype,
    data:     f.buffer.toString("base64"),
    size:     f.size,
  }));

const getNotes = async (req, res) => {
  try {
    const notes = await Note
      .find({ userId: req.user._id })
      .select("-attachments.data")
      .sort({ createdAt: -1 });
    res.status(200).json(notes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getNoteById = async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.status(200).json(note);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const getAttachment = async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) return res.status(404).json({ error: "Note not found" });

    const att = note.attachments.id(req.params.attachmentId);
    if (!att) return res.status(404).json({ error: "Attachment not found" });

    const buf = Buffer.from(att.data, "base64");
    res.set("Content-Type", att.mimetype);
    res.set("Content-Disposition", `inline; filename="${att.filename}"`);
    res.set("Content-Length", buf.length);
    res.send(buf);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const createNote = async (req, res) => {
  try {
    const { title, content, tags, isPinned, bookId } = req.body;
    const attachments = filesToAttachments(req.files);
    const note = await Note.create({
      title, content,
      tags: tags ? JSON.parse(tags) : [],
      isPinned: isPinned === "true",
      bookId: bookId || null,
      userId: req.user._id,
      attachments,
    });
    // Return without base64 data
    const safe = note.toObject();
    safe.attachments = safe.attachments.map(({ data, ...rest }) => rest);
    res.status(201).json(safe);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const updateNote = async (req, res) => {
  try {
    const note = await Note.findById(req.params.id);
    if (!note) return res.status(404).json({ error: "Note not found" });

    const { title, content, tags, isPinned, bookId, deleteAttachments } = req.body;
    if (title !== undefined)    note.title    = title;
    if (content !== undefined)  note.content  = content;
    if (tags !== undefined)     note.tags     = JSON.parse(tags);
    if (isPinned !== undefined) note.isPinned = isPinned === "true" || isPinned === true;
    if (bookId !== undefined)   note.bookId   = bookId || null;

    if (deleteAttachments) {
      const toDelete = JSON.parse(deleteAttachments);
      if (Array.isArray(toDelete)) {
        note.attachments = note.attachments.filter(att => !toDelete.includes(att._id.toString()));
      }
    }

    if (req.files && req.files.length > 0) {
      note.attachments.push(...filesToAttachments(req.files));
    }

    await note.save();
    const safe = note.toObject();
    safe.attachments = safe.attachments.map(({ data, ...rest }) => rest);
    res.status(200).json(safe);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const deleteNote = async (req, res) => {
  try {
    const note = await Note.findByIdAndDelete(req.params.id);
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.status(200).json({ message: "Note deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = {
  getNotes, getNoteById, getAttachment,
  createNote, updateNote, deleteNote,
  uploadMiddleware,
};