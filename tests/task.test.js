require("dotenv").config();
const request = require("supertest");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const crypto = require("crypto");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
jest.setTimeout(60000);
describe("TaskFlow API", () => {
  let accessToken;
  let employeeToken;
  let managerToken;
  let secondOrgToken;
  let superAdminToken;
  let organization;
  let secondOrganization;
  let admin;
  let employee;
  let manager;
  let secondAdmin;
  let superAdmin;
  let managedUser;
  let project;
  let secondProject;
  let existingTask;
  let otherOrgTask;
  let createdTaskId;
  let uploadedAttachmentId;
  let createdOrganizationId;
  let createdTeamId;
  let secondTeamId;
  const taskIds = [];
  const userIds = [];
  beforeAll(async () => {
    organization = await prisma.organization.create({
      data: {
        name: "TaskFlow Test Organization",
      },
    });
    secondOrganization = await prisma.organization.create({
      data: {
        name: "TaskFlow Second Test Organization",
      },
    });
    admin = await prisma.user.create({
      data: {
        name: "Test Admin",
        email: `admin-${Date.now()}@test.com`,
        password: "test-password",
        role: "ORG_ADMIN",
        organizationId: organization.id,
      },
    });
    employee = await prisma.user.create({
      data: {
        name: "Test Employee",
        email: `employee-${Date.now()}@test.com`,
        password: "test-password",
        role: "EMPLOYEE",
        organizationId: organization.id,
      },
    });
    manager = await prisma.user.create({
      data: {
        name: "Test Manager",
        email: `manager-${Date.now()}@test.com`,
        password: "test-password",
        role: "MANAGER",
        organizationId: organization.id,
      },
    });
    secondAdmin = await prisma.user.create({
      data: {
        name: "Second Test Admin",
        email: `second-admin-${Date.now()}@test.com`,
        password: "test-password",
        role: "ORG_ADMIN",
        organizationId: secondOrganization.id,
      },
    });
    superAdmin = await prisma.user.create({
      data: {
        name: "Test Super Admin",
        email: `super-admin-${Date.now()}@test.com`,
        password: "test-password",
        role: "SUPER_ADMIN",
        organizationId: null,
      },
    });
    managedUser = await prisma.user.create({
      data: {
        name: "User Management Test",
        email: `managed-user-${Date.now()}@test.com`,
        password: "test-password",
        role: "EMPLOYEE",
        organizationId: organization.id,
      },
    });
    userIds.push(
      admin.id,
      employee.id,
      manager.id,
      secondAdmin.id,
      superAdmin.id,
      managedUser.id
    );
    project = await prisma.project.create({
      data: {
        name: "TaskFlow Test Project",
        description: "Temporary project for API testing",
        status: "ACTIVE",
        organizationId: organization.id,
      },
    });
    secondProject = await prisma.project.create({
      data: {
        name: "Second Test Project",
        description: "Temporary second project",
        status: "ACTIVE",
        organizationId: secondOrganization.id,
      },
    });
    existingTask = await prisma.task.create({
      data: {
        title: "Email Notification Integration Test",
        description: "Temporary task for automated testing",
        priority: "HIGH",
        status: "IN_PROGRESS",
        projectId: project.id,
        createdById: admin.id,
      },
    });
    otherOrgTask = await prisma.task.create({
      data: {
        title: "Second Organization Private Task",
        description: "Tenant isolation test",
        projectId: secondProject.id,
        createdById: secondAdmin.id,
      },
    });
    taskIds.push(existingTask.id, otherOrgTask.id);
    accessToken = jwt.sign(
      {
        userId: admin.id,
        role: "ORG_ADMIN",
        organizationId: organization.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    employeeToken = jwt.sign(
      {
        userId: employee.id,
        role: "EMPLOYEE",
        organizationId: organization.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    managerToken = jwt.sign(
      {
        userId: manager.id,
        role: "MANAGER",
        organizationId: organization.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    secondOrgToken = jwt.sign(
      {
        userId: secondAdmin.id,
        role: "ORG_ADMIN",
        organizationId: secondOrganization.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
    superAdminToken = jwt.sign(
      {
        userId: superAdmin.id,
        role: "SUPER_ADMIN",
        organizationId: null,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
  });
  afterAll(async () => {
    const attachments = await prisma.taskAttachment.findMany({
      where: {
        OR: [
          { taskId: { in: taskIds } },
          { uploadedById: { in: userIds } },
        ],
      },
      select: {
        storagePath: true,
      },
    });
    for (const attachment of attachments) {
      try {
        await fs.promises.unlink(attachment.storagePath);
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("Test file cleanup error:", error);
        }
      }
    }
    await prisma.taskAttachment.deleteMany({
      where: {
        OR: [
          { taskId: { in: taskIds } },
          { uploadedById: { in: userIds } },
        ],
      },
    });
    await prisma.taskComment.deleteMany({
      where: {
        OR: [
          { taskId: { in: taskIds } },
          { userId: { in: userIds } },
        ],
      },
    });
    await prisma.activityLog.deleteMany({
      where: {
        OR: [
          { taskId: { in: taskIds } },
          { userId: { in: userIds } },
        ],
      },
    });
    await prisma.task.deleteMany({
      where: {
        projectId: {
          in: [project.id, secondProject.id],
        },
      },
    });
    await prisma.project.deleteMany({
      where: {
        id: {
          in: [project.id, secondProject.id],
        },
      },
    });
    await prisma.teamMember.deleteMany({
      where: {
        userId: { in: userIds },
      },
    });
    await prisma.team.deleteMany({
      where: {
        organizationId: {
          in: [organization.id, secondOrganization.id],
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        id: { in: userIds },
      },
    });
    const organizationIds = [
      organization.id,
      secondOrganization.id,
    ];
    if (createdOrganizationId) {
      organizationIds.push(createdOrganizationId);
    }
    await prisma.organization.deleteMany({
      where: {
        id: {
          in: organizationIds,
        },
      },
    });
    await prisma.$disconnect();
  });
  test("GET / should return the welcome message", async () => {
    const response = await request(app).get("/");
    expect(response.statusCode).toBe(200);
    expect(response.text).toBe("Welcome to TaskFlow API!");
  });
  test("POST /organizations should reject unauthenticated requests", async () => {
    const response = await request(app)
      .post("/organizations")
      .send({
        name: "Unauthorized Organization",
      });
    expect(response.statusCode).toBe(401);
  });
  test("ORG_ADMIN should not be allowed to create organizations", async () => {
    const response = await request(app)
      .post("/organizations")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "Unauthorized Organization",
      });
    expect(response.statusCode).toBe(403);
  });
  test("POST /organizations should reject a missing name", async () => {
    const response = await request(app)
      .post("/organizations")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({});
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });
  test("POST /organizations should reject an empty organization name", async () => {
    const response = await request(app)
      .post("/organizations")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        name: "   ",
      });
    expect(response.statusCode).toBe(400);
  });
  test("SUPER_ADMIN should create an organization successfully", async () => {
    const response = await request(app)
      .post("/organizations")
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        name: "  TaskFlow Created Test Organization  ",
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Organization created successfully"
    );
    expect(response.body.organization.name).toBe(
      "TaskFlow Created Test Organization"
    );
    createdOrganizationId = response.body.organization.id;
  });
  test("GET /organizations should reject unauthenticated requests", async () => {
    const response = await request(app).get("/organizations");
    expect(response.statusCode).toBe(401);
  });
  test("ORG_ADMIN should not be allowed to view all organizations", async () => {
    const response = await request(app)
      .get("/organizations")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(403);
  });
  test("SUPER_ADMIN should retrieve all organizations", async () => {
    const response = await request(app)
      .get("/organizations")
      .set("Authorization", `Bearer ${superAdminToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.organizations)).toBe(true);
    const organizationIds = response.body.organizations.map(
      (item) => item.id
    );
    expect(organizationIds).toContain(organization.id);
    expect(organizationIds).toContain(secondOrganization.id);
    expect(organizationIds).toContain(createdOrganizationId);
  });
  test("GET /organizations/:id should allow an admin to view their own organization", async () => {
    const response = await request(app)
      .get(`/organizations/${organization.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.organization.id).toBe(organization.id);
    expect(response.body.organization._count).toBeDefined();
  });
  test("GET /organizations/:id should reject access to another organization's data", async () => {
    const response = await request(app)
      .get(`/organizations/${secondOrganization.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(403);
    expect(response.body.success).toBe(false);
  });
  test("SUPER_ADMIN should be able to view another organization", async () => {
    const response = await request(app)
      .get(`/organizations/${secondOrganization.id}`)
      .set("Authorization", `Bearer ${superAdminToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.organization.id).toBe(
      secondOrganization.id
    );
  });
  test("GET /organizations/:id should return 404 for a missing organization", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .get(`/organizations/${missingId}`)
      .set("Authorization", `Bearer ${superAdminToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("PUT /organizations/:id should update an organization's name", async () => {
    const response = await request(app)
      .put(`/organizations/${organization.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "  Updated TaskFlow Test Organization  ",
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Organization updated successfully"
    );
    expect(response.body.organization.name).toBe(
      "Updated TaskFlow Test Organization"
    );
  });
  test("ORG_ADMIN should not update another organization's name", async () => {
    const response = await request(app)
      .put(`/organizations/${secondOrganization.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "Unauthorized Organization Update",
      });
    expect(response.statusCode).toBe(403);
  });
  test("PUT /organizations/:id should reject an empty name", async () => {
    const response = await request(app)
      .put(`/organizations/${organization.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "   ",
      });
    expect(response.statusCode).toBe(400);
  });
  test("PUT /organizations/:id should return 404 for a missing organization", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .put(`/organizations/${missingId}`)
      .set("Authorization", `Bearer ${superAdminToken}`)
      .send({
        name: "Missing Organization",
      });
    expect(response.statusCode).toBe(404);
  });
  test("ORG_ADMIN should not be allowed to delete organizations", async () => {
    const response = await request(app)
      .delete(`/organizations/${organization.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(403);
    const organizationStillExists =
      await prisma.organization.findUnique({
        where: {
          id: organization.id,
        },
      });
    expect(organizationStillExists).not.toBeNull();
  });
  test("SUPER_ADMIN should receive 404 when deleting a missing organization", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .delete(`/organizations/${missingId}`)
      .set("Authorization", `Bearer ${superAdminToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("SUPER_ADMIN should delete an organization successfully", async () => {
    expect(createdOrganizationId).toBeDefined();
    const response = await request(app)
      .delete(`/organizations/${createdOrganizationId}`)
      .set("Authorization", `Bearer ${superAdminToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Organization deleted successfully"
    );
    const deletedOrganization =
      await prisma.organization.findUnique({
        where: {
          id: createdOrganizationId,
        },
      });
    expect(deletedOrganization).toBeNull();
  });
  test("POST /teams should reject unauthenticated requests", async () => {
    const response = await request(app)
      .post("/teams")
      .send({
        name: "Unauthorized Team",
      });
    expect(response.statusCode).toBe(401);
  });
  test("EMPLOYEE should not be allowed to create teams", async () => {
    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${employeeToken}`)
      .send({
        name: "Unauthorized Team",
      });
    expect(response.statusCode).toBe(403);
  });
  test("POST /teams should reject a missing name", async () => {
    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });
  test("POST /teams should reject an empty team name", async () => {
    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "   ",
      });
    expect(response.statusCode).toBe(400);
  });
  test("ORG_ADMIN should create a team successfully", async () => {
    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "  TaskFlow Development Team  ",
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Team created successfully"
    );
    expect(response.body.team.name).toBe(
      "TaskFlow Development Team"
    );
    expect(response.body.team.organizationId).toBe(
      organization.id
    );
    createdTeamId = response.body.team.id;
  });
  test("Another ORG_ADMIN should create a team in their own organization", async () => {
    const response = await request(app)
      .post("/teams")
      .set("Authorization", `Bearer ${secondOrgToken}`)
      .send({
        name: "Second Organization Team",
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.team.organizationId).toBe(
      secondOrganization.id
    );
    secondTeamId = response.body.team.id;
  });
  test("GET /teams should reject unauthenticated requests", async () => {
    const response = await request(app).get("/teams");
    expect(response.statusCode).toBe(401);
  });
  test("GET /teams should return only teams from the user's organization", async () => {
    const response = await request(app)
      .get("/teams")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.teams)).toBe(true);
    expect(response.body.count).toBeGreaterThan(0);
    const teamIds = response.body.teams.map((team) => team.id);
    expect(teamIds).toContain(createdTeamId);
    expect(teamIds).not.toContain(secondTeamId);
  });
  test("GET /teams/:id should return a team with its members and counts", async () => {
    const response = await request(app)
      .get(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.team.id).toBe(createdTeamId);
    expect(response.body.team.name).toBe(
      "TaskFlow Development Team"
    );
    expect(Array.isArray(response.body.team.members)).toBe(true);
    expect(response.body.team._count).toBeDefined();
  });
  test("GET /teams/:id should reject another organization's team", async () => {
    const response = await request(app)
      .get(`/teams/${secondTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("GET /teams/:id should return 404 for a missing team", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .get(`/teams/${missingId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("EMPLOYEE should not be allowed to update teams", async () => {
    const response = await request(app)
      .put(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${employeeToken}`)
      .send({
        name: "Unauthorized Update",
      });
    expect(response.statusCode).toBe(403);
  });
  test("PUT /teams/:id should reject an empty name", async () => {
    const response = await request(app)
      .put(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "   ",
      });
    expect(response.statusCode).toBe(400);
  });
  test("PUT /teams/:id should update a team successfully", async () => {
    const response = await request(app)
      .put(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "  Updated Development Team  ",
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Team updated successfully"
    );
    expect(response.body.team.name).toBe(
      "Updated Development Team"
    );
  });
  test("PUT /teams/:id should reject another organization's team", async () => {
    const response = await request(app)
      .put(`/teams/${secondTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "Unauthorized Team Update",
      });
    expect(response.statusCode).toBe(404);
  });
  test("POST /teams/:id/members should reject a missing userId", async () => {
    const response = await request(app)
      .post(`/teams/${createdTeamId}/members`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});
    expect(response.statusCode).toBe(400);
  });
  test("POST /teams/:id/members should reject a missing team", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .post(`/teams/${missingId}/members`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        userId: employee.id,
      });
    expect(response.statusCode).toBe(404);
  });
  test("POST /teams/:id/members should reject a user from another organization", async () => {
    const response = await request(app)
      .post(`/teams/${createdTeamId}/members`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        userId: secondAdmin.id,
      });
    expect(response.statusCode).toBe(404);
    expect(response.body.message).toBe(
      "User not found in your organization"
    );
  });
  test("POST /teams/:id/members should reject another organization's team", async () => {
    const response = await request(app)
      .post(`/teams/${secondTeamId}/members`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        userId: employee.id,
      });
    expect(response.statusCode).toBe(404);
  });
  test("EMPLOYEE should not be allowed to add team members", async () => {
    const response = await request(app)
      .post(`/teams/${createdTeamId}/members`)
      .set("Authorization", `Bearer ${employeeToken}`)
      .send({
        userId: employee.id,
      });
    expect(response.statusCode).toBe(403);
  });
  test("MANAGER should be allowed to add a team member", async () => {
    const response = await request(app)
      .post(`/teams/${createdTeamId}/members`)
      .set("Authorization", `Bearer ${managerToken}`)
      .send({
        userId: employee.id,
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Team member added successfully"
    );
    expect(response.body.membership.userId).toBe(employee.id);
    expect(response.body.membership.teamId).toBe(createdTeamId);
  });
  test("POST /teams/:id/members should reject duplicate membership", async () => {
    const response = await request(app)
      .post(`/teams/${createdTeamId}/members`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        userId: employee.id,
      });
    expect(response.statusCode).toBe(409);
    expect(response.body.success).toBe(false);
  });
  test("GET /teams/:id should include the added team member", async () => {
    const response = await request(app)
      .get(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    const member = response.body.team.members.find(
      (item) => item.userId === employee.id
    );
    expect(member).toBeDefined();
    expect(member.user.id).toBe(employee.id);
    expect(member.user.email).toBe(employee.email);
    expect(member.user.role).toBe("EMPLOYEE");
  });
  test("MANAGER should be allowed to remove a team member", async () => {
    const response = await request(app)
      .delete(
        `/teams/${createdTeamId}/members/${employee.id}`
      )
      .set("Authorization", `Bearer ${managerToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Team member removed successfully"
    );
  });
  test("DELETE /teams/:id/members/:userId should return 404 when membership does not exist", async () => {
    const response = await request(app)
      .delete(
        `/teams/${createdTeamId}/members/${employee.id}`
      )
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("DELETE /teams/:id/members/:userId should reject another organization's team", async () => {
    const response = await request(app)
      .delete(
        `/teams/${secondTeamId}/members/${secondAdmin.id}`
      )
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("EMPLOYEE should not be allowed to delete teams", async () => {
    const response = await request(app)
      .delete(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${employeeToken}`);

    expect(response.statusCode).toBe(403);
  });
  test("DELETE /teams/:id should reject another organization's team", async () => {
    const response = await request(app)
      .delete(`/teams/${secondTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("DELETE /teams/:id should return 404 for a missing team", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .delete(`/teams/${missingId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("ORG_ADMIN should delete a team successfully", async () => {
    const response = await request(app)
      .delete(`/teams/${createdTeamId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Team deleted successfully"
    );
    const deletedTeam = await prisma.team.findUnique({
      where: {
        id: createdTeamId,
      },
    });
    expect(deletedTeam).toBeNull();
  });
  test("GET /users should reject unauthenticated requests", async () => {
    const response = await request(app).get("/users");
    expect(response.statusCode).toBe(401);
  });
  test("GET /users should return users from the authenticated user's organization", async () => {
    const response = await request(app)
      .get("/users")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.users)).toBe(true);
    expect(response.body.count).toBe(response.body.users.length);
    const returnedUserIds = response.body.users.map(
      (user) => user.id
    );
    expect(returnedUserIds).toContain(admin.id);
    expect(returnedUserIds).toContain(employee.id);
    expect(returnedUserIds).toContain(manager.id);
    expect(returnedUserIds).toContain(managedUser.id);
    expect(returnedUserIds).not.toContain(secondAdmin.id);
    response.body.users.forEach((user) => {
      expect(user.password).toBeUndefined();
      expect(user.organizationId).toBeUndefined();
    });
  });
  test("EMPLOYEE should be allowed to view users in their organization", async () => {
    const response = await request(app)
      .get("/users")
      .set("Authorization", `Bearer ${employeeToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
  });
  test("GET /users/:id should reject unauthenticated requests", async () => {
    const response = await request(app).get(
      `/users/${managedUser.id}`
    );
    expect(response.statusCode).toBe(401);
  });
  test("GET /users/:id should return a user from the same organization", async () => {
    const response = await request(app)
      .get(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.user.id).toBe(managedUser.id);
    expect(response.body.user.name).toBe(
      "User Management Test"
    );
    expect(response.body.user.email).toBe(managedUser.email);
    expect(response.body.user.role).toBe("EMPLOYEE");
    expect(response.body.user.organizationId).toBe(
      organization.id
    );
    expect(response.body.user.password).toBeUndefined();
  });
  test("GET /users/:id should reject access to another organization's user", async () => {
    const response = await request(app)
      .get(`/users/${secondAdmin.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "User not found in your organization"
    );
  });
  test("GET /users/:id should return 404 for a missing user", async () => {
    const missingId = crypto.randomUUID();

    const response = await request(app)
      .get(`/users/${missingId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });
  test("PUT /users/:id should reject unauthenticated requests", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .send({
        name: "Updated User",
      });
    expect(response.statusCode).toBe(401);
  });
  test("EMPLOYEE should not be allowed to update users", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${employeeToken}`)
      .send({
        name: "Unauthorized Update",
      });
    expect(response.statusCode).toBe(403);
  });
  test("PUT /users/:id should update a user's name, email and role", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "  Updated Management User  ",
        email: "  updated-management@test.com  ",
        role: "MANAGER",
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "User updated successfully"
    );
    expect(response.body.user.id).toBe(managedUser.id);
    expect(response.body.user.name).toBe(
      "Updated Management User"
    );
    expect(response.body.user.email).toBe(
      "updated-management@test.com"
    );
    expect(response.body.user.role).toBe("MANAGER");
    expect(response.body.user.organizationId).toBe(
      organization.id
    );
    expect(response.body.user.password).toBeUndefined();
  });
  test("PUT /users/:id should reject an empty name", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "   ",
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Name cannot be empty");
  });
  test("PUT /users/:id should reject an empty email", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        email: "   ",
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.message).toBe(
      "A valid email is required"
    );
  });
  test("PUT /users/:id should reject an invalid email format", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        email: "invalid-email",
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "Invalid email address"
    );
  });
  test("PUT /users/:id should reject an email already used in the organization", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        email: admin.email,
      });
    expect(response.statusCode).toBe(409);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "Email is already used in your organization"
    );
  });
  test("PUT /users/:id should reject an invalid role", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        role: "SUPER_ADMIN",
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Invalid role");
  });
  test("PUT /users/:id should reject an empty update", async () => {
    const response = await request(app)
      .put(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({});
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "No valid fields provided for update"
    );
  });
  test("PUT /users/:id should reject another organization's user", async () => {
    const response = await request(app)
      .put(`/users/${secondAdmin.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "Unauthorized User Update",
      });
    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });
  test("PUT /users/:id should return 404 for a missing user", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .put(`/users/${missingId}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        name: "Missing User",
      });
    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });
  test("DELETE /users/:id should reject unauthenticated requests", async () => {
    const response = await request(app).delete(
      `/users/${managedUser.id}`
    );
    expect(response.statusCode).toBe(401);
  });
  test("EMPLOYEE should not be allowed to delete users", async () => {
    const response = await request(app)
      .delete(`/users/${managedUser.id}`)
      .set("Authorization", `Bearer ${employeeToken}`);
    expect(response.statusCode).toBe(403);
  });
  test("ORG_ADMIN should not be allowed to delete their own account", async () => {
    const response = await request(app)
      .delete(`/users/${admin.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe(
      "You cannot delete your own account"
    );
    const adminStillExists = await prisma.user.findUnique({
      where: {
        id: admin.id,
      },
    });
    expect(adminStillExists).not.toBeNull();
  });
  test("DELETE /users/:id should reject another organization's user", async () => {
    const response = await request(app)
      .delete(`/users/${secondAdmin.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });
  test("DELETE /users/:id should return 404 for a missing user", async () => {
    const missingId = crypto.randomUUID();
    const response = await request(app)
      .delete(`/users/${missingId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
    expect(response.body.success).toBe(false);
  });
  test("ORG_ADMIN should delete another user successfully", async () => {
    const userToDelete = await prisma.user.create({
      data: {
        name: "User To Delete",
        email: `delete-user-${Date.now()}@test.com`,
        password: "test-password",
        role: "EMPLOYEE",
        organizationId: organization.id,
      },
    });
    userIds.push(userToDelete.id);
    const response = await request(app)
      .delete(`/users/${userToDelete.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "User deleted successfully"
    );
    const deletedUser = await prisma.user.findUnique({
      where: {
        id: userToDelete.id,
      },
    });
    expect(deletedUser).toBeNull();
  });
  test("GET /tasks should reject requests without authentication", async () => {
    const response = await request(app).get("/tasks");
    expect(response.statusCode).toBe(401);
  });
  test("GET /tasks should return tasks for an authenticated user", async () => {
    const response = await request(app)
      .get("/tasks")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.tasks)).toBe(true);
  });
  test("GET /tasks should reject invalid pagination", async () => {
    const response = await request(app)
      .get("/tasks?page=0&limit=10")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });
  test("GET /tasks should reject a limit greater than 100", async () => {
    const response = await request(app)
      .get("/tasks?limit=101")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
  });
  test("GET /tasks should search tasks by title", async () => {
    const response = await request(app)
      .get("/tasks?search=Email")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.tasks.length).toBeGreaterThan(0);
    expect(response.body.tasks[0].title).toContain("Email");
  });
  test("GET /tasks should filter tasks by priority", async () => {
    const response = await request(app)
      .get("/tasks?priority=HIGH")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    response.body.tasks.forEach((task) => {
      expect(task.priority).toBe("HIGH");
    });
  });
  test("GET /tasks should filter tasks by status", async () => {
    const response = await request(app)
      .get("/tasks?status=IN_PROGRESS")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    response.body.tasks.forEach((task) => {
      expect(task.status).toBe("IN_PROGRESS");
    });
  });
  test("GET /tasks should combine search, priority and status filters", async () => {
    const response = await request(app)
      .get("/tasks?search=Email&priority=HIGH&status=IN_PROGRESS")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.tasks.length).toBeGreaterThan(0);
    response.body.tasks.forEach((task) => {
      expect(task.title).toContain("Email");
      expect(task.priority).toBe("HIGH");
      expect(task.status).toBe("IN_PROGRESS");
    });
  });
  test("GET /tasks should reject an invalid status", async () => {
    const response = await request(app)
      .get("/tasks?status=INVALID")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
  });
  test("GET /tasks should reject an invalid priority", async () => {
    const response = await request(app)
      .get("/tasks?priority=INVALID")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
  });
  test("GET /tasks should reject an invalid sorting field", async () => {
    const response = await request(app)
      .get("/tasks?sortBy=password")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
  });
  test("GET /tasks should not return tasks from another organization", async () => {
    const response = await request(app)
      .get("/tasks")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    const taskIdsReturned = response.body.tasks.map(
      (task) => task.id
    );
    expect(taskIdsReturned).toContain(existingTask.id);
    expect(taskIdsReturned).not.toContain(otherOrgTask.id);
  });
  test("GET /tasks should not expose another organization's task through search", async () => {
    const response = await request(app)
      .get("/tasks?search=Second Organization Private Task")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.tasks).toHaveLength(0);
  });
  test("EMPLOYEE should not be allowed to create tasks", async () => {
    const response = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${employeeToken}`)
      .send({
        title: "Unauthorized Task",
        projectId: project.id,
      });
    expect(response.statusCode).toBe(403);
  });
  test("POST /tasks should reject a missing title", async () => {
    const response = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        projectId: project.id,
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });
  test("POST /tasks should reject a missing projectId", async () => {
    const response = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "Task Without Project",
      });
    expect(response.statusCode).toBe(400);
  });
  test("POST /tasks should reject a project from another organization", async () => {
    const response = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "Cross Organization Task",
        projectId: secondProject.id,
      });
    expect(response.statusCode).toBe(404);
  });
  test("POST /tasks should create a task successfully", async () => {
    const response = await request(app)
      .post("/tasks")
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "TaskFlow CRUD Test",
        description: "Testing task creation",
        priority: "HIGH",
        projectId: project.id,
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.task.title).toBe("TaskFlow CRUD Test");
    expect(response.body.task.priority).toBe("HIGH");
    createdTaskId = response.body.task.id;
    taskIds.push(createdTaskId);
  });
  test("PUT /tasks/:id should update a task successfully", async () => {
    const response = await request(app)
      .put(`/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "Updated TaskFlow CRUD Test",
        description: "Updated task description",
        status: "IN_PROGRESS",
        priority: "URGENT",
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.task.title).toBe(
      "Updated TaskFlow CRUD Test"
    );
    expect(response.body.task.status).toBe("IN_PROGRESS");
    expect(response.body.task.priority).toBe("URGENT");
  });
  test("PUT /tasks/:id should reject a task from another organization", async () => {
    const response = await request(app)
      .put(`/tasks/${otherOrgTask.id}`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        title: "Unauthorized Update",
      });
    expect(response.statusCode).toBe(404);
  });
  test("POST /tasks/:id/comments should reject empty content", async () => {
    const response = await request(app)
      .post(`/tasks/${existingTask.id}/comments`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        content: "   ",
      });
    expect(response.statusCode).toBe(400);
  });
  test("POST /tasks/:id/comments should create a comment", async () => {
    const response = await request(app)
      .post(`/tasks/${existingTask.id}/comments`)
      .set("Authorization", `Bearer ${accessToken}`)
      .send({
        content: "This is a test comment.",
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.comment.content).toBe(
      "This is a test comment."
    );
  });
  test("GET /tasks/:id/comments should return task comments", async () => {
    const response = await request(app)
      .get(`/tasks/${existingTask.id}/comments`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.comments.length).toBeGreaterThan(0);
  });
  test("GET /tasks/:id/comments should reject another organization's task", async () => {
    const response = await request(app)
      .get(`/tasks/${otherOrgTask.id}/comments`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("GET /tasks/:id/activity should return activity logs", async () => {
    const response = await request(app)
      .get(`/tasks/${existingTask.id}/activity`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.activityLogs)).toBe(true);
  });
  test("GET /tasks/:id/activity should reject another organization's task", async () => {
    const response = await request(app)
      .get(`/tasks/${otherOrgTask.id}/activity`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("POST /tasks/:id/attachments should reject unauthenticated uploads", async () => {
    const response = await request(app)
      .post(`/tasks/${existingTask.id}/attachments`);
    expect(response.statusCode).toBe(401);
  });
  test("POST /tasks/:id/attachments should reject requests without a file", async () => {
    const response = await request(app)
      .post(`/tasks/${existingTask.id}/attachments`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Please upload a file.");
  });
  test("POST /tasks/:id/attachments should upload a PDF successfully", async () => {
    const response = await request(app)
      .post(`/tasks/${existingTask.id}/attachments`)
      .set("Authorization", `Bearer ${accessToken}`)
      .attach(
        "file",
        Buffer.from(
          "%PDF-1.4\nTaskFlow attachment test content\n%%EOF"
        ),
        {
          filename: "taskflow-test.pdf",
          contentType: "application/pdf",
        }
      );
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Attachment uploaded successfully."
    );
    expect(response.body.attachment.originalName).toBe(
      "taskflow-test.pdf"
    );
    expect(response.body.attachment.mimeType).toBe(
      "application/pdf"
    );
    expect(response.body.attachment.taskId).toBe(existingTask.id);

    uploadedAttachmentId = response.body.attachment.id;
  });
  test("GET /tasks/:id/attachments should return task attachments", async () => {
    const response = await request(app)
      .get(`/tasks/${existingTask.id}/attachments`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.count).toBeGreaterThan(0);
    const attachmentIds = response.body.attachments.map(
      (attachment) => attachment.id
    );
    expect(attachmentIds).toContain(uploadedAttachmentId);
  });
  test("GET /tasks/:id/attachments should reject another organization's task", async () => {
    const response = await request(app)
      .get(`/tasks/${otherOrgTask.id}/attachments`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("DELETE /tasks/:id/attachments/:attachmentId should reject another organization's access", async () => {
    const response = await request(app)
      .delete(
        `/tasks/${existingTask.id}/attachments/${uploadedAttachmentId}`
      )
      .set("Authorization", `Bearer ${secondOrgToken}`);
    expect(response.statusCode).toBe(404);
    const attachment = await prisma.taskAttachment.findUnique({
      where: {
        id: uploadedAttachmentId,
      },
    });
    expect(attachment).not.toBeNull();
  });
  test("DELETE /tasks/:id/attachments/:attachmentId should delete an attachment successfully", async () => {
    const attachmentBeforeDelete =
      await prisma.taskAttachment.findUnique({
        where: {
          id: uploadedAttachmentId,
        },
      });
    expect(attachmentBeforeDelete).not.toBeNull();
    const response = await request(app)
      .delete(
        `/tasks/${existingTask.id}/attachments/${uploadedAttachmentId}`
      )
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe(
      "Attachment deleted successfully."
    );
    const deletedAttachment =
      await prisma.taskAttachment.findUnique({
        where: {
          id: uploadedAttachmentId,
        },
      });
    expect(deletedAttachment).toBeNull();
    expect(
      fs.existsSync(attachmentBeforeDelete.storagePath)
    ).toBe(false);
  });
  test("EMPLOYEE should not be allowed to delete tasks", async () => {
    const response = await request(app)
      .delete(`/tasks/${existingTask.id}`)
      .set("Authorization", `Bearer ${employeeToken}`);
    expect(response.statusCode).toBe(403);
  });
  test("DELETE /tasks/:id should reject another organization's task", async () => {
    const response = await request(app)
      .delete(`/tasks/${otherOrgTask.id}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(404);
  });
  test("DELETE /tasks/:id should delete a task successfully", async () => {
    const response = await request(app)
      .delete(`/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${accessToken}`);
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    const deletedTask = await prisma.task.findUnique({
      where: {
        id: createdTaskId,
      },
    });
    expect(deletedTask).toBeNull();
  });
});