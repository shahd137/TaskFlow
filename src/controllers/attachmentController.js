const prisma = require("../config/prisma");
const fs = require("fs");
const removeUploadedFile = async (filePath) => {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("File cleanup error:", error);
    }
  }
};
const validateFileSignature = async (file) => {
  const extension = require("path")
    .extname(file.originalname)
    .toLowerCase();
  const fileHandle = await fs.promises.open(file.path, "r");
  try {
    const buffer = Buffer.alloc(8);
    const { bytesRead } = await fileHandle.read(buffer, 0, 8, 0);
    const header = buffer.subarray(0, bytesRead);
    switch (extension) {
      case ".pdf":
        return header.subarray(0, 5).toString() === "%PDF-";
      case ".png":
        return (
          header.length >= 8 &&
          header.equals(
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
          )
        );
      case ".jpg":
      case ".jpeg":
        return (
          header.length >= 3 &&
          header[0] === 0xff &&
          header[1] === 0xd8 &&
          header[2] === 0xff
        );
      case ".doc":
        return (
          header.length >= 8 &&
          header.equals(
            Buffer.from([
              0xd0, 0xcf, 0x11, 0xe0,
              0xa1, 0xb1, 0x1a, 0xe1,
            ])
          )
        );
      case ".docx":
        return (
          header.length >= 4 &&
          header[0] === 0x50 &&
          header[1] === 0x4b &&
          header[2] === 0x03 &&
          header[3] === 0x04
        );
      default:
        return false;
    }
  } finally {
    await fileHandle.close();
  }
};
const uploadAttachment = async (req, res) => {
  try {
    const { id: taskId } = req.params;
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a file.",
      });
    }
    const validSignature = await validateFileSignature(req.file);
    if (!validSignature) {
      await removeUploadedFile(req.file.path);
      return res.status(400).json({
        success: false,
        message: "File contents do not match the declared file type.",
      });
    }
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        project: {
          organizationId: req.user.organizationId,
        },
      },
    });
    if (!task) {
      await removeUploadedFile(req.file.path);
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization.",
      });
    }
    const attachment = await prisma.taskAttachment.create({
      data: {
        originalName: req.file.originalname,
        filename: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        storagePath: req.file.path,
        taskId: task.id,
        uploadedById: req.user.userId,
      },
    });
    return res.status(201).json({
      success: true,
      message: "Attachment uploaded successfully.",
      attachment,
    });
  } catch (error) {
    console.error("Attachment upload error:", error);

    if (req.file) {
      await removeUploadedFile(req.file.path);
    }
    return res.status(500).json({
      success: false,
      message: "Failed to upload attachment.",
    });
  }
};
const getTaskAttachments = async (req, res) => {
  try {
    const { id: taskId } = req.params;
    const task = await prisma.task.findFirst({
      where: {
        id: taskId,
        project: {
          organizationId: req.user.organizationId,
        },
      },
    });
    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found in your organization.",
      });
    }
    const attachments = await prisma.taskAttachment.findMany({
      where: {
        taskId: task.id,
      },
      select: {
        id: true,
        originalName: true,
        filename: true,
        mimeType: true,
        size: true,
        uploadedById: true,
        createdAt: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    return res.status(200).json({
      success: true,
      count: attachments.length,
      attachments,
    });
  } catch (error) {
    console.error("Get attachments error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve attachments.",
    });
  }
};
const deleteAttachment = async (req, res) => {
  try {
    const { id: taskId, attachmentId } = req.params;
    const attachment = await prisma.taskAttachment.findFirst({
      where: {
        id: attachmentId,
        taskId,
        task: {
          project: {
            organizationId: req.user.organizationId,
          },
        },
      },
    });
    if (!attachment) {
      return res.status(404).json({
        success: false,
        message: "Attachment not found in your organization.",
      });
    }
    const isUploader =
      attachment.uploadedById === req.user.userId;
    const canDeleteOthers =
      ["SUPER_ADMIN", "ORG_ADMIN", "MANAGER"].includes(req.user.role);
    if (!isUploader && !canDeleteOthers) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own attachments.",
      });
    }
    await fs.promises.unlink(attachment.storagePath).catch((error) => {
      if (error.code !== "ENOENT") {
        throw error;
      }
    });
    await prisma.taskAttachment.delete({
      where: {
        id: attachment.id,
      },
    });
    return res.status(200).json({
      success: true,
      message: "Attachment deleted successfully.",
    });
  } catch (error) {
    console.error("Delete attachment error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete attachment.",
    });
  }
};
module.exports = {
  uploadAttachment,
  getTaskAttachments,
  deleteAttachment,
};
