import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addBook, addUser, auth, db } from "./helpers/mocks";

// Fields the current client depends on

describe("isPublished on book responses", () => {
  it("is added to every endpoint that returns books", async () => {
    await addUser("admin@test.com", "admin");
    await addUser("lib@test.com", "librarian");
    const pub = await addBook({ title: "Pub" });
    await addBook({ title: "Hidden", status: "unpublished" });
    db.wishlist.docs.push({ userEmail: "u@test.com", bookId: String(pub._id) });

    const all = await request(app).get("/all-books").set(auth("admin@test.com"));
    expect(all.body.map((b: { title: string; isPublished: boolean }) => [b.title, b.isPublished])).toEqual([
      ["Pub", true],
      ["Hidden", false],
    ]);
    expect((await request(app).get("/books")).body[0].isPublished).toBe(true);
    expect((await request(app).get("/books?page=1")).body.books[0].isPublished).toBe(true);
    expect((await request(app).get("/books/latest")).body[0].isPublished).toBe(true);
    expect((await request(app).get(`/books/${pub._id}`)).body.isPublished).toBe(true);
    const mine = await request(app).get("/my-books").set(auth("lib@test.com"));
    expect(mine.body.map((b: { isPublished: boolean }) => b.isPublished)).toEqual([true, false]);
    const wish = await request(app).get("/my-wishlist").set(auth("u@test.com"));
    expect(wish.body.books[0].isPublished).toBe(true);
  });

  it("is not stored in the database", async () => {
    const book = await addBook();
    await request(app).get(`/books/${book._id}`);
    expect(db.books.docs[0]).not.toHaveProperty("isPublished");
  });

  it("lets the admin's publish toggle work both ways", async () => {
    await addUser("admin@test.com", "admin");
    const book = await addBook();
    // What ManageBooks.jsx sends: isPublished: !book.isPublished
    const current = (await request(app).get("/all-books").set(auth("admin@test.com"))).body[0];
    await request(app)
      .patch(`/books/${book._id}/status`)
      .set(auth("admin@test.com"))
      .send({ isPublished: !current.isPublished });
    expect(db.books.docs[0].status).toBe("unpublished");
  });
});

describe("POST /users picture field", () => {
  it("stores Google login's `photo` as `image`", async () => {
    await request(app).post("/users").send({ email: "g@test.com", name: "G", photo: "https://img/g.png" });
    expect(db.users.docs[0]).toMatchObject({ image: "https://img/g.png" });
    expect(db.users.docs[0]).not.toHaveProperty("photo");
  });

  it("keeps `image` when the client sends it", async () => {
    await request(app).post("/users").send({ email: "e@test.com", image: "https://img/e.png" });
    expect(db.users.docs[0].image).toBe("https://img/e.png");
  });
});
