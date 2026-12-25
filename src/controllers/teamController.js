const prisma = require("../config/prisma");
const createTeam = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Team name is required",
      });
    }
    const team = await prisma.team.create({
      data: {
        name: name.trim(),
        organizationId: req.user.organizationId,
      },
    });
    res.status(201).json({
      success: true,
      message: "Team created successfully",
      team,
    });
  } catch (error) {
    console.error("Create team error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create team",
    });
  }
};
const getTeams = async (req, res) => {
  try {
    const teams = await prisma.team.findMany({
      where: {
        organizationId: req.user.organizationId,
      },
      include: {
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    res.status(200).json({
      success: true,
      count: teams.length,
      teams,
    });
  } catch (error) {
    console.error("Get teams error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch teams",
    });
  }
};
const getTeamById = async (req, res) => {
  try {
    const { id } = req.params;
    const team = await prisma.team.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },
          },
        },
        _count: {
          select: {
            projects: true,
          },
        },
      },
    });
    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }
    res.status(200).json({
      success: true,
      team,
    });
  } catch (error) {
    console.error("Get team error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch team",
    });
  }
};
const updateTeam = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Team name is required",
      });
    }
    const existingTeam = await prisma.team.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!existingTeam) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }
    const team = await prisma.team.update({
      where: { id },
      data: {
        name: name.trim(),
      },
    });
    res.status(200).json({
      success: true,
      message: "Team updated successfully",
      team,
    });
  } catch (error) {
    console.error("Update team error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update team",
    });
  }
};
const deleteTeam = async (req, res) => {
  try {
    const { id } = req.params;
    const existingTeam = await prisma.team.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!existingTeam) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }
    await prisma.team.delete({
      where: { id },
    });
    res.status(200).json({
      success: true,
      message: "Team deleted successfully",
    });
  } catch (error) {
    console.error("Delete team error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete team",
    });
  }
};
const addTeamMember = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    if (!userId) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }
    const team = await prisma.team.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }
    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        organizationId: req.user.organizationId,
      },
    });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found in your organization",
      });
    }
    const existingMembership = await prisma.teamMember.findUnique({
      where: {
        userId_teamId: {
          userId,
          teamId: id,
        },
      },
    });
    if (existingMembership) {
      return res.status(409).json({
        success: false,
        message: "User is already a member of this team",
      });
    }
    const membership = await prisma.teamMember.create({
      data: {
        userId,
        teamId: id,
      },
    });
    res.status(201).json({
      success: true,
      message: "Team member added successfully",
      membership,
    });
  } catch (error) {
    console.error("Add team member error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to add team member",
    });
  }
};
const removeTeamMember = async (req, res) => {
  try {
    const { id, userId } = req.params;
    const team = await prisma.team.findFirst({
      where: {
        id,
        organizationId: req.user.organizationId,
      },
    });
    if (!team) {
      return res.status(404).json({
        success: false,
        message: "Team not found",
      });
    }
    const membership = await prisma.teamMember.findUnique({
      where: {
        userId_teamId: {
          userId,
          teamId: id,
        },
      },
    });
    if (!membership) {
      return res.status(404).json({
        success: false,
        message: "User is not a member of this team",
      });
    }
    await prisma.teamMember.delete({
      where: {
        userId_teamId: {
          userId,
          teamId: id,
        },
      },
    });
    res.status(200).json({
      success: true,
      message: "Team member removed successfully",
    });
  } catch (error) {
    console.error("Remove team member error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to remove team member",
    });
  }
};
module.exports = {
  createTeam,
  getTeams,
  getTeamById,
  updateTeam,
  deleteTeam,
  addTeamMember,
  removeTeamMember,
};