import { Router } from "express";
import verifyJWT from "../middlewares/verifyJWT";
import { verifyLibrarian } from "../middlewares/verifyRole";
import validateId from "../middlewares/validateId";
import * as orders from "../controllers/orders.controller";

const router = Router();
router.param("id", validateId);

// User
router.post("/orders", verifyJWT, orders.placeOrder);
router.get("/my-orders", verifyJWT, orders.getMyOrders);
router.patch("/orders/:id/cancel", verifyJWT, orders.cancelOrder);

// Librarian
router.get("/librarian-orders", verifyJWT, verifyLibrarian, orders.getLibrarianOrders);
router.patch("/orders/:id/status", verifyJWT, verifyLibrarian, orders.updateOrderStatus);

export default router;
