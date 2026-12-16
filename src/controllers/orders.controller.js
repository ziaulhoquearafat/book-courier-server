const { ObjectId } = require("mongodb");
const { connectDB } = require("../config/db");
const { isValidId } = require("../utils/helpers");

// POST /orders
const placeOrder = async (req, res) => {
  const { books, orders } = await connectDB();
  // Fields the server sets itself are dropped from the client's body
  const { _id, transactionId, paidAt, updatedAt, ...order } = req.body || {};
  if (!isValidId(order.bookId))
    return res.status(400).send({ message: "Invalid book id" });

  const book = await books.findOne({ _id: new ObjectId(order.bookId) });
  if (!book) return res.status(404).send({ message: "Book not found" });
  if (book.status !== "published")
    return res.status(400).send({ message: "This book is not available" });

  const result = await orders.insertOne({
    ...order,
    bookId: order.bookId,
    userEmail: req.tokenEmail,
    librarianEmail: book.addedBy,
    bookTitle: book.title,
    bookImage: book.image,
    price: book.price,
    orderStatus: "pending",
    paymentStatus: "unpaid",
    orderDate: new Date(),
  });
  res.send(result);
};

// GET /my-orders
const getMyOrders = async (req, res) => {
  const { orders } = await connectDB();
  const list = await orders
    .find({ userEmail: req.tokenEmail })
    .sort({ orderDate: -1 })
    .toArray();
  res.send(list);
};

// GET /librarian-orders (librarian)
const getLibrarianOrders = async (req, res) => {
  const { orders } = await connectDB();
  try {
    const list = await orders
      .find({ librarianEmail: req.tokenEmail })
      .sort({ orderDate: -1 })
      .toArray();
    res.send(list);
  } catch (error) {
    console.error("Get librarian orders error:", error);
    res.status(500).send({ message: "Failed to get orders" });
  }
};

// PATCH /orders/:id/cancel (user) - only a pending order
const cancelOrder = async (req, res) => {
  const { orders } = await connectDB();
  const id = req.params.id;
  const order = await orders.findOne({ _id: new ObjectId(id) });

  if (!order) return res.status(404).send({ message: "Order not found" });
  if (order.userEmail !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden!" });
  if (order.orderStatus !== "pending")
    return res.status(400).send({ message: "Cannot cancel this order!" });

  const result = await orders.updateOne(
    { _id: new ObjectId(id) },
    { $set: { orderStatus: "cancelled", updatedAt: new Date() } }
  );
  res.send(result);
};

// Allowed next statuses for each status
const STATUS_FLOW = {
  pending: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

// PATCH /orders/:id/status (librarian) - only orders of their own books
const updateOrderStatus = async (req, res) => {
  const { orders } = await connectDB();
  const id = req.params.id;
  const { orderStatus } = req.body;
  const allowed = ["pending", "shipped", "delivered", "cancelled"];
  if (!allowed.includes(orderStatus))
    return res.status(400).send({ message: "Invalid status" });

  const order = await orders.findOne({ _id: new ObjectId(id) });
  if (!order) return res.status(404).send({ message: "Order not found" });
  if (order.librarianEmail !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });

  if (!STATUS_FLOW[order.orderStatus].includes(orderStatus))
    return res.status(400).send({
      message: `Cannot change from ${order.orderStatus} to ${orderStatus}`,
    });

  const result = await orders.updateOne(
    { _id: new ObjectId(id) },
    { $set: { orderStatus, updatedAt: new Date() } }
  );
  res.send(result);
};

module.exports = {
  placeOrder,
  getMyOrders,
  getLibrarianOrders,
  cancelOrder,
  updateOrderStatus,
};
