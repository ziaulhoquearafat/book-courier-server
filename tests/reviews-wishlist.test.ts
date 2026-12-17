import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addBook, addOrder, auth, db } from "./helpers/mocks";

const USER = "user@test.com";

describe("Reviews", () => {
  it("only allows a review after the order was delivered", async () => {
    const book = await addBook();
    await addOrder({ bookId: String(book._id), orderStatus: "shipped" });
    const res = await request(app).post(`/books/${book._id}/review`).set(auth(USER)).send({ rating: 5 });
    expect(res.status).toBe(403);
  });

  it("validates the rating and review, stores the rating as a number, once", async () => {
    const book = await addBook();
    await addOrder({ bookId: String(book._id), orderStatus: "delivered" });
    const post = (body: object) => request(app).post(`/books/${book._id}/review`).set(auth(USER)).send(body);
    expect((await post({ rating: 4.5 })).status).toBe(400);
    expect((await post({ rating: "abc" })).status).toBe(400);
    expect((await post({ rating: 5, review: { x: 1 } })).status).toBe(400);
    expect((await post({ rating: "5", review: " Great " })).status).toBe(200);
    expect(db.books.docs[0].ratings).toMatchObject([{ rating: 5, review: "Great", userEmail: USER }]);
    expect((await post({ rating: 3 })).status).toBe(400);
    expect(db.books.docs[0].ratings).toHaveLength(1);
  });

  it("returns 404 for the reviews of a missing book", async () => {
    expect((await request(app).get(`/books/${"a".repeat(24)}/reviews`)).status).toBe(404);
  });
});

describe("Wishlist", () => {
  it("adds once, lists with book details, removes", async () => {
    const book = await addBook();
    const id = String(book._id);
    expect((await request(app).post("/wishlist").set(auth(USER)).send({ bookId: id })).body.success).toBe(true);
    expect((await request(app).post("/wishlist").set(auth(USER)).send({ bookId: id })).body.message).toBe("Already in wishlist");
    const list = await request(app).get("/my-wishlist").set(auth(USER));
    expect(list.body.books.map((b: { title: string }) => b.title)).toEqual(["Test Book"]);
    await request(app).delete(`/wishlist/${id}`).set(auth(USER));
    expect(db.wishlist.docs).toHaveLength(0);
  });

  it("rejects a malformed id and ignores old malformed entries", async () => {
    expect((await request(app).post("/wishlist").set(auth(USER)).send({ bookId: "junk" })).status).toBe(400);
    const book = await addBook();
    db.wishlist.docs.push({ userEmail: USER, bookId: "junk-old" }, { userEmail: USER, bookId: String(book._id) });
    const list = await request(app).get("/my-wishlist").set(auth(USER));
    expect(list.status).toBe(200);
    expect(list.body.books).toHaveLength(1);
  });
});
