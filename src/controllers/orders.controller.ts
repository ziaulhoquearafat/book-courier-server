import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { connectDB } from "../config/db";
import type { OrderStatus } from "../types/models";
import type { OrderStatusBody, PlaceOrderBody } from "../schemas";
import { omitUndefined } from "../utils/helpers";
import { cancelOrder as cancelOrderWithRefund } from "../services/orderCancellation";

// POST /orders
export const placeOrder = async (req: Request, res: Response) => {
  const { books, orders } = await connectDB();
  // Only the fields in placeOrderBody arrive here; price, title and the
  // emails always come from the book and the token
  const { bookId, phone, address, userName } = req.body as PlaceOrderBody;

  const book = await books.findOne({ _id: new ObjectId(bookId) });
  if (!book) return res.status(404).send({ message: "Book not found" });
  if (book.status !== "published")
    return res.status(400).send({ message: "This book is not available" });

  const result = await orders.insertOne({
    bookId,
    phone,
    address,
    ...omitUndefined({ userName: userName ?? undefined }),
    userEmail: req.tokenEmail as string,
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
export const getMyOrders = async (req: Request, res: Response) => {
  const { orders } = await connectDB();
  const list = await orders
    .find({ userEmail: req.tokenEmail })
    .sort({ orderDate: -1 })
    .toArray();
  res.send(list);
};

// GET /librarian-orders (librarian)
export const getLibrarianOrders = async (req: Request, res: Response) => {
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

// PATCH /orders/:id/cancel (user) - only a pending order.
// A paid order is refunded through Stripe.
export const cancelOrder = async (req: Request, res: Response) => {
  const { orders, payments } = await connectDB();
  const id = req.params.id as string;
  const order = await orders.findOne({ _id: new ObjectId(id) });

  if (!order) return res.status(404).send({ message: "Order not found" });
  if (order.userEmail !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden!" });
  if (order.orderStatus !== "pending")
    return res.status(400).send({ message: "Cannot cancel this order!" });

  const result = await cancelOrderWithRefund(order, { orders, payments });
  res.send({ success: true, ...result });
};

// Allowed next statuses for each status
const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  pending: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

// PATCH /orders/:id/status (librarian) - only orders of their own books.
// Cancelling a paid order refunds it.
export const updateOrderStatus = async (req: Request, res: Response) => {
  const { orders, payments } = await connectDB();
  const id = req.params.id as string;
  const { orderStatus } = req.body as OrderStatusBody;

  const order = await orders.findOne({ _id: new ObjectId(id) });
  if (!order) return res.status(404).send({ message: "Order not found" });
  if (order.librarianEmail !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });

  if (!STATUS_FLOW[order.orderStatus].includes(orderStatus))
    return res.status(400).send({
      message: `Cannot change from ${order.orderStatus} to ${orderStatus}`,
    });

  // Cancelling goes through the same path as a customer cancel, so a paid
  // order is refunded
  if (orderStatus === "cancelled") {
    const cancelled = await cancelOrderWithRefund(order, { orders, payments });
    return res.send({ success: true, ...cancelled });
  }

  const result = await orders.updateOne(
    { _id: new ObjectId(id) },
    { $set: { orderStatus, updatedAt: new Date() } }
  );
  res.send(result);
};
