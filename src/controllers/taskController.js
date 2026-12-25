const prisma = require("../config/prisma");
const { sendEmail } = require("../services/emailService");
const sendTaskNotification = async ({ to, subject, text }) => {
  if (!to) return;
  try {
    const result = await sendEmail({
      to,
      subject,
      text,
    });
    if (!result.success) {
      console.error("Task notification failed:", result.message);
    }
  } catch (error) {
    console.error("Task notification error:", error.message);
  }
};
const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      projectId,
      assignedToId,
    } = req.body;
    if (
      typeof title !== "string" ||
      !title.trim() ||
      !projectId
    ) {
      return res.status(400).json({
        success: false,
        message: "Task title and projectId are required",
      });
    }
    const project = await prisma.project.findFirst({
      where: {
        id: projectId,
        organizationId: req.user.organizationId,
      },
    });
    if (!project) {
      return res.status(404).json({
        success: false,
        message: "Project not found in your organization",
      });
    }
    let assignedUser = null;
    if (assignedToId) {
      assignedUser = await prisma.user.findFirst({
        where: {
          id: assignedToId,
          organizationId: req.user.organizationId,
        },
        select: {
          id: true,
          name: true,
          email: true,
        },
      });
      if (!assignedUser) {
        return res.status(404).json({
          success: false,
          message: "Assigned user not found in your organization",
        });
      }
    }
    const task = await prisma.task.create({
      data: {
        title: title.trim(),
        description,
        priority: priority || "MEDIUM",
        dueDate: dueDate ? new Date(dueDate) : null,
        projectId,
        assignedToId: assignedToId || null,
        createdById: req.user.userId,
      },
    });
    await prisma.activityLog.create({
      data: {
        action: "TASK_CREATED",
        details: `Task "${task.title}" was created`,
        taskId: task.id,
        userId: req.user.userId,
      },
    });
    if (assignedUser) {
      await sendTaskNotification({
        to: assignedUser.email,
        subject: "New Task Assigned - TaskFlow",
        text: `Hello ${assignedUser.name},
        You have been assigned a new task.
        Task: ${task.title}
        Priority: ${task.priority}
        Please log in to TaskFlow to view the task details.`,
      });
    }
    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
};
const getTasks = async (req, res) => {
  try {
    const {
      search,
      status,
      priority,
      sortBy = "createdAt",
      order = "desc",
      page = "1",
      limit = "10",
    } = req.query;
    const currentPage = Number(page);
    const pageSize = Number(limit);
    if (
      !Number.isInteger(currentPage) ||
      currentPage < 1 ||
      !Number.isInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be at least 1 and limit must be between 1 and 100",
      });
    }
    const allowedSortFields = [
      "createdAt",
      "updatedAt",
      "dueDate",
      "title",
      "priority",
      "status",
    ];
    if (!allowedSortFields.includes(sortBy)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sortBy field",
      });
    }
    if (!["asc", "desc"].includes(order)) {
      return res.status(400).json({
        success: false,
        message: "Order must be asc or desc",
      });
    }
    const where = {
      project: {
        organizationId: req.user.organizationId,
      },
    };
    if (search) {
      where.title = {
        contains: search,
        mode: "insensitive",
      };
    }
    const allowedStatuses = [
      "TODO",
      "IN_PROGRESS",
      "IN_REVIEW",
      "COMPLETED",
      "CANCELLED",
    ];
    if (status) {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task status",
        });
      }
      where.status = status;
    }
    const allowedPriorities = [
      "LOW",
      "MEDIUM",
      "HIGH",
      "URGENT",
    ];
    if (priority) {
      if (!allowedPriorities.includes(priority)) {
        return res.status(400).json({
          success: false,
          message: "Invalid task priority",
        });
      }
      where.priority = priority;
    }
    const totalTasks = await prisma.task.count({ where });
    const tasks = await prisma.task.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
      orderBy: {
        [sortBy]: order,
      },
      skip: (currentPage - 1) * pageSize,
      take: pageSize,
    });
    return res.status(200).json({
      success: true,
      pagination: {
        totalTasks,
        currentPage,
        pageSize,
        totalPages: Math.ceil(totalTasks / pageSize),
      },
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get tasks error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
    });
  }
};
const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      title,
      description,
      status,
      priority,
      dueDate,
      assignedToId,
    } = req.body;
    const existingTask = await prisma.task.findFirst({
      where: {
        id,
        project: {
          organizationId: req.user.organizationId,
        },
      },
    });
    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization",
      });
    }
    if (assignedToId) {
      const assignedUser = await prisma.user.findFirst({
        where: {
          id: assignedToId,
          organizationId: req.user.organizationId,
        },
      });
      if (!assignedUser) {
        return res.status(404).json({
          success: false,
          message: "Assigned user not found in your organization",
        });
      }
    }
    const changes = [];
    if (title !== undefined && title !== existingTask.title) {
      changes.push(
        `Title changed from "${existingTask.title}" to "${title}"`
      );
    }
    if (status !== undefined && status !== existingTask.status) {
      changes.push(
        `Status changed from ${existingTask.status} to ${status}`
      );
    }
    if (priority !== undefined && priority !== existingTask.priority) {
      changes.push(
        `Priority changed from ${existingTask.priority} to ${priority}`
      );
    }
    if (
      description !== undefined &&
      description !== existingTask.description
    ) {
      changes.push("Description was changed");
    }
    if (
      assignedToId !== undefined &&
      assignedToId !== existingTask.assignedToId
    ) {
      changes.push("Task assignment was changed");
    }
    if (dueDate !== undefined) {
      const newDueDate = dueDate ? new Date(dueDate) : null;
      const oldDate = existingTask.dueDate
        ? existingTask.dueDate.getTime()
        : null;
      const newDate = newDueDate
        ? newDueDate.getTime()
        : null;
      if (oldDate !== newDate) {
        changes.push("Due date was changed");
      }
    }
    const updatedTask = await prisma.task.update({
      where: { id },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(status !== undefined && { status }),
        ...(priority !== undefined && { priority }),
        ...(dueDate !== undefined && {
          dueDate: dueDate ? new Date(dueDate) : null,
        }),
        ...(assignedToId !== undefined && { assignedToId }),
      },
    });
    if (changes.length > 0) {
      await prisma.activityLog.create({
        data: {
          action: "TASK_UPDATED",
          details: changes.join("; "),
          taskId: updatedTask.id,
          userId: req.user.userId,
        },
      });
    }
    const assignmentChanged =
      assignedToId !== undefined &&
      assignedToId !== existingTask.assignedToId;
    const statusChanged =
      status !== undefined &&
      status !== existingTask.status;
    let notificationUserId = null;
    if (assignmentChanged) {
      notificationUserId = assignedToId || null;
    } else if (statusChanged) {
      notificationUserId = existingTask.assignedToId;
    }
    if (notificationUserId) {
      const notificationUser = await prisma.user.findFirst({
        where: {
          id: notificationUserId,
          organizationId: req.user.organizationId,
        },
        select: {
          name: true,
          email: true,
        },
      });
      if (notificationUser) {
        await sendTaskNotification({
          to: notificationUser.email,
          subject: "Task Updated - TaskFlow",
          text: `Hello ${notificationUser.name},
          A task assigned to you has been updated.
          Task: ${updatedTask.title}
          Changes: ${changes.join("; ")}
          Please log in to TaskFlow to view the latest details.`,
        });
      }
    }
    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    console.error("Update task error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
};
const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    const existingTask = await prisma.task.findFirst({
      where: {
        id,
        project: {
          organizationId: req.user.organizationId,
        },
      },
    });
    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization",
      });
    }
    await prisma.$transaction(async (tx) => {
      await tx.activityLog.create({
        data: {
          action: "TASK_DELETED",
          details: `Task "${existingTask.title}" was deleted`,
          taskId: existingTask.id,
          userId: req.user.userId,
        },
      });
      await tx.task.delete({
        where: {
          id: existingTask.id,
        },
      });
    });
    return res.status(200).json({
      success: true,
      message: "Task deleted successfully. Activity history preserved.",
    });
  } catch (error) {
    console.error("Delete task error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete task",
    });
  }
};
const addComment = async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    if (
      typeof content !== "string" ||
      !content.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Comment content is required",
      });
    }
    const task = await prisma.task.findFirst({
      where: {
        id,
        project: {
          organizationId: req.user.organizationId,
        },
      },
      include: {
        assignedTo: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization",
      });
    }
    const comment = await prisma.taskComment.create({
      data: {
        content: content.trim(),
        taskId: id,
        userId: req.user.userId,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });
    if (
      task.assignedTo &&
      task.assignedTo.id !== req.user.userId
    ) {
      await sendTaskNotification({
        to: task.assignedTo.email,
        subject: "New Comment on Your Task - TaskFlow",
        text: `Hello ${task.assignedTo.name},
        A new comment was added to your assigned task.
        Task: ${task.title}
        Comment by: ${comment.user.name}
        Comment: ${comment.content}
        Please log in to TaskFlow to view the discussion.`,
      });
    }
    return res.status(201).json({
      success: true,
      message: "Comment added successfully",
      comment,
    });
  } catch (error) {
    console.error("Add comment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to add comment",
    });
  }
};
const getComments = async (req, res) => {
  try {
    const { id } = req.params;
    const task = await prisma.task.findFirst({
      where: {
        id,
        project: {
          organizationId: req.user.organizationId,
        },
      },
    });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization",
      });
    }
    const comments = await prisma.taskComment.findMany({
      where: {
        taskId: id,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });
    return res.status(200).json({
      success: true,
      count: comments.length,
      comments,
    });
  } catch (error) {
    console.error("Get comments error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch comments",
    });
  }
};
const getTaskActivityLogs = async (req, res) => {
  try {
    const { id } = req.params;

    const task = await prisma.task.findFirst({
      where: {
        id,
        project: {
          organizationId: req.user.organizationId,
        },
      },
    });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization",
      });
    }
    const activityLogs = await prisma.activityLog.findMany({
      where: {
        taskId: id,
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    return res.status(200).json({
      success: true,
      count: activityLogs.length,
      activityLogs,
    });
  } catch (error) {
    console.error("Get activity logs error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch activity logs",
    });
  }
};
module.exports = {
  createTask,
  getTasks,
  updateTask,
  deleteTask,
  addComment,
  getComments,
  getTaskActivityLogs,
};
