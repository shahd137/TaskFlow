require("dotenv").config();
const app = require("./src/app");
const prisma = require("./src/config/prisma");
const PORT = process.env.PORT || 3000;
async function startServer() {
  try {
    await prisma.$connect();
    console.log("Connected to Neon PostgreSQL successfully!");
    app.listen(PORT, () => {
      console.log(`TaskFlow API running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}
startServer();
