const express = require("express");
const verifyJWT = require("../middlewares/verifyJWT");
const { verifyAdmin } = require("../middlewares/verifyRole");
const validateId = require("../middlewares/validateId");
const users = require("../controllers/users.controller");

const router = express.Router();
router.param("id", validateId);

router.post("/users", users.createUser);
router.get("/users/:email/role", verifyJWT, users.getUserRole);
router.patch("/users/:email", verifyJWT, users.updateProfile);
router.get("/users", verifyJWT, verifyAdmin, users.getAllUsers);
router.patch("/users/:id/role", verifyJWT, verifyAdmin, users.updateUserRole);

module.exports = router;
