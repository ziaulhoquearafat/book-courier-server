const express = require("express");
const verifyJWT = require("../middlewares/verifyJWT");
const validateId = require("../middlewares/validateId");
const reviews = require("../controllers/reviews.controller");

const router = express.Router();
router.param("id", validateId);

router.post("/books/:id/review", verifyJWT, reviews.addReview);
router.get("/books/:id/reviews", reviews.getReviews);

module.exports = router;
