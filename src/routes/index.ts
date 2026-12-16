import { Router } from "express";
import usersRoutes from "./users.routes";
import booksRoutes from "./books.routes";
import ordersRoutes from "./orders.routes";
import wishlistRoutes from "./wishlist.routes";
import reviewsRoutes from "./reviews.routes";
import paymentsRoutes from "./payments.routes";

const router = Router();

// Every router uses full paths (e.g. "/books/:id"), so all URLs stay
// exactly the same as before the split.
router.use(usersRoutes);
router.use(booksRoutes);
router.use(ordersRoutes);
router.use(wishlistRoutes);
router.use(reviewsRoutes);
router.use(paymentsRoutes);

export default router;
