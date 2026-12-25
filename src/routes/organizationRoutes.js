const express = require("express");
const router = express.Router();
const { protect } = require("../middleware/authMiddleware");
const { authorize } = require("../middleware/roleMiddleware");
const {
  createOrganization,
  getOrganizations,
  getOrganizationById,
  updateOrganization,
  deleteOrganization,
} = require("../controllers/organizationController");
/**
 * @swagger
 * tags:
 *   name: Organizations
 *   description: Organization management and tenant administration
 */
router.use(protect);
/**
 * @swagger
 * /organizations:
 *   post:
 *     summary: Create a new organization
 *     tags: [Organizations]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 example: Acme Corporation
 *     responses:
 *       201:
 *         description: Organization created successfully
 *       403:
 *         description: Only super admins can create organizations
 */
router.post("/", authorize("SUPER_ADMIN"), createOrganization);
/**
 * @swagger
 * /organizations:
 *   get:
 *     summary: Get all organizations
 *     tags: [Organizations]
 *     responses:
 *       200:
 *         description: Organizations retrieved successfully
 *       403:
 *         description: Only super admins can view all organizations
 */
router.get("/", authorize("SUPER_ADMIN"), getOrganizations);
/**
 * @swagger
 * /organizations/{id}:
 *   get:
 *     summary: Get an organization by ID
 *     tags: [Organizations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Organization retrieved successfully
 *       404:
 *         description: Organization not found
 */
router.get("/:id", getOrganizationById);
/**
 * @swagger
 * /organizations/{id}:
 *   put:
 *     summary: Update an organization
 *     tags: [Organizations]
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
 *                 example: Updated Organization
 *     responses:
 *       200:
 *         description: Organization updated successfully
 *       403:
 *         description: Insufficient permissions
 *       404:
 *         description: Organization not found
 */
router.put(
  "/:id",
  authorize("SUPER_ADMIN", "ORG_ADMIN"),
  updateOrganization
);
/**
 * @swagger
 * /organizations/{id}:
 *   delete:
 *     summary: Delete an organization
 *     tags: [Organizations]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Organization deleted successfully
 *       403:
 *         description: Only super admins can delete organizations
 *       404:
 *         description: Organization not found
 */
router.delete("/:id", authorize("SUPER_ADMIN"), deleteOrganization);
module.exports = router;
