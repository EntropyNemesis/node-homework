require("dotenv").config();
const request = require("supertest");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const prisma = require("../db/prisma");
let agent;
let saveRes;
const { app, server } = require("../app");

beforeAll(async () => {
  // clears database
  await prisma.task.deleteMany(); // deletes all tasks
  await prisma.user.deleteMany(); // deletes all users
  agent = request.agent(app);
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

describe("register a user ", () => {
    let saveRes = null; // we'll declare this out here, so that we can reference it in several tests
    let saveToken = null;
    it("46. it creates the user entry", async () => {
        const newUser = {
            name: "John Deere",
            email: "jdeere@example.com",
            password: "Pa$$word20"
        };
        saveRes = await agent.post("/api/users/register").set("X-Recaptcha-Test", process.env.RECAPTCHA_BYPASS).send(newUser);
        expect(saveRes.status).toBe(201);
    });

    it("47. Registration returns an object with the expected name", async () => {
        expect(saveRes.body.user.name).toBe("John Deere");
    });

    it("48. The returned object includes a csrfToken", async () => {
        saveToken = saveRes.body.csrfToken;
        expect(saveToken).toBeDefined();
    });

    it("49. You can logon as the newly registered user", async () => {
        const newLogon = {
            email: "jdeere@example.com",
            password: "Pa$$word20",
        };
        saveRes = await agent.post("/api/users/logon").send(newLogon);
        saveToken = saveRes.body.csrfToken;
        expect(saveRes.status).toBe(200);
    });

    it("50. Verify that you are logged in: /api/tasks should not return a 401", async () => {
        saveRes = await agent.get("/api/tasks");
        expect(saveRes.status).not.toBe(401);
    });

    it("51. Verify that you can log out", async () => {
        saveRes = await agent.post("/api/users/logoff").set("X-CSRF-TOKEN", saveToken);
        expect(saveRes.status).toBe(200);
    });

    it("52. Make sure that you are really logged out: /api/tasks should now return a 401", async () => {
        saveRes = await agent.get("/api/tasks");
        expect(saveRes.status).toBe(401);
    });
})