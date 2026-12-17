import { z } from "zod";
import * as schemas from "../schemas";

// OpenAPI 3.1 description of the API, served at GET /openapi.json and shown
// at GET /api-docs. Request bodies are generated from the same zod schemas
// the validate() middleware uses, so they cannot drift from the real checks.
// When you add or change a route, update the list below too.

type Json = Record<string, unknown>;

/** JSON Schema of what the client may send for a zod schema */
const bodySchema = (schema: z.ZodType): Json => {
  const { $schema: _ignored, ...json } = z.toJSONSchema(schema, {
    io: "input",
    unrepresentable: "any",
  }) as Json;
  return json;
};

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: Json) => ({ content: { "application/json": { schema } } });
const ok = (description: string, schema?: Json) => ({
  description,
  ...(schema ? json(schema) : {}),
});
const error = (description: string) => ({ description, ...json(ref("Error")) });

const objectIdParam = (name: string, description: string) => ({
  name,
  in: "path",
  required: true,
  description,
  schema: { type: "string", pattern: "^[a-f\\d]{24}$" },
});

type Access = "public" | "user" | "librarian" | "admin";

interface Route {
  method: "get" | "post" | "patch" | "delete";
  path: string;
  tag: string;
  summary: string;
  description?: string;
  access: Access;
  body?: z.ZodType;
  parameters?: Json[];
  response: Json;
}

const ACCESS_NOTE: Record<Access, string> = {
  public: "",
  user: "Signed-in user.",
  librarian: "Librarian or admin.",
  admin: "Admin only.",
};

const updateResult = ok("MongoDB update result", ref("UpdateResult"));

