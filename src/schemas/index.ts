import { z } from "zod";

// Request schemas, checked by the validate() middleware before a controller
// runs. Unknown fields are dropped. Each schema notes which client form or
// page sends it, so changes can be checked against the client.
//
// The same schemas generate the request bodies in the API docs
// (src/docs/openapi.ts), so the docs cannot drift from the checks.

export const objectId = z
  .string({ error: "Invalid id" })
  .regex(/^[a-f\d]{24}$/i, { error: "Invalid id" });

const text = (max: number) => z.string().trim().max(max);
// Optional text the client may also send as null (e.g. Firebase displayName)
const optionalText = (max: number) => text(max).nullish();

export const roleSchema = z.enum(["user", "librarian", "admin"], {
  error: "Role must be one of: user, librarian, admin",
});
export const bookStatusSchema = z.enum(["published", "unpublished"], {
  error: "Status must be published or unpublished",
});
export const orderStatusSchema = z.enum(
  ["pending", "shipped", "delivered", "cancelled"],
  { error: "Invalid status" }
);

// ---------- Users ----------

/** POST /users — Register, LogIn and SocialLogin (Google) */
export const createUserBody = z.object({
  email: z.email({ error: "A valid email is required" }),
  name: optionalText(100),
  image: optionalText(1000),
  /** Google login sends the picture as `photo`; it is stored as `image` */
  photo: optionalText(1000),
});

/** PATCH /users/:email */
export const updateProfileBody = z.object({
  name: text(100).optional(),
  image: text(1000).optional(),
});

/** PATCH /users/:id/role — ManageUsers */
export const updateRoleBody = z.object({ role: roleSchema });

// ---------- Books ----------

const price = z.coerce
  .number({ error: "Price must be a number" })
  .positive({ error: "Price must be more than 0" })
  .max(100_000, { error: "Price is too high" });

const sellerSchema = z.object({
  name: optionalText(100),
  email: optionalText(200),
  image: optionalText(1000),
});

/** POST /books — AddBookForm. A new book always starts unpublished. */
export const addBookBody = z.object({
  title: text(200).min(1, { error: "Title is required" }),
  author: text(200).min(1, { error: "Author is required" }),
  description: text(5000).optional(),
  price,
  image: text(1000).min(1, { error: "Image is required" }),
  category: text(100).optional(),
  seller: sellerSchema.optional(),
  /** The form sends it, but the server always sets "unpublished" */
  status: bookStatusSchema.optional(),
});

/**
 * PATCH /books/:id — EditBook. Every field is optional. The form sends the
 * book's current status back on every save; see the controller.
 */
export const updateBookBody = addBookBody.partial().extend({
  // The form's status starts as "" until the book has loaded
  status: z
    .union([bookStatusSchema, z.literal("")])
    .optional()
    .transform((status) => status || undefined),
});

/** PATCH /books/:id/status — ManageBooks */
export const bookStatusBody = z.object({
  isPublished: z.boolean({ error: "isPublished must be true or false" }),
});

/**
 * GET /books query — AllBooks. Lenient on purpose: an unknown sort or a bad
 * page number falls back to the default instead of failing the page.
 */
export const booksQuery = z.object({
  // Cut to 100 characters in the controller, as before
  search: z.string().trim().optional().catch(undefined),
  sort: z
    .enum(["price_asc", "price_desc", "newest"])
    .optional()
    .catch(undefined),
  // Clamped to 1+ and 1–50 in the controller, as before
  page: z.coerce.number().int().optional().catch(1),
  limit: z.coerce.number().int().optional().catch(12),
});

// ---------- Orders ----------

/** POST /orders — PurchaseModal */
export const placeOrderBody = z.object({
  bookId: objectId,
  phone: text(30).min(1, { error: "Phone is required" }),
  address: text(500).min(1, { error: "Address is required" }),
  userName: optionalText(100),
});

/** PATCH /orders/:id/status — ManageOrders */
export const orderStatusBody = z.object({ orderStatus: orderStatusSchema });

// ---------- Payments ----------

/**
 * POST /create-checkout-session — MyOrders sends the whole order; only its
 * id is used. Price and title always come from the database.
 */
export const checkoutBody = z
  .object({ orderId: objectId.optional(), _id: objectId.optional() })
  .refine((b) => b.orderId || b._id, { error: "Invalid order id" });

/** POST /verify-payment — PaymentSuccess */
export const verifyPaymentBody = z.object({
  sessionId: z
    .string({ error: "sessionId is required" })
    .trim()
    .min(1, { error: "sessionId is required" })
    .max(500),
});

// ---------- Wishlist & reviews ----------

/** POST /wishlist — BookDetails */
export const wishlistBody = z.object({ bookId: objectId });

/** POST /books/:id/review — BookDetails */
export const reviewBody = z.object({
  rating: z.coerce
    .number({ error: "Rating must be a whole number from 1 to 5" })
    .int({ error: "Rating must be a whole number from 1 to 5" })
    .min(1, { error: "Rating must be a whole number from 1 to 5" })
    .max(5, { error: "Rating must be a whole number from 1 to 5" }),
  review: z
    .string({ error: "Review must be text" })
    .trim()
    .max(2000, { error: "Review is too long (max 2000 characters)" })
    .optional(),
});

export type CreateUserBody = z.infer<typeof createUserBody>;
export type UpdateProfileBody = z.infer<typeof updateProfileBody>;
export type UpdateRoleBody = z.infer<typeof updateRoleBody>;
export type AddBookBody = z.infer<typeof addBookBody>;
export type UpdateBookBody = z.infer<typeof updateBookBody>;
export type BookStatusBody = z.infer<typeof bookStatusBody>;
export type BooksQuery = z.infer<typeof booksQuery>;
export type PlaceOrderBody = z.infer<typeof placeOrderBody>;
export type OrderStatusBody = z.infer<typeof orderStatusBody>;
export type CheckoutBody = z.infer<typeof checkoutBody>;
export type VerifyPaymentBody = z.infer<typeof verifyPaymentBody>;
export type WishlistBody = z.infer<typeof wishlistBody>;
export type ReviewBody = z.infer<typeof reviewBody>;
