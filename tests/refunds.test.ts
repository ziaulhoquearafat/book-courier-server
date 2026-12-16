import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app";
import { addOrder, addUser, auth, db, stripeMock } from "./helpers/mocks";

const USER = "user@test.com";
const LIB = "lib@test.com";

// A paid order and its payment record, as /verify-payment leaves them
const addPaidOrder = async () => {
  const order = await addOrder({ paymentStatus: "paid", transactionId: "pi_paid" });
  db.payments.docs.push({
    orderId: String(order._id),
    transactionId: "pi_paid",
    amount: 19.99,
    paymentStatus: "paid",
    customerEmail: USER,
  });
  return order;
};

describe("Cancelling a paid order refunds it", () => {
  it("customer cancel: refunds through Stripe and marks order and payment refunded", async () => {
    const order = await addPaidOrder();
    const res = await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, refunded: true, refundId: "re_pi_paid" });
    expect(stripeMock.refunds.create).toHaveBeenCalledWith(
      { payment_intent: "pi_paid" },
      { idempotencyKey: `refund-order-${order._id}` }
    );
    expect(db.orders.docs[0]).toMatchObject({
      orderStatus: "cancelled",
      paymentStatus: "refunded",
      refundId: "re_pi_paid",
      refundStatus: "succeeded",
    });
    expect(db.payments.docs[0]).toMatchObject({ paymentStatus: "refunded", refundId: "re_pi_paid" });
  });

  it("librarian cancel: refunds the same way", async () => {
    await addUser(LIB, "librarian");
    const order = await addPaidOrder();
    const res = await request(app)
      .patch(`/orders/${order._id}/status`)
      .set(auth(LIB))
      .send({ orderStatus: "cancelled" });

    expect(res.status).toBe(200);
    expect(res.body.refunded).toBe(true);
    expect(stripeMock.refunds.create).toHaveBeenCalledTimes(1);
    expect(db.orders.docs[0]).toMatchObject({ orderStatus: "cancelled", paymentStatus: "refunded" });
  });

  it("an unpaid order is cancelled without calling Stripe", async () => {
    const order = await addOrder();
    const res = await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));
    expect(res.body).toMatchObject({ success: true, refunded: false });
    expect(stripeMock.refunds.create).not.toHaveBeenCalled();
    expect(db.orders.docs[0]).toMatchObject({ orderStatus: "cancelled", paymentStatus: "unpaid" });
  });

  it("if Stripe fails, the order stays pending and paid", async () => {
    const order = await addPaidOrder();
    stripeMock.refunds.create.mockRejectedValue(
      Object.assign(new Error("Stripe is down"), { type: "StripeAPIError" })
    );
    const res = await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));
    expect(res.status).toBe(502);
    expect(db.orders.docs[0]).toMatchObject({ orderStatus: "pending", paymentStatus: "paid" });
    expect(db.payments.docs[0].paymentStatus).toBe("paid");
  });

  it("a charge already refunded in the Stripe dashboard is still recorded", async () => {
    const order = await addPaidOrder();
    stripeMock.refunds.create.mockRejectedValue(
      Object.assign(new Error("already refunded"), {
        type: "StripeInvalidRequestError",
        code: "charge_already_refunded",
      })
    );
    const res = await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));
    expect(res.status).toBe(200);
    expect(db.orders.docs[0]).toMatchObject({
      orderStatus: "cancelled",
      paymentStatus: "refunded",
      refundStatus: "already_refunded",
    });
  });

  it("a paid order without a payment reference is not cancelled", async () => {
    const order = await addOrder({ paymentStatus: "paid" });
    const res = await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));
    expect(res.status).toBe(409);
    expect(stripeMock.refunds.create).not.toHaveBeenCalled();
    expect(db.orders.docs[0].orderStatus).toBe("pending");
  });

  it("a cancelled, refunded order cannot be paid again", async () => {
    const order = await addPaidOrder();
    await request(app).patch(`/orders/${order._id}/cancel`).set(auth(USER));
    const res = await request(app)
      .post("/create-checkout-session")
      .set(auth(USER))
      .send({ orderId: String(order._id) });
    expect(res.status).toBe(400);
  });
});
