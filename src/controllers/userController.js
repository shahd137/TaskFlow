const prisma = require("../config/prisma");
const getUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: {
        organizationId: req.user.organizationId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    res.status(200).json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
};
const getUserById = async (req, res) => {
  try {
    const user = await prisma.user.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user.organizationId,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found in your organization",
      });
    }
    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Get user error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch user",
    });
  }
};
const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role } = req.body;
    const existingUser = await prisma.user.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!existingUser) {
      return res.status(404).json({
        success: false,
        message: "User not found in your organization",
      });
    }
    const data = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Name cannot be empty",
        });
      }
      data.name = name.trim();
    }
    if (email !== undefined) {
      if (typeof email !== "string" || !email.trim()) {
        return res.status(400).json({
          success: false,
          message: "A valid email is required",
        });
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Invalid email address",
        });
      }
      const duplicateEmail = await prisma.user.findFirst({
        where: {
          organizationId: req.user.organizationId,
          email: normalizedEmail,
          NOT: { id },
        },
      });
      if (duplicateEmail) {
        return res.status(409).json({
          success: false,
          message: "Email is already used in your organization",
        });
      }
      data.email = normalizedEmail;
    }
    if (role !== undefined) {
      const allowedRoles = ["ORG_ADMIN", "MANAGER", "EMPLOYEE"];

      if (!allowedRoles.includes(role)) {
        return res.status(400).json({
          success: false,
          message: "Invalid role",
        });
      }
      data.role = role;
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }
    const updatedUser = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        organizationId: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    res.status(200).json({
      success: true,
      message: "User updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update user error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update user",
    });
  }
};
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (id === req.user.userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account",
      });
    }
    const user = await prisma.user.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found in your organization",
      });
    }
    await prisma.user.delete({
      where: { id },
    });
    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    console.error("Delete user error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete user",
    });
  }
};
module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
};