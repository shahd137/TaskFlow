require("dotenv").config();
const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
jest.setTimeout(60000);
describe("TaskFlow Projects API", () => {
  let organization;
  let secondOrganization;
  let admin;
  let manager;
  let employee;
  let secondAdmin;
  let adminToken;
  let managerToken;
  let employeeToken;
  let secondAdminToken;
  let team;
  let secondTeam;
  let projectFromOtherOrganization;
  let projectToUpdate;
  let projectToDelete;
  let projectManagerCannotDelete;
  const createdProjectIds = [];
  const createToken = (user) =>
    jwt.sign(
      {
        userId: user.id,
        role: user.role,
        organizationId: user.organizationId,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );
  beforeAll(async () => {
    organization = await prisma.organization.create({
      data: {
        name: `Project Test Organization ${Date.now()}`,
      },
    });
    secondOrganization = await prisma.organization.create({
      data: {
        name: `Project Second Organization ${Date.now()}`,
      },
    });
    admin = await prisma.user.create({
      data: {
        name: "Project Test Admin",
        email: `project-admin-${Date.now()}@test.com`,
        password: "test-password",
        role: "ORG_ADMIN",
        organizationId: organization.id,
      },
    });
    manager = await prisma.user.create({
      data: {
        name: "Project Test Manager",
        email: `project-manager-${Date.now()}@test.com`,
        password: "test-password",
        role: "MANAGER",
        organizationId: organization.id,
      },
    });
    employee = await prisma.user.create({
      data: {
        name: "Project Test Employee",
        email: `project-employee-${Date.now()}@test.com`,
        password: "test-password",
        role: "EMPLOYEE",
        organizationId: organization.id,
      },
    });
    secondAdmin = await prisma.user.create({
      data: {
        name: "Project Second Admin",
        email: `project-second-admin-${Date.now()}@test.com`,
        password: "test-password",
        role: "ORG_ADMIN",
        organizationId: secondOrganization.id,
      },
    });
    team = await prisma.team.create({
      data: {
        name: "Project Test Team",
        organizationId: organization.id,
      },
    });
    secondTeam = await prisma.team.create({
      data: {
        name: "Project Second Organization Team",
        organizationId: secondOrganization.id,
      },
    });
    projectFromOtherOrganization = await prisma.project.create({
      data: {
        name: "Private Project",
        organizationId: secondOrganization.id,
      },
    });
    projectToUpdate = await prisma.project.create({
      data: {
        name: "Project To Update",
        organizationId: organization.id,
      },
    });
    projectToDelete = await prisma.project.create({
      data: {
        name: "Project To Delete",
        organizationId: organization.id,
      },
    });
    projectManagerCannotDelete = await prisma.project.create({
      data: {
        name: "Manager Cannot Delete",
        organizationId: organization.id,
      },
    });
    adminToken = createToken(admin);
    managerToken = createToken(manager);
    employeeToken = createToken(employee);
    secondAdminToken = createToken(secondAdmin);
  });
  afterAll(async () => {
    if (!organization || !secondOrganization) {
      return;
    }
    const organizationIds = [
      organization.id,
      secondOrganization.id,
    ];
    await prisma.taskAttachment.deleteMany({
      where: {
        task: {
          project: {
            organizationId: {
              in: organizationIds,
            },
          },
        },
      },
    });
    await prisma.taskComment.deleteMany({
      where: {
        task: {
          project: {
            organizationId: {
              in: organizationIds,
            },
          },
        },
      },
    });
    await prisma.activityLog.deleteMany({
      where: {
        task: {
          project: {
            organizationId: {
              in: organizationIds,
            },
          },
        },
      },
    });
    await prisma.task.deleteMany({
      where: {
        project: {
          organizationId: {
            in: organizationIds,
          },
        },
      },
    });
    await prisma.project.deleteMany({
      where: {
        organizationId: {
          in: organizationIds,
        },
      },
    });
    await prisma.teamMember.deleteMany({
      where: {
        team: {
          organizationId: {
            in: organizationIds,
          },
        },
      },
    });
    await prisma.team.deleteMany({
      where: {
        organizationId: {
          in: organizationIds,
        },
      },
    });
    await prisma.user.deleteMany({
      where: {
        organizationId: {
          in: organizationIds,
        },
      },
    });
    await prisma.organization.deleteMany({
      where: {
        id: {
          in: organizationIds,
        },
      },
    });
  });
  describe("GET /projects", () => {
    test("should reject requests without authentication", async () => {
      const response = await request(app).get("/projects");
      expect(response.status).toBe(401);
    });
    test("should return projects belonging to the user's organization", async () => {
      const response = await request(app)
        .get("/projects")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.projects)).toBe(true);
      const otherOrganizationProject = response.body.projects.find(
        (project) => project.id === projectFromOtherOrganization.id
      );
      expect(otherOrganizationProject).toBeUndefined();
    });
    test("should include project task counts", async () => {
      const response = await request(app)
        .get("/projects")
        .set("Authorization", `Bearer ${adminToken}`);
      expect(response.status).toBe(200);
      const project = response.body.projects.find(
        (item) => item.id === projectToUpdate.id
      );
      expect(project).toBeDefined();
      expect(project._count).toBeDefined();
      expect(typeof project._count.tasks).toBe("number");
    });
  });
  describe("POST /projects", () => {
    test("should reject requests without authentication", async () => {
      const response = await request(app)
        .post("/projects")
        .send({
          name: "Unauthenticated Project",
        });
      expect(response.status).toBe(401);
    });
    test("should allow an organization admin to create a project", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Admin Created Project",
          description: "Created by an organization admin",
        });
      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.project.name).toBe("Admin Created Project");
      expect(response.body.project.organizationId).toBe(organization.id);
      expect(response.body.project.status).toBe("PLANNING");
      createdProjectIds.push(response.body.project.id);
    });
    test("should allow a manager to create a project", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${managerToken}`)
        .send({
          name: "Manager Created Project",
        });
      expect(response.status).toBe(201);
      expect(response.body.project.organizationId).toBe(organization.id);
      createdProjectIds.push(response.body.project.id);
    });
    test("should reject project creation by an employee", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${employeeToken}`)
        .send({
          name: "Employee Created Project",
        });
      expect(response.status).toBe(403);
    });
    test("should reject a missing project name", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          description: "Project without a name",
        });
      expect(response.status).toBe(400);
    });
    test("should reject an empty project name", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "   ",
        });
      expect(response.status).toBe(400);
    });
    test("should allow assigning a project to a team in the same organization", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Team Project",
          teamId: team.id,
        });
      expect(response.status).toBe(201);
      expect(response.body.project.teamId).toBe(team.id);
      createdProjectIds.push(response.body.project.id);
    });
    test("should reject assigning a project to a team from another organization", async () => {
      const response = await request(app)
        .post("/projects")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Invalid Team Project",
          teamId: secondTeam.id,
        });
      expect(response.status).toBe(404);
    });
  });
  describe("PUT /projects/:id", () => {
    test("should reject requests without authentication", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .send({
          name: "Updated Project",
        });
      expect(response.status).toBe(401);
    });
    test("should allow an organization admin to update a project", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Updated Project Name",
          description: "Updated description",
          status: "ACTIVE",
        });
      expect(response.status).toBe(200);
      expect(response.body.project.name).toBe("Updated Project Name");
      expect(response.body.project.status).toBe("ACTIVE");
      expect(response.body.project.description).toBe("Updated description");
    });
    test("should allow a manager to update a project", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${managerToken}`)
        .send({
          status: "ON_HOLD",
        });
      expect(response.status).toBe(200);
      expect(response.body.project.status).toBe("ON_HOLD");
    });
    test("should reject project updates by an employee", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${employeeToken}`)
        .send({
          name: "Employee Update",
        });
      expect(response.status).toBe(403);
    });
    test("should reject an invalid project status", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          status: "INVALID_STATUS",
        });
      expect(response.status).toBe(400);
    });
    test("should reject an empty project name", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "   ",
        });
      expect(response.status).toBe(400);
    });
    test("should reject updates with no valid fields", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({});
      expect(response.status).toBe(400);
    });
    test("should reject updating a project from another organization", async () => {
      const response = await request(app)
        .put(`/projects/${projectFromOtherOrganization.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Unauthorized Update",
        });
      expect(response.status).toBe(404);
    });
    test("should allow removing a project from its team", async () => {
      const response = await request(app)
        .put(`/projects/${projectToUpdate.id}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          teamId: null,
        });
      expect(response.status).toBe(200);
      expect(response.body.project.teamId).toBeNull();
    });
  });
  describe("DELETE /projects/:id", () => {
    test("should reject requests without authentication", async () => {
      const response = await request(app).delete(
        `/projects/${projectToDelete.id}`
      );
      expect(response.status).toBe(401);
    });
    test("should allow an organization admin to delete a project", async () => {
      const response = await request(app)
        .delete(`/projects/${projectToDelete.id}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      const deletedProject = await prisma.project.findUnique({
        where: {
          id: projectToDelete.id,
        },
      });
      expect(deletedProject).toBeNull();
    });
    test("should reject project deletion by a manager", async () => {
      const response = await request(app)
        .delete(`/projects/${projectManagerCannotDelete.id}`)
        .set("Authorization", `Bearer ${managerToken}`);
      expect(response.status).toBe(403);
    });
    test("should reject project deletion by an employee", async () => {
      const response = await request(app)
        .delete(`/projects/${projectManagerCannotDelete.id}`)
        .set("Authorization", `Bearer ${employeeToken}`);
      expect(response.status).toBe(403);
    });
    test("should not allow deleting a project from another organization", async () => {
      const response = await request(app)
        .delete(`/projects/${projectFromOtherOrganization.id}`)
        .set("Authorization", `Bearer ${adminToken}`);
      expect(response.status).toBe(404);
    });
  });
});
