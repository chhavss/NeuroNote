const mongoose = require("mongoose");

const noteSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    content: {
      type: String,
      required: [true, "Content is required"],
      trim: true,
      maxlength: [50000, "Content cannot exceed 50,000 characters"],
    },
    tags: { type: [String], default: [] },
    isPinned: { type: Boolean, default: false },
    bookId: { type: mongoose.Schema.Types.ObjectId, ref: "Book", default: null },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    attachments: [
      {
        filename: { type: String, required: true },
        mimetype: { type: String, required: true },
        data:     { type: String, required: true }, // base64
        size:     { type: Number },
      }
    ],
    image: { type: String, default: null },
    isEncrypted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Note", noteSchema);
