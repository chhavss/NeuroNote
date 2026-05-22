const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, "Title is required"], trim: true },
    content: { type: String, required: [true, "Content is required"], trim: true },
    tags: { type: [String], default: [] },
    isPinned: { type: Boolean, default: false },
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: "Book", default: null },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    attachments: [
      {
        filename: { type: String, required: true },
        mimetype: { type: String, required: true },
        data:     { type: String, required: true }, // base64
        size:     { type: Number },
      }
    ],
    image: { type: String, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Note", noteSchema);