import { Router } from "express";
import verifyJWT from "../middlewares/verifyJWT";
import * as payments from "../controllers/payments.controller";

const router = Router();

router.post("/create-checkout-session", verifyJWT, payments.createCheckoutSession);
router.post("/verify-payment", verifyJWT, payments.verifyPayment);
router.get("/my-payments", verifyJWT, payments.getMyPayments);

export default router;
