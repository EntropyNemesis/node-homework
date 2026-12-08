require("dotenv").config();
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL; // point to the test database!
const prisma = require("../db/prisma");
const httpMocks = require("node-mocks-http");
const EventEmitter = require("events").EventEmitter;
const {
  index,
  show,
  create,
  update,
  deleteTask,
} = require("../controllers/taskController");

const waitForRouteHandlerCompletion = require("../test/waitForRouteHandlerCompletion");

// a few useful globals
let user1 = null;
let user2 = null;
let saveRes = null;
let saveData = null;
let saveTaskId = null;

beforeAll(async () => {
  // clear database
  await prisma.task.deleteMany(); // delete all tasks
  await prisma.user.deleteMany(); // delete all users
  user1 = await prisma.user.create({data: { name: "Bob",
    email: "bob@sample.com", hashedPassword: "nonsense"}});
  user2 = await prisma.user.create({data: { name: "Alice",
    email: "alice@sample.com", hashedPassword: "nonsense"}});
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("testing task creation", () => {
    it("14. cannot create a task without a user id", async () => {
        const req = httpMocks.createRequest({
        method: "POST",
        body: { title: "first task" },
        });
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        expect.assertions(1)
        try{
            await waitForRouteHandlerCompletion(create,req, saveRes)
        } catch (e) {
        expect(e.name).toBe("TypeError");
        }
  });

    it("15. cannot create a task with a bogus user id", async () => {
        const req = httpMocks.createRequest({
            method: "POST",
            body: { title: "first task" },
            user: { id: 99999 }
        });
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        expect.assertions(1)
        try{
            await waitForRouteHandlerCompletion(create,req, saveRes)
        } catch (e) {
        expect(e.name).toBe("PrismaClientKnownRequestError");
        }
    });

    it("16. If you have a valid user id, create() succeeds", async () => {
        const req = httpMocks.createRequest({
            method: "POST",
            body: { title: "first task" },
            user: { id: user1.id }
        });
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(create,req, saveRes);
        expect(saveRes.statusCode).toBe(201);
    });

    it("17. The object returned from the create() call has the expected title", async () => {
        saveData = saveRes._getJSONData();
        expect(saveData.title).toBe("first task");
    });

    it("18. The object has the right value for isCompleted", async () => {
        saveData = saveRes._getJSONData();
        expect(saveData.isCompleted).toBe(false);
    });

    it("19. The object does not have any value for userId", async () => {
        saveData = saveRes._getJSONData();
        saveTaskId = saveData.id;
        expect(saveData.userId).toBeUndefined();
    });
})

describe("test getting created tasks", () => {
    it("20. cannot get a list of tasks without a user id", async () => {
        const req = httpMocks.createRequest({
            method: "GET"
        });
        const saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        expect.assertions(1)
        try{
            await waitForRouteHandlerCompletion(index, req, saveRes)
        } catch (e) {
        expect(e.name).toBe("TypeError");
        }
    });

   it("21. If you use user1's id on index() the call returns a 200 status.", async () => {
        const req = httpMocks.createRequest({
            method: "GET",
        });
        req.user = { id: user1.id };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(index,req, saveRes);
        expect(saveRes.statusCode).toBe(200);
    });

    it("22. The returned object has a tasks array of length 1", async () => {
        saveData = saveRes._getJSONData(); // reusing saveRes
        expect(saveData.tasks.length).toBe(1);
    });

    it("23. The title in the first array object is as expected", async () => {
        saveData = saveRes._getJSONData();
        expect(saveData.tasks[0].title).toBe("first task");
    });

    it("24. The first array object does not contain a userId", async () => {
        saveData = saveRes._getJSONData();
        expect(saveData.tasks[0].userId).toBeUndefined();
    });

    it("25. If you get the list of tasks using the userId from user2, you get a 404", async () => {
        const req = httpMocks.createRequest({
            method: "GET",
        });
        req.user = { id: user2.id };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(index,req, saveRes);
        expect(saveRes.statusCode).toBe(404);
    });

    it("26. You can retrieve the created task using show()", async () => {
        const req = httpMocks.createRequest({
            method: "GET",
        });
        req.user = { id: user1.id };
        req.params = { id: saveTaskId.toString() };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(show, req, saveRes);
        expect(saveRes.statusCode).toBe(200);
    });

    it("27. User2 can't retrieve this task entry. You should get a 404", async () => {
        const req = httpMocks.createRequest({
            method: "GET",
        });
        req.user = { id: user2.id };
        req.params = { id: saveTaskId.toString() };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(show, req, saveRes);
        expect(saveRes.statusCode).toBe(404);
    });

})

describe("testing the update and delete of tasks", () => {
    it("28. User1 can set the task corresponding to saveTaskId to isCompleted: true", async () => {
        const req = httpMocks.createRequest({
            method: "PATCH",
            body: { isCompleted: true },
            user: { id: user1.id }
        });
        req.user = { id: user1.id };
        req.params = { id: saveTaskId.toString() };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(update, req, saveRes);
        expect(saveRes.statusCode).toBe(200);
    });

    it("29. User2 can't set user 1's task corresponding to saveTaskId to isCompleted: true", async () => {
        const req = httpMocks.createRequest({
            method: "PATCH",
            body: { isCompleted: true },
            user: { id: user1.id }
        });
        req.user = { id: user2.id };
        req.params = { id: saveTaskId.toString() };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(update, req, saveRes);
        expect(saveRes.statusCode).toBe(404);
    });

    it("30. User2 can't delete this task", async () => {
        const req = httpMocks.createRequest({
            method: "DELETE",
            user: { id: user1.id }
        });
        req.user = { id: user2.id };
        req.params = { id: saveTaskId.toString() };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(deleteTask, req, saveRes);
        expect(saveRes.statusCode).toBe(404);
    });

    it("31. User 1 can delete this task", async () => {
        const req = httpMocks.createRequest({
            method: "DELETE",
            user: { id: user1.id }
        });
        req.user = { id: user1.id };
        req.params = { id: saveTaskId.toString() };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(deleteTask, req, saveRes);
        expect(saveRes.statusCode).toBe(200);
    });

    it("32. Retrieving user1's tasks now returns a 404", async () => {
        const req = httpMocks.createRequest({
            method: "GET",
        });
        req.user = { id: user1.id };
        saveRes = httpMocks.createResponse({eventEmitter: EventEmitter});
        await waitForRouteHandlerCompletion(index,req, saveRes);
        expect(saveRes.statusCode).toBe(404);
    });
})