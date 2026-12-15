const express = require("express");
const analyticsController = require("../controllers/analyticsController");
const roleManager = require("../middleware/roleManager");

const analyticsRouter = express.Router();

analyticsRouter.use("/", roleManager);
analyticsRouter.get("/users", analyticsController.getUsersWithStats);
analyticsRouter.get("/tasks/search", analyticsController.searchTasks);
analyticsRouter.get("/users/:id", analyticsController.getUserAnalytics);

module.exports = analyticsRouter;