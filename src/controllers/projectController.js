const prisma = require("../config/prisma");
const getProjects = async (req, res) => {
  try {
    const projects = await prisma.project.findMany({
      where: {
        organizationId: req.user.organizationId,
      },
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            tasks: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    res.status(200).json({
      success: true,
      count: projects.length,
      projects,
    });
  } catch (error) {
    console.error("Error fetching projects:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch projects",
    });
  }
};
const createProject = async (req, res) => {
  try {
    const { name, description, teamId } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Project name is required",
      });
    }
    if (teamId) {
      const team = await prisma.team.findFirst({
        where: {
          id: teamId,
          organizationId: req.user.organizationId,
        },
      });
      if (!team) {
        return res.status(404).json({
          success: false,
          message: "Team not found in your organization",
        });
      }
    }
    const project = await prisma.project.create({
      data: {
        name: name.trim(),
        description,
        organizationId: req.user.organizationId,
        teamId: teamId || null,
      },
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
    res.status(201).json({
      success: true,
      message: "Project created successfully",
      project,
    });
  } catch (error) {
    console.error("Error creating project:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create project",
    });
  }
};
const updateProject = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, status, teamId } = req.body;
    const existingProject = await prisma.project.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!existingProject) {
      return res.status(404).json({
        success: false,
        message: "Project not found in your organization",
      });
    }
    const data = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Project name cannot be empty",
        });
      }
      data.name = name.trim();
    }
    if (description !== undefined) {
      if (description !== null && typeof description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Description must be a string or null",
        });
      }
      data.description = description;
    }
    const allowedStatuses = [
      "PLANNING",
      "ACTIVE",
      "ON_HOLD",
      "COMPLETED",
    ];
    if (status !== undefined) {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid project status",
        });
      }
      data.status = status;
    }
    if (teamId !== undefined) {
      if (teamId !== null && teamId !== "") {
        const team = await prisma.team.findFirst({
          where: {
            id: teamId,
            organizationId: req.user.organizationId,
          },
        });
        if (!team) {
          return res.status(404).json({
            success: false,
            message: "Team not found in your organization",
          });
        }

        data.teamId = teamId;
      } else {
        data.teamId = null;
      }
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }
    const project = await prisma.project.update({
      where: { id },
      data,
      include: {
        team: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            tasks: true,
          },
        },
      },
    });
    res.status(200).json({
      success: true,
      message: "Project updated successfully",
      project,
    });
  } catch (error) {
    console.error("Error updating project:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update project",
    });
  }
};
const deleteProject = async (req, res) => {
  try {
    const { id } = req.params;
    const project = await prisma.project.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found in your organization",
      });
    }
    await prisma.project.delete({
      where: { id },
    });
    res.status(200).json({
      success: true,
      message: "Project deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting project:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete project",
    });
  }
};
module.exports = {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
};
