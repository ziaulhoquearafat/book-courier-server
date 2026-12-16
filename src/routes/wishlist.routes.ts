import { Router } from "express";
import verifyJWT from "../middlewares/verifyJWT";
import * as wishlist from "../controllers/wishlist.controller";

const router = Router();

router.post("/wishlist", verifyJWT, wishlist.addToWishlist);
router.get("/my-wishlist", verifyJWT, wishlist.getMyWishlist);
router.delete("/wishlist/:bookId", verifyJWT, wishlist.removeFromWishlist);

export default router;
