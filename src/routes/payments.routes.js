const express = require("express");
const verifyJWT = require("../middlewares/verifyJWT");
const payments = require("../controllers/payments.controller");

const router = express.Router();

router.post("/create-checkout-session", verifyJWT, payments.createCheckoutSession);
router.post("/verify-payment", verifyJWT, payments.verifyPayment);
router.get("/my-payments", verifyJWT, payments.getMyPayments);

module.exports = router;
