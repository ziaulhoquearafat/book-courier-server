import { Router } from "express";
import verifyJWT from "../middlewares/verifyJWT";
import { verifyAdmin } from "../middlewares/verifyRole";
import validateId from "../middlewares/validateId";
import * as users from "../controllers/users.controller";

const router = Router();
router.param("id", validateId);

router.post("/users", users.createUser);
router.get("/users/:email/role", verifyJWT, users.getUserRole);
router.patch("/users/:email", verifyJWT, users.updateProfile);
router.get("/users", verifyJWT, verifyAdmin, users.getAllUsers);
router.patch("/users/:id/role", verifyJWT, verifyAdmin, users.updateUserRole);

export default router;
