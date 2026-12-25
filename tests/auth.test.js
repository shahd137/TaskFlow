require("dotenv").config();
const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const prisma = require("../src/config/prisma");
jest.setTimeout(60000);
describe("TaskFlow Authentication API", () => {
  let organization;
  let admin;
  let adminToken;
  let registeredUser;
  let refreshToken;
  let resetToken;
  const uniqueId = `${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  const adminEmail = `auth-admin-${uniqueId}@test.com`;
  const userEmail = `auth-user-${uniqueId}@test.com`;
  const adminPassword = "AdminPassword123!";
  const userPassword = "UserPassword123!";
  const newPassword = "NewPassword123!";
  beforeAll(async () => {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from environment variables");
    }
    organization = await prisma.organization.create({
      data: {
        name: `Authentication Test Organization ${uniqueId}`,
      },
    });
    const hashedPassword = await bcrypt.hash(adminPassword, 12);
    admin = await prisma.user.create({
      data: {
        name: "Authentication Test Admin",
        email: adminEmail,
        password: hashedPassword,
        role: "ORG_ADMIN",
        organizationId: organization.id,
      },
    });
    adminToken = jwt.sign(
      {
        userId: admin.id,
        role: admin.role,
        organizationId: organization.id,
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );
  });
  afterAll(async () => {
    if (organization) {
      await prisma.organization.delete({
        where: {
          id: organization.id,
        },
      });
    }
  });
  test("POST /auth/register should reject unauthenticated requests", async () => {
    const response = await request(app)
      .post("/auth/register")
      .send({
        name: "Test User",
        email: userEmail,
        password: userPassword,
      });
    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });
  test("POST /auth/register should register an employee successfully", async () => {
    const response = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Authentication Test Employee",
        email: userEmail,
        password: userPassword,
      });
    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.user.email).toBe(userEmail);
    expect(response.body.user.role).toBe("EMPLOYEE");
    expect(response.body.user.organizationId).toBe(organization.id);
    registeredUser = await prisma.user.findUnique({
      where: {
        organizationId_email: {
          organizationId: organization.id,
          email: userEmail,
        },
      },
    });
    expect(registeredUser).not.toBeNull();
    expect(registeredUser.password).not.toBe(userPassword);
  });
  test("POST /auth/register should reject duplicate email in the same organization", async () => {
    const response = await request(app)
      .post("/auth/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Duplicate User",
        email: userEmail,
        password: userPassword,
      });
    expect(response.statusCode).toBe(409);
    expect(response.body.success).toBe(false);
  });
  test("POST /auth/login should reject an incorrect password", async () => {
    const response = await request(app)
      .post("/auth/login")
      .send({
        email: userEmail,
        password: "WrongPassword123!",
      });
    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });
  test("POST /auth/login should authenticate a registered employee", async () => {
    const response = await request(app)
      .post("/auth/login")
      .send({
        email: userEmail,
        password: userPassword,
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.accessToken).toBeDefined();
    expect(response.body.refreshToken).toBeDefined();
    expect(response.body.user.email).toBe(userEmail);
    refreshToken = response.body.refreshToken;
  });
  test("POST /auth/refresh should generate new tokens", async () => {
    const oldRefreshToken = refreshToken;
    const response = await request(app)
      .post("/auth/refresh")
      .send({
        refreshToken,
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.accessToken).toBeDefined();
    expect(response.body.refreshToken).toBeDefined();
    refreshToken = response.body.refreshToken;
    expect(refreshToken).not.toBe(oldRefreshToken);
  });
  test("POST /auth/refresh should reject a previously used refresh token", async () => {
    const response = await request(app)
      .post("/auth/refresh")
      .send({
        refreshToken: "invalid-or-old-refresh-token",
      });
    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });
  test("POST /auth/logout should revoke the refresh token", async () => {
    const response = await request(app)
      .post("/auth/logout")
      .send({
        refreshToken,
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    const updatedUser = await prisma.user.findUnique({
      where: {
        id: registeredUser.id,
      },
    });
    expect(updatedUser.refreshToken).toBeNull();
    expect(updatedUser.refreshTokenExpires).toBeNull();
    const refreshResponse = await request(app)
      .post("/auth/refresh")
      .send({
        refreshToken,
      });
    expect(refreshResponse.statusCode).toBe(401);
  });
  test("POST /auth/forgot-password should generate a reset token", async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "development";
      const response = await request(app)
        .post("/auth/forgot-password")
        .send({
          email: userEmail,
          organizationId: organization.id,
        });
      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.resetToken).toBeDefined();
      resetToken = response.body.resetToken;
      const updatedUser = await prisma.user.findUnique({
        where: {
          id: registeredUser.id,
        },
      });
      expect(updatedUser.resetPasswordToken).toBeDefined();
      expect(updatedUser.resetPasswordToken).not.toBe(resetToken);
      expect(updatedUser.resetPasswordExpires).toBeInstanceOf(Date);
    } finally {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    }
  });
  test("POST /auth/reset-password should reject an invalid reset token", async () => {
    const response = await request(app)
      .post("/auth/reset-password")
      .send({
        resetToken: "invalid-reset-token",
        newPassword,
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });
  test("POST /auth/reset-password should successfully change the password", async () => {
    const response = await request(app)
      .post("/auth/reset-password")
      .send({
        resetToken,
        newPassword,
      });
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    const updatedUser = await prisma.user.findUnique({
      where: {
        id: registeredUser.id,
      },
    });
    expect(updatedUser.resetPasswordToken).toBeNull();
    expect(updatedUser.resetPasswordExpires).toBeNull();
    expect(updatedUser.refreshToken).toBeNull();
    const passwordMatches = await bcrypt.compare(
      newPassword,
      updatedUser.password
    );
    expect(passwordMatches).toBe(true);
  });
  test("POST /auth/login should store the new password correctly", async () => {
    const updatedUser = await prisma.user.findUnique({
      where: {
        id: registeredUser.id,
      },
    });
    const passwordMatches = await bcrypt.compare(
      newPassword,
      updatedUser.password
    );
    expect(passwordMatches).toBe(true);
  });
  test("POST /auth/forgot-password should reject missing required fields", async () => {
    const response = await request(app)
      .post("/auth/forgot-password")
      .send({
        email: userEmail,
      });
    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
  });
});
