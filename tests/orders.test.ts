import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addBook, addOrder, addUser, auth, db } from "./helpers/mocks";

const USER = "user@test.com";
const LIB = "lib@test.com";

describe("POST /orders", () => {
  it("copies title and price from the book and ignores server-owned fields", async () => {
    const book = await addBook({ title: "Real", price: 19.99 });
    const res = await request(app)
      .post("/orders")
      .set(auth(USER))
      .send({ bookId: String(book._id), price: 0.5, transactionId: "fake", phone: "017", address: "Dhaka" });
    expect(res.status).toBe(200);
    expect(db.orders.docs[0]).toMatchObject({
      bookTitle: "Real",
      price: 19.99,
      userEmail: USER,
      librarianEmail: LIB,
      orderStatus: "pending",
      paymentStatus: "unpaid",
      phone: "017",
      address: "Dhaka",
    });
    expect(db.orders.docs[0].transactionId).toBeUndefined();
  });

  it("rejects a malformed, missing or unpublished book", async () => {
    const delivery = { phone: "017", address: "Dhaka" };
    expect((await request(app).post("/orders").set(auth(USER)).send({ bookId: "nope", ...delivery })).status).toBe(400);
    expect((await request(app).post("/orders").set(auth(USER)).send({ bookId: "a".repeat(24), ...delivery })).status).toBe(404);
    const hidden = await addBook({ status: "unpublished" });
    expect((await request(app).post("/orders").set(auth(USER)).send({ bookId: String(hidden._id), ...delivery })).status).toBe(400);
  });
});

describe("Order status flow (librarian)", () => {
  it("moves pending → shipped → delivered and blocks skipping back", async () => {
    await addUser(LIB, "librarian");
    const order = await addOrder();
    const patch = (orderStatus: string) =>
      request(app).patch(`/orders/${order._id}/status`).set(auth(LIB)).send({ orderStatus });
    expect((await patch("delivered")).status).toBe(400);
    expect((await patch("shipped")).status).toBe(200);
    expect((await patch("delivered")).status).toBe(200);
    expect((await patch("pending")).status).toBe(400);
    expect((await patch("flying")).status).toBe(400);
    expect(db.orders.docs[0].orderStatus).toBe("delivered");
  });

  it("only lets the book's librarian change the status", async () => {
    await addUser("other-lib@test.com", "librarian");
    const order = await addOrder();
    const res = await request(app)
      .patch(`/orders/${order._id}/status`)
      .set(auth("other-lib@test.com"))
      .send({ orderStatus: "shipped" });
    expect(res.status).toBe(403);
  });
});

describe("PATCH /orders/:id/cancel (user)", () => {
  it("cancels the user's own unpaid pending order", async () => {
    const order = await addOrder();
    const res = await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));
    expect(res.status).toBe(200);
    expect(db.orders.docs[0].orderStatus).toBe("cancelled");
  });

  it("refuses another user's order and a shipped order", async () => {
    const order = await addOrder();
    expect((await request(app).patch(`/orders/${order._id}/cancel`).set(auth("x@test.com"))).status).toBe(403);
    const shipped = await addOrder({ orderStatus: "shipped" });
    expect((await request(app).patch(`/orders/${shipped._id}/cancel`).set(auth(USER))).status).toBe(400);
  });
});
