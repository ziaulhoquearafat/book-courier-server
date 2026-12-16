const { ObjectId } = require("mongodb");
const { connectDB } = require("../config/db");
const stripe = require("../config/stripe");
const { isValidId } = require("../utils/helpers");

// POST /create-checkout-session
const createCheckoutSession = async (req, res) => {
  const { orders } = await connectDB();
  // Only the order id is taken from the client; price, title etc. come from the DB
  const orderId = String(req.body?.orderId || req.body?._id || "");
  if (!ObjectId.isValid(orderId))
    return res.status(400).send({ message: "Invalid order id" });

  const order = await orders.findOne({ _id: new ObjectId(orderId) });
  if (!order) return res.status(404).send({ message: "Order not found" });
  if (order.userEmail !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });
  if (order.paymentStatus === "paid")
    return res.status(400).send({ message: "Order is already paid" });
  if (order.orderStatus === "cancelled")
    return res.status(400).send({ message: "Cannot pay for a cancelled order" });

  const unitAmount = Math.round(Number(order.price) * 100);
  if (!Number.isFinite(unitAmount) || unitAmount <= 0)
    return res.status(400).send({ message: "Invalid order price" });

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    line_items: [
      {
        price_data: {
          currency: "usd",
          product_data: {
            name: order.bookTitle,
            ...(order.bookImage && { images: [order.bookImage] }),
          },
          unit_amount: unitAmount,
        },
        quantity: 1,
      },
    ],
    mode: "payment",
    metadata: { orderId: order._id.toString() },
    customer_email: order.userEmail,
    success_url: `${process.env.CLIENT_DOMAIN}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_DOMAIN}/dashboard/my-orders`,
  });
  res.send({ url: session.url });
};

// POST /verify-payment - called from the payment-success page
const verifyPayment = async (req, res) => {
  const { orders, payments } = await connectDB();
  const { sessionId } = req.body || {};
  if (typeof sessionId !== "string" || !sessionId)
    return res.status(400).send({ message: "sessionId is required" });
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid")
    return res.status(400).send({ message: "Payment not completed" });

  const orderId = session.metadata?.orderId;
  const transactionId = session.payment_intent;
  if (!isValidId(orderId))
    return res.status(400).send({ message: "Invalid order in payment session" });

  const order = await orders.findOne({ _id: new ObjectId(orderId) });
  if (!order) return res.status(404).send({ message: "Order not found" });
  if (order.userEmail !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });

  const existingPayment = await payments.findOne({ transactionId });
  if (existingPayment) return res.send({ message: "Payment already verified" });

  try {
    await payments.insertOne({
      orderId,
      transactionId,
      amount: session.amount_total / 100,
      currency: session.currency,
      customerEmail: order.userEmail,
      paymentMethod: session.payment_method_types?.[0],
      paymentStatus: "paid",
      createdAt: new Date(),
    });
  } catch (err) {
    // Same payment verified twice at once: the unique index stops the second
    if (err.code === 11000)
      return res.send({ message: "Payment already verified" });
    throw err;
  }

  await orders.updateOne(
    { _id: new ObjectId(orderId) },
    {
      $set: {
        // orderStatus is left as is: the librarian still ships and delivers it
        paymentStatus: "paid",
        transactionId,
        paidAt: new Date(),
      },
    }
  );

  res.send({ success: true });
};

// GET /my-payments
const getMyPayments = async (req, res) => {
  const { payments } = await connectDB();
  const list = await payments
    .find({ customerEmail: req.tokenEmail })
    .sort({ createdAt: -1 })
    .toArray();
  res.send(list);
};

module.exports = { createCheckoutSession, verifyPayment, getMyPayments };
