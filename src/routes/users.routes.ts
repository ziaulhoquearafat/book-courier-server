import { Router } from "express";
import { validate } from "../middlewares/validate";
import { createUserBody, updateProfileBody, updateRoleBody } from "../schemas";
import verifyJWT from "../middlewares/verifyJWT";
import { verifyAdmin } from "../middlewares/verifyRole";
import validateId from "../middlewares/validateId";
import * as users from "../controllers/users.controller";

const router = Router();
router.param("id", validateId);

router.post("/users", validate({ body: createUserBody }), users.createUser);
router.get("/users/:email/role", verifyJWT, users.getUserRole);
router.patch("/users/:email", verifyJWT, validate({ body: updateProfileBody }), users.updateProfile);
router.get("/users", verifyJWT, verifyAdmin, users.getAllUsers);
router.patch("/users/:id/role", verifyJWT, verifyAdmin, validate({ body: updateRoleBody }), users.updateUserRole);

export default router;
