const prisma = require("../config/prisma");
const createOrganization = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Organization name is required",
      });
    }
    const organization = await prisma.organization.create({
      data: {
        name: name.trim(),
      },
    });
    res.status(201).json({
      success: true,
      message: "Organization created successfully",
      organization,
    });
  } catch (error) {
    console.error("Create organization error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create organization",
    });
  }
};
const getOrganizations = async (req, res) => {
  try {
    const organizations = await prisma.organization.findMany({
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
            teams: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    res.status(200).json({
      success: true,
      count: organizations.length,
      organizations,
    });
  } catch (error) {
    console.error("Get organizations error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch organizations",
    });
  }
};
const getOrganizationById = async (req, res) => {
  try {
    const { id } = req.params;
    if (
      req.user.role !== "SUPER_ADMIN" &&
      req.user.organizationId !== id
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access another organization's data",
      });
    }
    const organization = await prisma.organization.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            users: true,
            projects: true,
            teams: true,
          },
        },
      },
    });
    if (!organization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }
    res.status(200).json({
      success: true,
      organization,
    });
  } catch (error) {
    console.error("Get organization error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch organization",
    });
  }
};
const updateOrganization = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (
      req.user.role !== "SUPER_ADMIN" &&
      req.user.role !== "ORG_ADMIN"
    ) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to update organizations",
      });
    }
    if (
      req.user.role !== "SUPER_ADMIN" &&
      req.user.organizationId !== id
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot update another organization's data",
      });
    }
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Organization name is required",
      });
    }
    const existingOrganization = await prisma.organization.findUnique({
      where: { id },
    });
    if (!existingOrganization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }
    const organization = await prisma.organization.update({
      where: { id },
      data: {
        name: name.trim(),
      },
    });
    res.status(200).json({
      success: true,
      message: "Organization updated successfully",
      organization,
    });
  } catch (error) {
    console.error("Update organization error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update organization",
    });
  }
};
const deleteOrganization = async (req, res) => {
  try {
    const { id } = req.params;
    const existingOrganization = await prisma.organization.findUnique({
      where: { id },
    });
    if (!existingOrganization) {
      return res.status(404).json({
        success: false,
        message: "Organization not found",
      });
    }
    await prisma.organization.delete({
      where: { id },
    });
    res.status(200).json({
      success: true,
      message: "Organization deleted successfully",
    });
  } catch (error) {
    console.error("Delete organization error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete organization",
    });
  }
};
module.exports = {
  createOrganization,
  getOrganizations,
  getOrganizationById,
  updateOrganization,
  deleteOrganization,
};
