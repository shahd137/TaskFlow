const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const {
  register,
  login,
  refreshAccessToken,
  logout,
  forgotPassword,
  resetPassword,
} = require("../controllers/authController");
const {
  loginLimiter,
  registerLimiter,
  forgotPasswordLimiter,
  resetPasswordLimiter,
  logoutLimiter,
} = require("../middleware/rateLimitMiddleware");
/**
 * @swagger
 * tags:
 *   name: Authentication
 *   description: User registration, login, token management and password recovery
 */
/**
 * @swagger
 * /auth/register:
 *   post:
 *     summary: Register a new employee
 *     tags: [Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 example: John Smith
 *               email:
 *                 type: string
 *                 example: john@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: Password123!
 *     responses:
 *       201:
 *         description: Employee registered successfully
 *       400:
 *         description: Invalid registration data
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Only organization admins can register employees
 *       429:
 *         description: Too many registration attempts
 */
router.post("/register", registerLimiter, protect, register);
/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login to TaskFlow
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 example: admin@example.com
 *               password:
 *                 type: string
 *                 format: password
 *                 example: Password123!
 *               organizationId:
 *                 type: string
 *                 format: uuid
 *                 description: Optional organization ID when the email exists in multiple organizations
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials or ambiguous organization
 *       429:
 *         description: Too many login attempts
 */
router.post("/login", loginLimiter, login);
/**
 * @swagger
 * /auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Access token refreshed successfully
 *       401:
 *         description: Invalid, expired or reused refresh token
 *       429:
 *         description: Too many requests
 */
router.post("/refresh", loginLimiter, refreshAccessToken);
/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Logout and revoke refresh token
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - refreshToken
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Logout successful
 *       400:
 *         description: Refresh token is required
 *       401:
 *         description: Invalid refresh token
 *       429:
 *         description: Too many logout attempts
 */
router.post("/logout", logoutLimiter, logout);
/**
 * @swagger
 * /auth/forgot-password:
 *   post:
 *     summary: Request a password reset
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - organizationId
 *             properties:
 *               email:
 *                 type: string
 *                 example: john@example.com
 *               organizationId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Password reset request processed. Reset token is returned only in development mode.
 *       429:
 *         description: Too many password reset requests
 */
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
/**
 * @swagger
 * /auth/reset-password:
 *   post:
 *     summary: Reset password using reset token
 *     tags: [Authentication]
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - resetToken
 *               - newPassword
 *             properties:
 *               resetToken:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 minLength: 8
 *                 example: NewPassword123!
 *     responses:
 *       200:
 *         description: Password reset successfully
 *       400:
 *         description: Invalid or expired reset token
 *       429:
 *         description: Too many reset attempts
 */
router.post("/reset-password", resetPasswordLimiter, resetPassword);
module.exports = router;
