const Note = require("../models/Note");
const Book = require("../models/Book");
const multer = require("multer");
const {
  isValidObjectId,
  sanitizeString,
  sanitizeFilename,
  isAllowedExtension,
  parseStringArray,
  verifyFileMagicBytes,
} = require("../utils/validation");
const { encryptText, decryptText } = require("../utils/crypto");

const ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
];

const MAX_ATTACHMENTS = 5;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: MAX_ATTACHMENTS,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error(`Unsupported file type: ${file.mimetype}`));
  },
});

const uploadMiddleware = upload.array("attachments", MAX_ATTACHMENTS);

const filesToAttachments = (files = []) => {
  const valid = [];
  for (const f of files) {
    if (!isAllowedExtension(f.originalname, f.mimetype)) {
      throw new Error("Uploaded file extension does not match its declared type");
    }
    if (!verifyFileMagicBytes(f.buffer, f.mimetype)) {
      throw new Error("Uploaded file content does not match its declared type");
    }
    valid.push({
      filename: sanitizeFilename(f.originalname),
      mimetype: f.mimetype,
      data: encryptText(f.buffer.toString("base64")),
      size: f.size,
    });
  }
  return valid;
};

const serializeNote = (noteDoc) => {
  const safe = noteDoc.toObject ? noteDoc.toObject() : { ...noteDoc };
  safe.content = decryptText(safe.content);
  if (Array.isArray(safe.attachments)) {
    safe.attachments = safe.attachments.map(({ data, ...rest }) => rest);
  }
  return safe;
};

const getNotes = async (req, res) => {
  try {
    const notes = await Note.find({ userId: req.user._id })
      .select("-attachments.data")
      .sort({ createdAt: -1 });
    res.status(200).json(notes.map(serializeNote));
  } catch (_error) {
    res.status(500).json({ error: "Failed to fetch notes" });
  }
};

const getNoteById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid note ID" });
    }
    const note = await Note.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).select("-attachments.data");
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.status(200).json(serializeNote(note));
  } catch (_error) {
    res.status(500).json({ error: "Failed to fetch note" });
  }
};

const getAttachment = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.attachmentId)) {
      return res.status(400).json({ error: "Invalid ID" });
    }
    const note = await Note.findOne({ _id: req.params.id, userId: req.user._id });
    if (!note) return res.status(404).json({ error: "Note not found" });

    const att = note.attachments.id(req.params.attachmentId);
    if (!att) return res.status(404).json({ error: "Attachment not found" });

    const safeName = sanitizeFilename(att.filename);
    const decryptedB64 = decryptText(att.data);
    const buf = Buffer.from(decryptedB64, "base64");
    res.set("Content-Type", ALLOWED_MIME.includes(att.mimetype) ? att.mimetype : "application/octet-stream");
    res.set("Content-Disposition", `inline; filename="${safeName}"`);
    res.set("X-Content-Type-Options", "nosniff");
    res.set("Content-Security-Policy", "default-src 'none'");
    res.set("Content-Length", buf.length);
    res.send(buf);
  } catch (_error) {
    res.status(500).json({ error: "Failed to fetch attachment" });
  }
};

const createNote = async (req, res) => {
  try {
    const title = sanitizeString(req.body.title, 200);
    const content = sanitizeString(req.body.content, 50000);
    if (!title || !content) {
      return res.status(400).json({ error: "Title and content are required" });
    }

    let parsedTags = [];
    if (req.body.tags !== undefined && req.body.tags !== "") {
      parsedTags = parseStringArray(req.body.tags);
      if (parsedTags === null) {
        return res.status(400).json({ error: "Invalid tags format" });
      }
    }

    let resolvedBookId = null;
    if (req.body.bookId) {
      if (!isValidObjectId(req.body.bookId)) {
        return res.status(400).json({ error: "Invalid book ID" });
      }
      const ownedBook = await Book.findOne({ _id: req.body.bookId, userId: req.user._id });
      if (!ownedBook) {
        return res.status(404).json({ error: "Book not found" });
      }
      resolvedBookId = ownedBook._id;
    }

    const attachments = filesToAttachments(req.files);
    const note = await Note.create({
      title,
      content: encryptText(content),
      tags: parsedTags,
      isPinned: req.body.isPinned === "true" || req.body.isPinned === true,
      bookId: resolvedBookId,
      userId: req.user._id,
      attachments,
      isEncrypted: true,
    });

    res.status(201).json(serializeNote(note));
  } catch (error) {
    res.status(400).json({ error: error.message || "Failed to create note" });
  }
};

const updateNote = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid note ID" });
    }
    const note = await Note.findOne({ _id: req.params.id, userId: req.user._id });
    if (!note) return res.status(404).json({ error: "Note not found" });

    const { title, content, tags, isPinned, bookId, deleteAttachments } = req.body;
    if (title !== undefined) {
      const cleanTitle = sanitizeString(title, 200);
      if (!cleanTitle) return res.status(400).json({ error: "Title cannot be empty" });
      note.title = cleanTitle;
    }
    if (content !== undefined) {
      const cleanContent = sanitizeString(content, 50000);
      if (!cleanContent) return res.status(400).json({ error: "Content cannot be empty" });
      note.content = encryptText(cleanContent);
      note.isEncrypted = true;
    }
    if (tags !== undefined) {
      const parsedTags = parseStringArray(tags);
      if (parsedTags === null) return res.status(400).json({ error: "Invalid tags format" });
      note.tags = parsedTags;
    }
    if (isPinned !== undefined) {
      note.isPinned = isPinned === "true" || isPinned === true;
    }
    if (bookId !== undefined) {
      if (!bookId) {
        note.bookId = null;
      } else {
        if (!isValidObjectId(bookId)) {
          return res.status(400).json({ error: "Invalid book ID" });
        }
        const ownedBook = await Book.findOne({ _id: bookId, userId: req.user._id });
        if (!ownedBook) return res.status(404).json({ error: "Book not found" });
        note.bookId = ownedBook._id;
      }
    }

    if (deleteAttachments) {
      const toDelete = parseStringArray(deleteAttachments, 20, 64);
      if (toDelete === null) {
        return res.status(400).json({ error: "Invalid deleteAttachments format" });
      }
      note.attachments = note.attachments.filter(
        (att) => !toDelete.includes(att._id.toString())
      );
    }

    if (req.files && req.files.length > 0) {
      if (note.attachments.length + req.files.length > MAX_ATTACHMENTS) {
        return res.status(400).json({ error: `Maximum ${MAX_ATTACHMENTS} attachments allowed` });
      }
      note.attachments.push(...filesToAttachments(req.files));
    }

    await note.save();
    res.status(200).json(serializeNote(note));
  } catch (error) {
    res.status(400).json({ error: error.message || "Failed to update note" });
  }
};

const deleteNote = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid note ID" });
    }
    const note = await Note.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!note) return res.status(404).json({ error: "Note not found" });
    res.status(200).json({ message: "Note deleted successfully" });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete note" });
  }
};

module.exports = {
  getNotes,
  getNoteById,
  getAttachment,
  createNote,
  updateNote,
  deleteNote,
  uploadMiddleware,
  serializeNote,
};
