// server.js
const dotenv = require("dotenv");
dotenv.config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const noteRoutes  = require("./routes/noteRoutes");
const bookRoutes  = require("./routes/bookRoutes");
const authRoutes  = require("./routes/authRoutes");
const { protect } = require("./middleware/authMiddleware");



const app = express();

connectDB();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use("/api/auth", authRoutes);
app.use("/api/notes", protect, noteRoutes);
app.use("/api/books", protect, bookRoutes);


app.get("/", (req, res) => {
  res.json({ message: "Welcome to NeuroNote API 🚀" });
});

app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: err.message || "Internal Server Error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ NeuroNote server running on http://localhost:${PORT}`);
});