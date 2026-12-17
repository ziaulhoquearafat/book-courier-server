import { Router } from "express";
import { validate } from "../middlewares/validate";
import { wishlistBody } from "../schemas";
import verifyJWT from "../middlewares/verifyJWT";
import * as wishlist from "../controllers/wishlist.controller";

const router = Router();

router.post("/wishlist", verifyJWT, validate({ body: wishlistBody }), wishlist.addToWishlist);
router.get("/my-wishlist", verifyJWT, wishlist.getMyWishlist);
router.delete("/wishlist/:bookId", verifyJWT, wishlist.removeFromWishlist);

export default router;
