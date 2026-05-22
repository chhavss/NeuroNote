const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Note = require("../models/Note");
const Book = require("../models/Book");


// Generate a signed JWT valid for 7 days
const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

// POST /api/auth/register
const register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ error: "Email already in use" });

    const user = await User.create({ name, email, password });

    res.status(201).json({
      _id:   user._id,
      name:  user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: "Invalid email or password" });

    const match = await user.matchPassword(password);
    if (!match) return res.status(401).json({ error: "Invalid email or password" });

    res.status(200).json({
      _id:   user._id,
      name:  user.name,
      email: user.email,
      token: generateToken(user._id),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

const updateProfile = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(req.user._id, { name: req.body.name, email: req.body.email }, { new: true, runValidators: true }).select("-password");
    res.json(user);
  } catch (err) { res.status(400).json({ error: err.message }); }
};

const changePassword = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    const match = await user.matchPassword(req.body.oldPassword);
    if (!match) return res.status(401).json({ error: "Current password is incorrect" });
    user.password = req.body.newPassword;
    await user.save();
    res.json({ message: "Password updated" });
  } catch (err) { res.status(400).json({ error: err.message }); }
};

// DELETE /api/auth/account
const deleteAccount = async (req, res) => {
  try {
    await Note.deleteMany({ userId: req.user._id });
    await Book.deleteMany({ userId: req.user._id });
    await User.findByIdAndDelete(req.user._id);
    res.json({ message: "Account deleted" });
  } catch (err) { res.status(500).json({ error: err.message }); }
};

module.exports = { register, login, updateProfile, changePassword, deleteAccount };