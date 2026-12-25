const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const {
  createTeam,
  getTeams,
  getTeamById,
  updateTeam,
  deleteTeam,
  addTeamMember,
  removeTeamMember,
} = require("../controllers/teamController");
/**
 * @swagger
 * tags:
 *   name: Teams
 *   description: Team management and membership within organizations
 */
router.use(protect);
/**
 * @swagger
 * /teams:
 *   post:
 *     summary: Create a new team
 *     tags: [Teams]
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
 *                 example: Development Team
 *               description:
 *                 type: string
 *                 example: Handles software development
 *     responses:
 *       201:
 *         description: Team created successfully
 *       403:
 *         description: Only organization admins can create teams
 */
router.post("/", authorize("ORG_ADMIN"), createTeam);
/**
 * @swagger
 * /teams:
 *   get:
 *     summary: Get all teams in your organization
 *     tags: [Teams]
 *     responses:
 *       200:
 *         description: Teams retrieved successfully
 *       401:
 *         description: Authentication required
 */
router.get("/", getTeams);
/**
 * @swagger
 * /teams/{id}:
 *   get:
 *     summary: Get a team by ID
 *     tags: [Teams]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Team retrieved successfully
 *       404:
 *         description: Team not found
 */
router.get("/:id", getTeamById);
/**
 * @swagger
 * /teams/{id}:
 *   put:
 *     summary: Update a team
 *     tags: [Teams]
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
 *                 example: Updated Development Team
 *               description:
 *                 type: string
 *     responses:
 *       200:
 *         description: Team updated successfully
 *       403:
 *         description: Only organization admins can update teams
 *       404:
 *         description: Team not found
 */
router.put("/:id", authorize("ORG_ADMIN"), updateTeam);
/**
 * @swagger
 * /teams/{id}:
 *   delete:
 *     summary: Delete a team
 *     tags: [Teams]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Team deleted successfully
 *       403:
 *         description: Only organization admins can delete teams
 *       404:
 *         description: Team not found
 */
router.delete("/:id", authorize("ORG_ADMIN"), deleteTeam);
/**
 * @swagger
 * /teams/{id}/members:
 *   post:
 *     summary: Add a member to a team
 *     tags: [Teams]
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
 *             required:
 *               - userId
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *     responses:
 *       200:
 *         description: Team member added successfully
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Team or user not found
 */
router.post(
  "/:id/members",
  authorize("ORG_ADMIN", "MANAGER"),
  addTeamMember
);
/**
 * @swagger
 * /teams/{id}/members/{userId}:
 *   delete:
 *     summary: Remove a member from a team
 *     tags: [Teams]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Team member removed successfully
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Team member not found
 */
router.delete(
  "/:id/members/:userId",
  authorize("ORG_ADMIN", "MANAGER"),
  removeTeamMember
);
module.exports = router;
