import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addBook, addOrder, addUser, auth, db, stripeMock } from "./helpers/mocks";

const USER = "user@test.com";
const LIB = "lib@test.com";
const ADMIN = "admin@test.com";

// Every body below is copied from what book-courier-client sends today
// (the file is named next to each), so a schema change that would break
// the client fails here.
describe("Bodies the current client sends are accepted", () => {
  it("Register / LogIn / SocialLogin → POST /users", async () => {
    // Register.tsx
    expect((await request(app).post("/users").send({ name: "A", email: "a@test.com", image: "https://img/a.png", role: "user" })).status).toBe(200);
    // LogIn.tsx (no display name → "User", no photo → "")
    expect((await request(app).post("/users").send({ name: "User", email: "b@test.com", image: "", role: "user" })).status).toBe(200);
    // SocialLogin.tsx (Google may give null name and photo)
    expect((await request(app).post("/users").send({ name: null, email: "c@test.com", photo: null, role: "user" })).status).toBe(200);
    expect(db.users.docs.map((u) => u.role)).toEqual(["user", "user", "user"]);
    expect(db.users.docs[2]).not.toHaveProperty("name");
  });

  it("AddBookForm → POST /books", async () => {
    await addUser(LIB, "librarian");
    const res = await request(app).post("/books").set(auth(LIB)).send({
      title: "T",
      author: "A",
      description: "D",
      price: 12.5,
      status: "published",
      image: "https://res.cloudinary.com/x.jpg",
      seller: { name: "Lib", email: LIB, image: null },
    });
    expect(res.status).toBe(200);
    expect(db.books.docs[0]).toMatchObject({ price: 12.5, status: "unpublished", seller: { name: "Lib" } });
  });

  it("EditBook → PATCH /books/:id, price as a string after editing", async () => {
    await addUser(LIB, "librarian");
    const book = await addBook({ addedBy: LIB });
    const res = await request(app).patch(`/books/${book._id}`).set(auth(LIB)).send({
      title: "New",
      author: "A",
      price: "15.75",
      description: "",
      image: "https://img/x.jpg",
      status: "published",
    });
    expect(res.status).toBe(200);
    expect(db.books.docs[0]).toMatchObject({ title: "New", price: 15.75, description: "", status: "published" });
  });

  it("PurchaseModal → POST /orders", async () => {
    const book = await addBook();
    const res = await request(app).post("/orders").set(auth(USER)).send({
      bookId: String(book._id),
      userName: "U",
      userEmail: "spoofed@test.com",
      phone: "01700000000",
      address: "Dhaka",
    });
    expect(res.status).toBe(200);
    expect(db.orders.docs[0]).toMatchObject({ userEmail: USER, userName: "U", phone: "01700000000" });
  });

  it("MyOrders → POST /create-checkout-session with the whole order", async () => {
    const order = await addOrder();
    const res = await request(app).post("/create-checkout-session").set(auth(USER)).send({
      _id: String(order._id),
      bookId: order.bookId,
      bookTitle: "anything",
      bookImage: "x",
      price: 0.01,
      customer: { name: "U", email: USER },
    });
    expect(res.status).toBe(200);
    expect(stripeMock.checkout.sessions.create.mock.calls[0][0].line_items[0].price_data.unit_amount).toBe(1999);
  });

  it("ManageBooks, ManageUsers, ManageOrders, BookDetails bodies", async () => {
    await addUser(ADMIN, "admin");
    await addUser(LIB, "librarian");
    const book = await addBook();
    const target = await addUser("t@test.com");
    expect((await request(app).patch(`/books/${book._id}/status`).set(auth(ADMIN)).send({ isPublished: false })).status).toBe(200);
    expect((await request(app).patch(`/users/${target._id}/role`).set(auth(ADMIN)).send({ role: "librarian" })).status).toBe(200);
    const order = await addOrder();
    expect((await request(app).patch(`/orders/${order._id}/status`).set(auth(LIB)).send({ orderStatus: "shipped" })).status).toBe(200);
    expect((await request(app).post("/wishlist").set(auth(USER)).send({ bookId: String(book._id) })).status).toBe(200);
  });

  it("AllBooks → GET /books with empty search and sort", async () => {
    await addBook();
    const res = await request(app).get("/books").query({ search: "", sort: "" });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe("Bad input is rejected with a clear 400", () => {
  it("lists every problem with its field", async () => {
    await addUser(LIB, "librarian");
    const res = await request(app).post("/books").set(auth(LIB)).send({ title: "", price: "abc" });
    expect(res.status).toBe(400);
    expect(res.body.message).toBeTruthy();
    expect(res.body.errors.map((e: { field: string }) => e.field)).toEqual(
      expect.arrayContaining(["title", "author", "price", "image"])
    );
  });

  it("checks types, sizes and formats", async () => {
    await addUser(ADMIN, "admin");
    expect((await request(app).post("/users").send({ email: "not-an-email" })).status).toBe(400);
    expect((await request(app).post("/users").send({ email: "a@test.com", name: "x".repeat(101) })).status).toBe(400);
    const book = await addBook();
    expect((await request(app).patch(`/books/${book._id}/status`).set(auth(ADMIN)).send({ isPublished: "true" })).status).toBe(400);
    expect((await request(app).post("/orders").set(auth(USER)).send({ bookId: String(book._id), phone: "", address: "x" })).status).toBe(400);
    expect((await request(app).post("/create-checkout-session").set(auth(USER)).send({})).body.message).toBe("Invalid order id");
  });

  it("rejects a non-positive or huge price", async () => {
    await addUser(LIB, "librarian");
    const base = { title: "T", author: "A", image: "https://img/x.jpg" };
    expect((await request(app).post("/books").set(auth(LIB)).send({ ...base, price: 0 })).status).toBe(400);
    expect((await request(app).post("/books").set(auth(LIB)).send({ ...base, price: -5 })).status).toBe(400);
    expect((await request(app).post("/books").set(auth(LIB)).send({ ...base, price: 1e9 })).status).toBe(400);
  });

  it("drops fields that are not in the schema", async () => {
    await addUser(LIB, "librarian");
    await request(app).post("/books").set(auth(LIB)).send({
      title: "T", author: "A", price: 5, image: "https://img/x.jpg", $where: "x", isPublished: true, _id: "a".repeat(24),
    });
    expect(db.books.docs[0]).not.toHaveProperty("$where");
    expect(db.books.docs[0]).not.toHaveProperty("isPublished");
    expect(String(db.books.docs[0]._id)).not.toBe("a".repeat(24));
  });

  it("checks auth before the body (401 before 400)", async () => {
    expect((await request(app).post("/orders").send({})).status).toBe(401);
  });

  it("keeps GET /books lenient: a bad sort or page falls back", async () => {
    await addBook();
    expect((await request(app).get("/books?sort=weird")).status).toBe(200);
    const res = await request(app).get("/books?page=abc&limit=1000");
    expect(res.body).toMatchObject({ page: 1, limit: 50 });
  });
});
