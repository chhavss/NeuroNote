const Book = require("../models/Book");
const Note = require("../models/Note");

const getBooks = async (req, res) => {
  try {
    const books = await Book.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.status(200).json(books);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const createBook = async (req, res) => {
  try {
    const { name, desc, color } = req.body;
    const book = await Book.create({ name, desc, color, userId: req.user._id });
    res.status(201).json(book);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

const deleteBook = async (req, res) => {
  try {
    const book = await Book.findByIdAndDelete(req.params.id);
    if (!book) return res.status(404).json({ error: "Book not found" });
    // Unlink notes that belonged to this book
    await Note.updateMany({ bookId: req.params.id }, { $set: { bookId: null } });
    res.status(200).json({ message: "Book deleted. Notes moved to unorganised." });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = { getBooks, createBook, deleteBook };