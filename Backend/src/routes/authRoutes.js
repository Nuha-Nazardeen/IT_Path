import express from "express";
import {
  register,
  login,
  getMe,
  logout,
  forgotPassword,
  resetPassword,
} from "../controllers/authController.js";

const router = express.Router();

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
router.post("/register", register);

// @route   POST /api/auth/login
// @desc    Authenticate user & start session
// @access  Public
router.post("/login", login);

// @route   POST /api/auth/forgot-password
// @desc    Send a 6-digit password reset OTP to the user's email
// @access  Public
router.post("/forgot-password", forgotPassword);

// @route   POST /api/auth/reset-password
// @desc    Verify OTP and update password
// @access  Public
router.post("/reset-password", resetPassword);

// @route   GET /api/auth/me
// @desc    Get session user details
// @access  Public (returns { authenticated: false } if no session, does not throw 401)
router.get("/me", getMe);

// @route   POST /api/auth/logout
// @desc    Destroy session and logout user
// @access  Public
router.post("/logout", logout);

export default router;
