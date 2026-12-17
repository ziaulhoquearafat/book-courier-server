import { Router } from "express";
import { validate } from "../middlewares/validate";
import { paymentLimiter } from "../middlewares/security";
import { checkoutBody, verifyPaymentBody } from "../schemas";
import verifyJWT from "../middlewares/verifyJWT";
import * as payments from "../controllers/payments.controller";

const router = Router();

router.post("/create-checkout-session", paymentLimiter, verifyJWT, validate({ body: checkoutBody }), payments.createCheckoutSession);
router.post("/verify-payment", paymentLimiter, verifyJWT, validate({ body: verifyPaymentBody }), payments.verifyPayment);
router.get("/my-payments", verifyJWT, payments.getMyPayments);

export default router;
