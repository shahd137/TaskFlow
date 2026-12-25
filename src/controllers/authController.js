
const prisma = require("../config/prisma");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { sendEmail } = require("../services/emailService");
const generateAccessToken = (user) => {
  return jwt.sign(
    {
      userId: user.id,
      role: user.role,
      organizationId: user.organizationId,
    },
    process.env.JWT_SECRET,
    { expiresIn: "15m" }
  );
};
const generateRefreshToken = () => {
  return crypto.randomBytes(64).toString("hex");
};
const hashRefreshToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};
const register = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "ORG_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only organization administrators can register users",
      });
    }
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email, and password",
      });
    }
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid input types",
      });
    }
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedName || !normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "Name and email cannot be empty",
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long",
      });
    }
    const organizationId = req.user.organizationId;
    if (!organizationId) {
      return res.status(403).json({
        success: false,
        message: "Your account is not associated with an organization",
      });
    }
    const existingUser = await prisma.user.findUnique({
      where: {
        organizationId_email: {
          organizationId,
          email: normalizedEmail,
        },
      },
    });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered in this organization",
      });
    }
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name: normalizedName,
        email: normalizedEmail,
        password: hashedPassword,
        organizationId,
        role: "EMPLOYEE",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
      },
    });
    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    console.error("Registration error:", error);
    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
};
const login = async (req, res) => {
  try {
    const { email, password, organizationId } = req.body;
    if (
      !email ||
      !password ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email and password",
      });
    }
    if (
      organizationId !== undefined &&
      (typeof organizationId !== "string" || !organizationId.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid organizationId",
      });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const users = await prisma.user.findMany({
      where: {
        email: normalizedEmail,
        ...(organizationId !== undefined && {
          organizationId: organizationId.trim(),
        }),
      },
      take: 2,
    });
    if (users.length !== 1) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }
    const user = users[0];
    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        refreshToken: hashRefreshToken(refreshToken),
        refreshTokenExpires: new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        ),
      },
    });
    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};
const refreshAccessToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken || typeof refreshToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Refresh token is required",
      });
    }
    const hashedToken = hashRefreshToken(refreshToken);
    const user = await prisma.user.findFirst({
      where: {
        refreshToken: hashedToken,
        refreshTokenExpires: {
          gt: new Date(),
        },
      },
    });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token. Please log in again.",
      });
    }
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken();
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        refreshToken: hashRefreshToken(newRefreshToken),
        refreshTokenExpires: new Date(
          Date.now() + 7 * 24 * 60 * 60 * 1000
        ),
      },
    });
    return res.status(200).json({
      success: true,
      message: "Tokens refreshed successfully",
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (error) {
    console.error("Refresh token error:", error);
    return res.status(500).json({
      success: false,
      message: "Could not refresh token",
    });
  }
};
const forgotPassword = async (req, res) => {
  try {
    const { email, organizationId } = req.body;
    if (
      !email ||
      !organizationId ||
      typeof email !== "string" ||
      typeof organizationId !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and organizationId",
      });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedOrganizationId = organizationId.trim();
    if (!normalizedEmail || !normalizedOrganizationId) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and organizationId",
      });
    }
    const genericMessage =
      "If the account exists, password reset instructions will be sent.";
    const user = await prisma.user.findFirst({
      where: {
        email: normalizedEmail,
        organizationId: normalizedOrganizationId,
      },
    });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: genericMessage,
      });
    }
    const resetToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: expiresAt,
      },
    });
    const emailResult = await sendEmail({
      to: user.email,
      subject: "TaskFlow Password Reset",
      text:
        `Hello ${user.name},\n\n` +
        "We received a request to reset your TaskFlow password.\n\n" +
        `Your password reset token is:\n${resetToken}\n\n` +
        "Submit this token to the /auth/reset-password endpoint " +
        "with your new password.\n\n" +
        "This token expires in 15 minutes.\n\n" +
        "If you did not request this change, you can ignore this email.",
    });
    if (!emailResult.success) {
      console.error("Password reset email could not be generated.");
    }
    return res.status(200).json({
      success: true,
      message: genericMessage,
      ...(process.env.NODE_ENV === "development" && {
        resetToken,
      }),
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not process password reset request.",
    });
  }
};
const resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;
    if (
      !resetToken ||
      !newPassword ||
      typeof resetToken !== "string" ||
      typeof newPassword !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide resetToken and newPassword",
      });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long",
      });
    }
    const hashedToken = crypto
      .createHash("sha256")
      .update(resetToken)
      .digest("hex");
    const user = await prisma.user.findFirst({
      where: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: {
          gt: new Date(),
        },
      },
    });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired password reset token",
      });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
        refreshToken: null,
        refreshTokenExpires: null,
      },
    });
    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please log in again.",
    });
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(500).json({
      success: false,
      message: "Could not reset password",
    });
  }
};
const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken || typeof refreshToken !== "string") {
      return res.status(400).json({
        success: false,
        message: "Refresh token is required",
      });
    }
    const hashedToken = hashRefreshToken(refreshToken);
    const user = await prisma.user.findFirst({
      where: {
        refreshToken: hashedToken,
        refreshTokenExpires: {
          gt: new Date(),
        },
      },
    });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid refresh token",
      });
    }
    await prisma.user.update({
      where: {
        id: user.id,
      },
      data: {
        refreshToken: null,
        refreshTokenExpires: null,
      },
    });
    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);
    return res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
};
module.exports = {
  register,
  login,
  refreshAccessToken,
  logout,
  forgotPassword,
  resetPassword,
};
