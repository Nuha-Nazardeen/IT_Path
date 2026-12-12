import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/user.js";
import { sendPasswordResetOtpEmail } from "../services/emailService.js";

const OTP_EXPIRY_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const hashOtp = (otp) => crypto.createHash("sha256").update(String(otp)).digest("hex");

const isOtpMatch = (submittedOtp, storedHash) => {
  if (!submittedOtp || !storedHash) return false;
  const submittedBuf = Buffer.from(hashOtp(submittedOtp), "hex");
  const storedBuf = Buffer.from(storedHash, "hex");
  if (submittedBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(submittedBuf, storedBuf);
};

export const register = async (req, res, next) => {
  try {
    const { fullName, uniEmail, password, academic, career, skills, planning } = req.body;

    if (!fullName?.trim() || !uniEmail?.trim() || !password) {
      return res.status(400).json({ message: "Full name, email, and password are required." });
    }

    if (!/^\S+@\S+\.\S+$/.test(uniEmail.trim())) {
      return res.status(400).json({ message: "Please enter a valid email address." });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters." });
    }

    const normalizedEmail = uniEmail.trim().toLowerCase();
    const existingUser = await User.findOne({ uniEmail: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ message: "An account with this university email already exists." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = await User.create({
      fullName: fullName.trim(),
      uniEmail: normalizedEmail,
      password: hashedPassword,
      role: "student",
      academic,
      career,
      skills,
      planning,
    });

    res.status(201).json({
      message: "Registration successful",
      user: {
        id: newUser._id,
        fullName: newUser.fullName,
        role: newUser.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email?.trim() || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ uniEmail: normalizedEmail }).select("+password");

    if (!user) {
      return res.status(401).json({ message: "Invalid university email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid university email or password." });
    }

    req.session.user = {
      id: user._id,
      role: user.role,
      fullName: user.fullName,
    };

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user._id,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res) => {
  if (!req.session?.user) {
    return res.status(200).json({ authenticated: false });
  }

  return res.status(200).json({
    authenticated: true,
    user: req.session.user,
  });
};

export const logout = (req, res) => {
  if (!req.session) {
    return res.status(200).json({ message: "Logout successful" });
  }

  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({ message: "Could not log out, please try again." });
    }
    res.clearCookie("connect.sid");
    return res.status(200).json({ message: "Logout successful" });
  });
};

export const forgotPassword = async (req, res, next) => {
  try {
    const email = req.body?.email?.trim().toLowerCase();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid university email address." });
    }

    const user = await User.findOne({ uniEmail: email });
    if (!user) {
      return res.status(404).json({ message: "No account found with this university email." });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    user.resetPasswordOtpHash = hashOtp(otp);
    user.resetPasswordOtpExpiresAt = new Date(Date.now() + OTP_EXPIRY_MS);
    user.resetPasswordOtpAttempts = 0;
    await user.save();

    try {
      await sendPasswordResetOtpEmail({
        to: user.uniEmail,
        fullName: user.fullName,
        otp,
      });
    } catch (emailError) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpiresAt = undefined;
      user.resetPasswordOtpAttempts = 0;
      await user.save();
      throw emailError;
    }

    return res.status(200).json({
      message: "A 6-digit OTP has been sent to your email.",
    });
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const email = req.body?.email?.trim().toLowerCase();
    const otp = String(req.body?.otp || "").trim();
    const newPassword = String(req.body?.newPassword || "");

    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      return res.status(400).json({ message: "Please enter a valid university email address." });
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: "Please enter the 6-digit OTP sent to your email." });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ message: "New password must be at least 8 characters." });
    }

    const user = await User.findOne({ uniEmail: email }).select(
      "+password +resetPasswordOtpHash +resetPasswordOtpExpiresAt +resetPasswordOtpAttempts"
    );

    if (!user || !user.resetPasswordOtpHash || !user.resetPasswordOtpExpiresAt) {
      return res.status(400).json({ message: "No active OTP request found. Please request a new OTP." });
    }

    if (user.resetPasswordOtpExpiresAt <= new Date()) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpiresAt = undefined;
      user.resetPasswordOtpAttempts = 0;
      await user.save();
      return res.status(400).json({ message: "OTP has expired. Please request a new OTP." });
    }

    if ((user.resetPasswordOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      user.resetPasswordOtpHash = undefined;
      user.resetPasswordOtpExpiresAt = undefined;
      user.resetPasswordOtpAttempts = 0;
      await user.save();
      return res.status(429).json({ message: "Too many incorrect OTP attempts. Please request a new OTP." });
    }

    if (!isOtpMatch(otp, user.resetPasswordOtpHash)) {
      user.resetPasswordOtpAttempts = (user.resetPasswordOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: "Invalid OTP. Please check your email and try again." });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordOtpHash = undefined;
    user.resetPasswordOtpExpiresAt = undefined;
    user.resetPasswordOtpAttempts = 0;
    await user.save();

    return res.status(200).json({
      message: "Password updated successfully. You can now log in.",
    });
  } catch (error) {
    return next(error);
  }
};