const routes: Route[] = [
  // ---------- Users ----------
  {
    method: "post", path: "/users", tag: "Users", access: "public",
    summary: "Save the user after sign-up or login",
    description: "Creates the user with role `user` if the email is new. A role sent by the client is ignored. `photo` (Google login) is stored as `image`.",
    body: schemas.createUserBody,
    response: ok("Created, or `{ message: \"User already exists\", insertedId: null }`", ref("InsertResult")),
  },
  {
    method: "get", path: "/users/{email}/role", tag: "Users", access: "user",
    summary: "Get the signed-in user's role",
    parameters: [{ name: "email", in: "path", required: true, schema: { type: "string" }, description: "Must be the signed-in user's own email" }],
    response: ok("The role", { type: "object", properties: { role: ref("Role") } }),
  },
  {
    method: "patch", path: "/users/{email}", tag: "Users", access: "user",
    summary: "Update the signed-in user's name or picture",
    parameters: [{ name: "email", in: "path", required: true, schema: { type: "string" } }],
    body: schemas.updateProfileBody,
    response: updateResult,
  },
  {
    method: "get", path: "/users", tag: "Users", access: "admin",
    summary: "List all users",
    response: ok("All users", { type: "array", items: ref("User") }),
  },
  {
    method: "patch", path: "/users/{id}/role", tag: "Users", access: "admin",
    summary: "Change a user's role",
    parameters: [objectIdParam("id", "User id")],
    body: schemas.updateRoleBody,
    response: updateResult,
  },

  // ---------- Books ----------
  {
    method: "get", path: "/books", tag: "Books", access: "public",
    summary: "List published books",
    description: "Without `page` the response is a plain array. With `page` it is `{ books, total, page, limit, totalPages }`.",
    parameters: [
      { name: "search", in: "query", schema: { type: "string" }, description: "Matched literally against the title, case-insensitive (first 100 characters)" },
      { name: "sort", in: "query", schema: { type: "string", enum: ["price_asc", "price_desc", "newest"] }, description: "An unknown value is ignored" },
      { name: "page", in: "query", schema: { type: "integer", minimum: 1 }, description: "Turns on pagination" },
      { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 12 }, description: "Books per page, with `page`" },
    ],
    response: ok("Books", {
      oneOf: [
        { type: "array", items: ref("Book") },
        {
          type: "object",
          properties: {
            books: { type: "array", items: ref("Book") },
            total: { type: "integer" },
            page: { type: "integer" },
            limit: { type: "integer" },
            totalPages: { type: "integer" },
          },
        },
      ],
    }),
  },
  {
    method: "get", path: "/books/latest", tag: "Books", access: "public",
    summary: "The 8 newest published books (home page)",
    response: ok("Books", { type: "array", items: ref("Book") }),
  },
  {
    method: "get", path: "/books/{id}", tag: "Books", access: "public",
    summary: "One book",
    parameters: [objectIdParam("id", "Book id")],
    response: ok("The book", ref("Book")),
  },
  {
    method: "post", path: "/books", tag: "Books", access: "librarian",
    summary: "Add a book",
    description: "The book always starts `unpublished`; an admin publishes it. `addedBy` is the signed-in librarian.",
    body: schemas.addBookBody,
    response: ok("Created", ref("InsertResult")),
  },
  {
    method: "patch", path: "/books/{id}", tag: "Books", access: "librarian",
    summary: "Edit one of your own books",
    description: "A librarian can set `status` to `unpublished` but not publish. Sending the book's current status is allowed and ignored.",
    parameters: [objectIdParam("id", "Book id")],
    body: schemas.updateBookBody,
    response: updateResult,
  },
  {
    method: "get", path: "/my-books", tag: "Books", access: "librarian",
    summary: "Books added by the signed-in librarian",
    response: ok("Books", { type: "array", items: ref("Book") }),
  },
  {
    method: "get", path: "/all-books", tag: "Books", access: "admin",
    summary: "All books, including unpublished",
    response: ok("Books", { type: "array", items: ref("Book") }),
  },
  {
    method: "patch", path: "/books/{id}/status", tag: "Books", access: "admin",
    summary: "Publish or unpublish a book",
    parameters: [objectIdParam("id", "Book id")],
    body: schemas.bookStatusBody,
    response: updateResult,
  },
  {
    method: "delete", path: "/books/{id}", tag: "Books", access: "admin",
    summary: "Delete a book",
    description: "Unpaid orders of the book are deleted too; paid orders are kept.",
    parameters: [objectIdParam("id", "Book id")],
    response: ok("MongoDB delete result", { type: "object", properties: { deletedCount: { type: "integer" } } }),
  },

  // ---------- Orders ----------
  {
    method: "post", path: "/orders", tag: "Orders", access: "user",
    summary: "Place an order for a published book",
    description: "Title, image, price and the librarian come from the book; the customer email from the token.",
    body: schemas.placeOrderBody,
    response: ok("Created", ref("InsertResult")),
  },
  {
    method: "get", path: "/my-orders", tag: "Orders", access: "user",
    summary: "The signed-in user's orders, newest first",
    response: ok("Orders", { type: "array", items: ref("Order") }),
  },
  {
    method: "patch", path: "/orders/{id}/cancel", tag: "Orders", access: "user",
    summary: "Cancel your own pending order",
    description: "A paid order is refunded through Stripe first. If Stripe fails, nothing changes (502).",
    parameters: [objectIdParam("id", "Order id")],
    response: ok("Cancelled", ref("CancelResult")),
  },
  {
    method: "get", path: "/librarian-orders", tag: "Orders", access: "librarian",
    summary: "Orders for the signed-in librarian's books",
    response: ok("Orders", { type: "array", items: ref("Order") }),
  },
  {
    method: "patch", path: "/orders/{id}/status", tag: "Orders", access: "librarian",
    summary: "Move an order along: pending → shipped → delivered, or pending → cancelled",
    description: "Only for orders of your own books. Cancelling a paid order refunds it.",
    parameters: [objectIdParam("id", "Order id")],
    body: schemas.orderStatusBody,
    response: ok("Updated (or `CancelResult` when cancelled)", { oneOf: [ref("UpdateResult"), ref("CancelResult")] }),
  },

  // ---------- Payments ----------
  {
    method: "post", path: "/create-checkout-session", tag: "Payments", access: "user",
    summary: "Start a Stripe Checkout for your own unpaid order",
    description: "Only the order id is read; the price always comes from the database. Rate-limited (30 per 15 minutes per IP).",
    body: schemas.checkoutBody,
    response: ok("Stripe Checkout URL to redirect to", { type: "object", properties: { url: { type: "string" } } }),
  },
  {
    method: "post", path: "/verify-payment", tag: "Payments", access: "user",
    summary: "Record a finished Stripe Checkout",
    description: "Called from the payment-success page. Marks the order paid; it stays `pending` for the librarian to ship. Safe to call twice. Rate-limited (30 per 15 minutes per IP).",
    body: schemas.verifyPaymentBody,
    response: ok("`{ success: true }` or `{ message: \"Payment already verified\" }`"),
  },
  {
    method: "get", path: "/my-payments", tag: "Payments", access: "user",
    summary: "The signed-in user's payments, newest first",
    response: ok("Payments", { type: "array", items: ref("Payment") }),
  },

  // ---------- Wishlist ----------
  {
    method: "post", path: "/wishlist", tag: "Wishlist", access: "user",
    summary: "Add a book to your wishlist",
    body: schemas.wishlistBody,
    response: ok("`{ success: true, result }` or `{ message: \"Already in wishlist\" }`"),
  },
  {
    method: "get", path: "/my-wishlist", tag: "Wishlist", access: "user",
    summary: "Your wishlist with full book details",
    response: ok("Wishlist", { type: "object", properties: { success: { type: "boolean" }, books: { type: "array", items: ref("Book") } } }),
  },
  {
    method: "delete", path: "/wishlist/{bookId}", tag: "Wishlist", access: "user",
    summary: "Remove a book from your wishlist",
    parameters: [{ name: "bookId", in: "path", required: true, schema: { type: "string" } }],
    response: ok("`{ success: true, result }`"),
  },

  // ---------- Reviews ----------
  {
    method: "post", path: "/books/{id}/review", tag: "Reviews", access: "user",
    summary: "Review a book you received",
    description: "Only after one of your orders of this book was delivered; one review per user.",
    parameters: [objectIdParam("id", "Book id")],
    body: schemas.reviewBody,
    response: updateResult,
  },
  {
    method: "get", path: "/books/{id}/reviews", tag: "Reviews", access: "public",
    summary: "A book's reviews",
    parameters: [objectIdParam("id", "Book id")],
    response: ok("Reviews", { type: "array", items: ref("Rating") }),
  },
];

