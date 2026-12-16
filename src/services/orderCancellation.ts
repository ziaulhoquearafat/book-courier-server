import type { WithId } from "mongodb";
import stripe from "../config/stripe";
import type { Collections } from "../config/db";
import type { Order } from "../types/models";
import { HttpError } from "../utils/httpError";

export interface CancelResult {
  /** True when the order was paid and the money was sent back */
  refunded: boolean;
  refundId?: string;
}

/**
 * Cancels a pending order. If it was already paid, the payment is refunded
 * through Stripe first, so the customer never ends up with a cancelled order
 * they paid for.
 *
 * Used by both the customer (PATCH /orders/:id/cancel) and the librarian
 * (PATCH /orders/:id/status with "cancelled"). Callers check who may cancel.
 */
export async function cancelOrder(
  order: WithId<Order>,
  { orders, payments }: Pick<Collections, "orders" | "payments">
): Promise<CancelResult> {
  if (order.orderStatus !== "pending")
    throw new HttpError(400, "Only a pending order can be cancelled");

  const now = new Date();

  if (order.paymentStatus !== "paid") {
    const result = await orders.updateOne(
      { _id: order._id, orderStatus: "pending" },
      { $set: { orderStatus: "cancelled", updatedAt: now } }
    );
    if (result.matchedCount === 0)
      throw new HttpError(409, "The order changed meanwhile, please reload");
    return { refunded: false };
  }

  if (!order.transactionId)
    throw new HttpError(409, "This paid order has no payment reference; it cannot be refunded automatically");

  // The idempotency key makes Stripe return the same refund if this runs
  // twice (double click, retry), so the money is only sent back once.
  let refundId: string | undefined;
  let refundStatus = "already_refunded";
  try {
    const refund = await stripe.refunds.create(
      { payment_intent: order.transactionId },
      { idempotencyKey: `refund-order-${order._id}` }
    );
    refundId = refund.id;
    refundStatus = refund.status ?? "pending";
  } catch (err) {
    // Already refunded, e.g. by hand in the Stripe dashboard: just record it
    if ((err as { code?: unknown }).code !== "charge_already_refunded") throw err;
  }

  await orders.updateOne(
    { _id: order._id },
    {
      $set: {
        orderStatus: "cancelled",
        paymentStatus: "refunded",
        refundId,
        refundStatus,
        refundedAt: now,
        updatedAt: now,
      },
    }
  );
  await payments.updateOne(
    { transactionId: order.transactionId },
    { $set: { paymentStatus: "refunded", refundId, refundedAt: now } }
  );

  return { refunded: true, refundId };
}
