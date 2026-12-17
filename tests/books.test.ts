import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addBook, addOrder, addUser, auth, db } from "./helpers/mocks";

const LIB = "lib@test.com";
const ADMIN = "admin@test.com";

describe("GET /books", () => {
  it("returns only published books as a plain array without ?page", async () => {
    await addBook({ title: "A" });
    await addBook({ title: "B", status: "unpublished" });
    const res = await request(app).get("/books");
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.map((b: { title: string }) => b.title)).toEqual(["A"]);
  });

  it("paginates with ?page and ?limit", async () => {
    for (let i = 0; i < 15; i++) await addBook({ title: `Book ${i}` });
    const res = await request(app).get("/books?page=2&limit=10");
    expect(res.body).toMatchObject({ total: 15, page: 2, limit: 10, totalPages: 2 });
    expect(res.body.books).toHaveLength(5);
  });

  it("matches the search text literally (no regex injection)", async () => {
    await addBook({ title: "Harry (Potter)" });
    await addBook({ title: "Other" });
    const literal = await request(app).get("/books").query({ search: "(Potter)" });
    expect(literal.body).toHaveLength(1);
    const pattern = await request(app).get("/books").query({ search: "(a+)+$" });
    expect(pattern.status).toBe(200);
    expect(pattern.body).toHaveLength(0);
  });

  it("sorts by price", async () => {
    await addBook({ title: "Cheap", price: 5 });
    await addBook({ title: "Dear", price: 50 });
    const res = await request(app).get("/books?sort=price_desc");
    expect(res.body[0].title).toBe("Dear");
  });
});

describe("GET /books/:id", () => {
  it("returns 400 for a malformed id, including 12-character strings", async () => {
    expect((await request(app).get("/books/123")).status).toBe(400);
    expect((await request(app).get("/books/aaaaaaaaaaaa")).status).toBe(400);
  });

  it("returns 404 for a missing book", async () => {
    expect((await request(app).get(`/books/${"a".repeat(24)}`)).status).toBe(404);
  });
});

describe("POST /books (librarian)", () => {
  it("always starts unpublished and ignores protected fields", async () => {
    await addUser(LIB, "librarian");
    const res = await request(app)
      .post("/books")
      .set(auth(LIB))
      .send({
        title: "T",
        author: "A",
        price: 10,
        image: "https://img.test/t.jpg",
        status: "published",
        addedBy: "evil@test.com",
        ratings: [{ rating: 5 }],
      });
    expect(res.status).toBe(200);
    expect(db.books.docs[0]).toMatchObject({ title: "T", status: "unpublished", addedBy: LIB, ratings: [] });
  });

  it("is not open to normal users", async () => {
    await addUser("u@test.com");
    expect((await request(app).post("/books").set(auth("u@test.com")).send({ title: "T" })).status).toBe(403);
  });
});

describe("PATCH /books/:id (librarian)", () => {
  it("saves an edit of a published book that sends its own status back", async () => {
    await addUser(LIB, "librarian");
    const book = await addBook({ addedBy: LIB, title: "Old" });
    const res = await request(app)
      .patch(`/books/${book._id}`)
      .set(auth(LIB))
      .send({ title: "New", status: "published" });
    expect(res.status).toBe(200);
    expect(db.books.docs[0]).toMatchObject({ title: "New", status: "published" });
  });

  it("lets a librarian unpublish but not publish", async () => {
    await addUser(LIB, "librarian");
    const book = await addBook({ addedBy: LIB, status: "unpublished" });
    expect((await request(app).patch(`/books/${book._id}`).set(auth(LIB)).send({ status: "published" })).status).toBe(403);
    const pub = await addBook({ addedBy: LIB });
    expect((await request(app).patch(`/books/${pub._id}`).set(auth(LIB)).send({ status: "unpublished" })).status).toBe(200);
    expect(db.books.docs[1].status).toBe("unpublished");
  });

  it("cannot change the owner or edit another librarian's book", async () => {
    await addUser(LIB, "librarian");
    const mine = await addBook({ addedBy: LIB });
    await request(app).patch(`/books/${mine._id}`).set(auth(LIB)).send({ addedBy: "evil@test.com", $where: 1 });
    expect(db.books.docs[0].addedBy).toBe(LIB);
    const theirs = await addBook({ addedBy: "other@test.com" });
    expect((await request(app).patch(`/books/${theirs._id}`).set(auth(LIB)).send({ title: "x" })).status).toBe(403);
  });
});

describe("Admin book routes", () => {
  it("requires isPublished to be a boolean", async () => {
    await addUser(ADMIN, "admin");
    const book = await addBook({ status: "unpublished" });
    expect((await request(app).patch(`/books/${book._id}/status`).set(auth(ADMIN)).send({ isPublished: "yes" })).status).toBe(400);
    await request(app).patch(`/books/${book._id}/status`).set(auth(ADMIN)).send({ isPublished: true });
    expect(db.books.docs[0].status).toBe("published");
  });

  it("deleting a book keeps paid orders and removes unpaid ones", async () => {
    await addUser(ADMIN, "admin");
    const book = await addBook();
    await addOrder({ bookId: String(book._id), paymentStatus: "paid" });
    await addOrder({ bookId: String(book._id), paymentStatus: "unpaid" });
    const res = await request(app).delete(`/books/${book._id}`).set(auth(ADMIN));
    expect(res.status).toBe(200);
    expect(db.books.docs).toHaveLength(0);
    expect(db.orders.docs.map((o) => o.paymentStatus)).toEqual(["paid"]);
  });
});
