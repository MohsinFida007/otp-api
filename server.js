// server.js
require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// In-memory stores (for demo). Use DB in production.
const otpStore = {};      // { email: { otp, expiresAt } }
const lastSentAt = {};    // { email: timestamp }

// transporter - Gmail SMTP
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Generate 6-digit OTP
function generateOtp() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// cleanup expired otps periodically
setInterval(() => {
  const now = Date.now();
  for (const email of Object.keys(otpStore)) {
    if (otpStore[email].expiresAt <= now) delete otpStore[email];
  }
}, 10 * 1000); // every 10s

// Send OTP
app.post('/send-otp', async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ success: false, error: 'Email is required' });

  const now = Date.now();
  if (lastSentAt[email] && now - lastSentAt[email] < 10 * 1000) {
    // simple rate limit: 1 request per 10 seconds
    return res.status(429).json({ success: false, error: 'Too many requests. Try again later.' });
  }

  const otp = generateOtp();
  const expiresAt = now + 30 * 1000; // 30 seconds

  otpStore[email] = { otp, expiresAt };
  lastSentAt[email] = now;

  try {
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: 'Your OTP Code',
      text: `Your OTP is ${otp}. It expires in 30 seconds.`,
    });
    return res.json({ success: true, message: 'OTP sent' });
  } catch (err) {
    console.error('Email send error:', err);
    return res.status(500).json({ success: false, error: 'Failed to send OTP' });
  }
});

// Verify OTP
app.post('/verify-otp', (req, res) => {
  const { email, otp } = req.body;
  if (!email || !otp) return res.status(400).json({ success: false, error: 'Email and OTP required' });

  const record = otpStore[email];
  if (!record) return res.status(400).json({ success: false, error: 'No OTP found' });

  if (Date.now() > record.expiresAt) {
    delete otpStore[email];
    return res.status(400).json({ success: false, error: 'OTP expired' });
  }

  if (record.otp !== otp.toString()) {
    return res.status(400).json({ success: false, error: 'Invalid OTP' });
  }

  // success
  delete otpStore[email];
  return res.json({ success: true, message: 'OTP verified' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
