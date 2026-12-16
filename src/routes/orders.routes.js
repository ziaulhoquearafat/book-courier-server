const express = require("express");
const verifyJWT = require("../middlewares/verifyJWT");
const { verifyLibrarian } = require("../middlewares/verifyRole");
const validateId = require("../middlewares/validateId");
const orders = require("../controllers/orders.controller");

const router = express.Router();
router.param("id", validateId);

// User
router.post("/orders", verifyJWT, orders.placeOrder);
router.get("/my-orders", verifyJWT, orders.getMyOrders);
router.patch("/orders/:id/cancel", verifyJWT, orders.cancelOrder);

// Librarian
router.get("/librarian-orders", verifyJWT, verifyLibrarian, orders.getLibrarianOrders);
router.patch("/orders/:id/status", verifyJWT, verifyLibrarian, orders.updateOrderStatus);

module.exports = router;
