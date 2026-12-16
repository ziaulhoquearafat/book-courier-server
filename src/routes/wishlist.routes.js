const express = require("express");
const verifyJWT = require("../middlewares/verifyJWT");
const wishlist = require("../controllers/wishlist.controller");

const router = express.Router();

router.post("/wishlist", verifyJWT, wishlist.addToWishlist);
router.get("/my-wishlist", verifyJWT, wishlist.getMyWishlist);
router.delete("/wishlist/:bookId", verifyJWT, wishlist.removeFromWishlist);

module.exports = router;
