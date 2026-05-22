const mongoose = require("mongoose");

const bookSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Book name is required"], trim: true },
    desc: { type: String, default: "", trim: true },
    color: { type: String, default: "📘" },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Book", bookSchema);