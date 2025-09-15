import nodemailer from "nodemailer";

let otpStore = global.otpStore || {}; // use global to persist across hot reloads
global.otpStore = otpStore;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Only POST allowed" });
  }

  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }

  // Generate 6 digit OTP
  const otp = Math.floor(1000 + Math.random() * 900000).toString();

  // Save OTP with expiry (30 seconds)
  otpStore[email] = {
    otp,
    expiresAt: Date.now() + 30 * 1000,
  };

  // Configure nodemailer
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: `"OTP Service" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: "Your OTP Code",
    text: `Your OTP code is ${otp}. It expires in 30 seconds.`,
  });

  return res.status(200).json({ message: "OTP sent successfully" });
}