const componentSchemas: Record<string, Json> = {
  Error: {
    type: "object",
    properties: {
      message: { type: "string" },
      errors: {
        type: "array",
        description: "Only on validation errors (400)",
        items: { type: "object", properties: { field: { type: "string" }, message: { type: "string" } } },
      },
    },
    required: ["message"],
  },
  Role: { type: "string", enum: ["user", "librarian", "admin"] },
  User: {
    type: "object",
    properties: {
      _id: { type: "string" },
      email: { type: "string" },
      name: { type: "string" },
      image: { type: "string" },
      role: ref("Role"),
      createdAt: { type: "string", format: "date-time" },
    },
  },
  Rating: {
    type: "object",
    properties: {
      userEmail: { type: "string" },
      rating: { type: "integer", minimum: 1, maximum: 5 },
      review: { type: "string" },
      date: { type: "string", format: "date-time" },
    },
  },
  Book: {
    type: "object",
    properties: {
      _id: { type: "string" },
      title: { type: "string" },
      author: { type: "string" },
      price: { type: "number" },
      image: { type: "string" },
      description: { type: "string" },
      category: { type: "string" },
      status: { type: "string", enum: ["published", "unpublished"] },
      isPublished: { type: "boolean", description: "Computed from `status`; not stored" },
      addedBy: { type: "string", description: "Librarian's email" },
      seller: { type: "object", properties: { name: { type: "string" }, email: { type: "string" }, image: { type: "string" } } },
      ratings: { type: "array", items: ref("Rating") },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  Order: {
    type: "object",
    properties: {
      _id: { type: "string" },
      bookId: { type: "string" },
      bookTitle: { type: "string" },
      bookImage: { type: "string" },
      price: { type: "number" },
      userEmail: { type: "string" },
      userName: { type: "string" },
      phone: { type: "string" },
      address: { type: "string" },
      librarianEmail: { type: "string" },
      orderStatus: { type: "string", enum: ["pending", "shipped", "delivered", "cancelled"] },
      paymentStatus: { type: "string", enum: ["unpaid", "paid", "refunded"] },
      orderDate: { type: "string", format: "date-time" },
      transactionId: { type: "string", description: "Stripe PaymentIntent id, once paid" },
      refundId: { type: "string" },
      refundedAt: { type: "string", format: "date-time" },
    },
  },
  Payment: {
    type: "object",
    properties: {
      _id: { type: "string" },
      orderId: { type: "string" },
      transactionId: { type: "string" },
      amount: { type: "number" },
      currency: { type: "string" },
      customerEmail: { type: "string" },
      paymentMethod: { type: "string" },
      paymentStatus: { type: "string", enum: ["paid", "refunded"] },
      createdAt: { type: "string", format: "date-time" },
    },
  },
  CancelResult: {
    type: "object",
    properties: {
      success: { type: "boolean" },
      refunded: { type: "boolean", description: "True when the order was paid and the money was sent back" },
      refundId: { type: "string" },
    },
  },
  InsertResult: {
    type: "object",
    properties: { acknowledged: { type: "boolean" }, insertedId: { type: "string", nullable: true } },
  },
  UpdateResult: {
    type: "object",
    properties: {
      acknowledged: { type: "boolean" },
      matchedCount: { type: "integer" },
      modifiedCount: { type: "integer" },
    },
  },
};

const buildPaths = () => {
  const paths: Record<string, Record<string, Json>> = {};
  for (const route of routes) {
    const responses: Json = { 200: route.response };
    if (route.body || route.parameters?.some((p) => p.in === "path" && (p.schema as Json).pattern))
      responses[400] = error("Invalid input");
    if (route.access !== "public") responses[401] = error("Missing or invalid Firebase ID token");
    if (route.access !== "public") responses[403] = error("Not allowed for this user");
    responses[429] = error("Too many requests");

    const note = ACCESS_NOTE[route.access];
    (paths[route.path] ??= {})[route.method] = {
      tags: [route.tag],
      summary: route.summary,
      ...(route.description || note
        ? { description: [note, route.description].filter(Boolean).join(" ") }
        : {}),
      ...(route.access !== "public" ? { security: [{ firebaseIdToken: [] }] } : {}),
      ...(route.parameters ? { parameters: route.parameters } : {}),
      ...(route.body
        ? { requestBody: { required: true, ...json(bodySchema(route.body)) } }
        : {}),
      responses,
    };
  }
  return paths;
};

/** The full OpenAPI document, built once */
export const openApiDocument: Json = {
  openapi: "3.1.0",
  info: {
    title: "Book Courier API",
    version: "1.0.0",
    description:
      "Backend of Book Courier: books, orders, Stripe payments, wishlist and reviews. " +
      "Signed-in routes need a Firebase ID token: `Authorization: Bearer <token>`. " +
      "Every route is rate-limited per IP (300 requests per 15 minutes by default).",
  },
  servers: [{ url: "/" }],
  tags: ["Users", "Books", "Orders", "Payments", "Wishlist", "Reviews"].map((name) => ({ name })),
  components: {
    securitySchemes: {
      firebaseIdToken: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "Firebase ID token",
        description: "The token from `user.getIdToken()` in the Firebase client SDK",
      },
    },
    schemas: componentSchemas,
  },
  paths: buildPaths(),
};

/** Routes listed in the docs, for the test that keeps them in step */
export const documentedRoutes = routes.map((r) => `${r.method.toUpperCase()} ${r.path}`);
