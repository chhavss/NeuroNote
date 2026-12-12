const Book = require("../models/Book");
const Note = require("../models/Note");
const { isValidObjectId, sanitizeString } = require("../utils/validation");

const getBooks = async (req, res) => {
  try {
    const books = await Book.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json(books);
  } catch (_error) {
    res.status(500).json({ error: "Failed to fetch books" });
  }
};

const createBook = async (req, res) => {
  try {
    const name = sanitizeString(req.body.name, 100);
    if (!name) {
      return res.status(400).json({ error: "Book name is required" });
    }
    const desc = sanitizeString(req.body.desc ?? "", 500) ?? "";
    const color = sanitizeString(req.body.color ?? "📘", 20) || "📘";

    const book = await Book.create({ name, desc, color, userId: req.user._id });
    res.status(201).json(book);
  } catch (_error) {
    res.status(400).json({ error: "Failed to create book" });
  }
};

const deleteBook = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: "Invalid book ID" });
    }

    // Scope deletion to the authenticated owner to prevent IDOR
    const book = await Book.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!book) {
      return res.status(404).json({ error: "Book not found" });
    }

    // Unlink only this user's notes that belonged to this book
    await Note.updateMany(
      { bookId: req.params.id, userId: req.user._id },
      { $set: { bookId: null } }
    );
    res.status(200).json({ message: "Book deleted. Notes moved to unorganised." });
  } catch (_error) {
    res.status(500).json({ error: "Failed to delete book" });
  }
};

module.exports = { getBooks, createBook, deleteBook };
