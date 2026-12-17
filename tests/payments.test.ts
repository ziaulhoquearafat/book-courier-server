import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addOrder, auth, db, stripeMock } from "./helpers/mocks";

const USER = "user@test.com";

const paidSession = (orderId: string) => ({
  payment_status: "paid",
  metadata: { orderId },
  payment_intent: "pi_123",
  amount_total: 1999,
  currency: "usd",
  payment_method_types: ["card"],
});

describe("POST /create-checkout-session", () => {
  it("charges the price stored in the database, rounded to cents", async () => {
    const order = await addOrder({ price: 19.99 });
    const res = await request(app)
      .post("/create-checkout-session")
      .set(auth(USER))
      .send({ _id: String(order._id), price: 0.5, bookTitle: "hack", userEmail: "x@test.com" });
    expect(res.status).toBe(200);
    expect(res.body.url).toBe("https://stripe.test/checkout");
    const params = stripeMock.checkout.sessions.create.mock.calls[0][0];
    expect(params.line_items[0].price_data.unit_amount).toBe(1999);
    expect(params.line_items[0].price_data.product_data.name).toBe("Test Book");
    expect(params.customer_email).toBe(USER);
  });

  it("refuses another user's, a paid or a cancelled order", async () => {
    const order = await addOrder();
    expect((await request(app).post("/create-checkout-session").set(auth("x@test.com")).send({ orderId: String(order._id) })).status).toBe(403);
    const paid = await addOrder({ paymentStatus: "paid" });
    expect((await request(app).post("/create-checkout-session").set(auth(USER)).send({ orderId: String(paid._id) })).status).toBe(400);
    const cancelled = await addOrder({ orderStatus: "cancelled" });
    expect((await request(app).post("/create-checkout-session").set(auth(USER)).send({ orderId: String(cancelled._id) })).status).toBe(400);
    expect((await request(app).post("/create-checkout-session").set(auth(USER)).send({ orderId: "nope" })).status).toBe(400);
  });
});

describe("POST /verify-payment", () => {
  it("marks the order paid but keeps it pending for the librarian", async () => {
    const order = await addOrder();
    stripeMock.checkout.sessions.retrieve.mockResolvedValue(paidSession(String(order._id)));
    const res = await request(app).post("/verify-payment").set(auth(USER)).send({ sessionId: "cs_1" });
    expect(res.status).toBe(200);
    expect(db.orders.docs[0]).toMatchObject({ paymentStatus: "paid", orderStatus: "pending", transactionId: "pi_123" });
    expect(db.payments.docs[0]).toMatchObject({ amount: 19.99, customerEmail: USER, paymentStatus: "paid" });
  });

  it("records one payment when verified twice at the same moment", async () => {
    const order = await addOrder();
    stripeMock.checkout.sessions.retrieve.mockResolvedValue(paidSession(String(order._id)));
    const [a, b] = await Promise.all([
      request(app).post("/verify-payment").set(auth(USER)).send({ sessionId: "cs_1" }),
      request(app).post("/verify-payment").set(auth(USER)).send({ sessionId: "cs_1" }),
    ]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(db.payments.docs).toHaveLength(1);
  });

  it("refuses another user's payment and a missing sessionId", async () => {
    const order = await addOrder();
    stripeMock.checkout.sessions.retrieve.mockResolvedValue(paidSession(String(order._id)));
    expect((await request(app).post("/verify-payment").set(auth("x@test.com")).send({ sessionId: "cs_1" })).status).toBe(403);
    expect((await request(app).post("/verify-payment").set(auth(USER)).send({})).status).toBe(400);
  });
});
