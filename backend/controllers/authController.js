const User = require('../models/User');
const jwt = require('jsonwebtoken');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MIN_USERNAME_LENGTH = 3;

const normalizeEmail = (value) => (typeof value === 'string' ? value.trim().toLowerCase() : '');
const normalizeString = (value) => (typeof value === 'string' ? value.trim() : '');

const formatUserResponse = (user) => ({
  id: user._id.toString(),
  username: user.username,
  email: user.email,
});

const signToken = (userId) =>
  jwt.sign({ id: userId.toString() }, process.env.JWT_SECRET, { expiresIn: '1h' });

// Register User
exports.registerUser = async (req, res) => {
  const username = normalizeString(req.body?.username);
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!username || username.length < MIN_USERNAME_LENGTH) {
    return res.status(400).json({ message: 'Username must be at least 3 characters long' });
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({ message: 'A valid email address is required' });
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return res.status(400).json({ message: 'Password must be at least 8 characters long' });
  }

  try {
    const existingUser = await User.findOne({ $or: [{ email }, { username }] }).lean();
    if (existingUser) {
      return res.status(409).json({ message: 'An account with that email or username already exists' });
    }

    const user = new User({ username, email, password });
    await user.save();

    const token = signToken(user._id);
    return res.status(201).json({
      token,
      user: formatUserResponse(user),
      message: 'Successfully registered',
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'An account with that email or username already exists' });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Invalid registration details' });
    }
    console.error('Error registering user:', err);
    return res.status(500).json({ message: 'Error registering user' });
  }
};

// Login User
exports.loginUser = async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !EMAIL_REGEX.test(email) || !password) {
    return res.status(400).json({ message: 'Valid email and password are required' });
  }

  try {
    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = signToken(user._id);
    return res.status(200).json({
      token,
      user: formatUserResponse(user),
      message: 'Successfully logged in',
    });
  } catch (err) {
    console.error('Error logging in:', err);
    return res.status(500).json({ message: 'Error logging in' });
  }
};
