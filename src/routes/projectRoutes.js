const express = require("express");
const router = express.Router();
const {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
} = require("../controllers/projectController");
const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
/**
 * @swagger
 * tags:
 *   name: Projects
 *   description: Project management within organizations
 */
/**
 * @swagger
 * /projects:
 *   get:
 *     summary: Get all projects in your organization
 *     tags: [Projects]
 *     responses:
 *       200:
 *         description: Projects retrieved successfully
 *       401:
 *         description: Authentication required
 */
router.get("/", protect, getProjects);
/**
 * @swagger
 * /projects:
 *   post:
 *     summary: Create a new project
 *     tags: [Projects]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *             properties:
 *               name:
 *                 type: string
 *                 example: Website Development
 *               description:
 *                 type: string
 *                 example: Developing the company website
 *               status:
 *                 type: string
 *                 enum: [PLANNING, ACTIVE, ON_HOLD, COMPLETED]
 *               teamId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       201:
 *         description: Project created successfully
 *       400:
 *         description: Invalid project data
 *       403:
 *         description: Insufficient permissions
 */
router.post(
  "/",
  protect,
  authorize("ORG_ADMIN", "MANAGER"),
  createProject
);
/**
 * @swagger
 * /projects/{id}:
 *   put:
 *     summary: Update a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *               description:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [PLANNING, ACTIVE, ON_HOLD, COMPLETED]
 *               teamId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Project updated successfully
 *       404:
 *         description: Project not found
 *       403:
 *         description: Insufficient permissions
 */
router.put(
  "/:id",
  protect,
  authorize("ORG_ADMIN", "MANAGER"),
  updateProject
);
/**
 * @swagger
 * /projects/{id}:
 *   delete:
 *     summary: Delete a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Project deleted successfully
 *       404:
 *         description: Project not found
 *       403:
 *         description: Only organization admins can delete projects
 */
router.delete(
  "/:id",
  protect,
  authorize("ORG_ADMIN"),
  deleteProject
);
module.exports = router;
