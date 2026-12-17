import { Router } from "express";
import { validate } from "../middlewares/validate";
import { reviewBody } from "../schemas";
import verifyJWT from "../middlewares/verifyJWT";
import validateId from "../middlewares/validateId";
import * as reviews from "../controllers/reviews.controller";

const router = Router();
router.param("id", validateId);

router.post("/books/:id/review", verifyJWT, validate({ body: reviewBody }), reviews.addReview);
router.get("/books/:id/reviews", reviews.getReviews);

export default router;
