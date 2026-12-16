import type { ObjectId } from "mongodb";

// Shapes of the documents in MongoDB: the fields the server reads or writes.
//
// The API does not validate request bodies against a schema yet, so a
// document can also hold extra fields the client sent (e.g. a book's
// category or an order's address). They are stored as before but are not
// typed here. Phase 0 (zod) will define and check them.

export type Role = "user" | "librarian" | "admin";

export interface User {
  _id?: ObjectId;
  email: string;
  name?: string;
  image?: string;
  role: Role;
  createdAt: Date;
  updatedAt?: Date;
}

export type BookStatus = "published" | "unpublished";

export interface Rating {
  userEmail: string;
  rating: number;
  review: string;
  date: Date;
}

export interface Book {
  _id?: ObjectId;
  title?: string;
  author?: string;
  price?: number;
  image?: string;
  description?: string;
  status: BookStatus;
  addedBy: string;
  ratings: Rating[];
  createdAt: Date;
  updatedAt?: Date;
}

export type OrderStatus = "pending" | "shipped" | "delivered" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export interface Order {
  _id?: ObjectId;
  bookId: string;
  userEmail: string;
  librarianEmail: string;
  bookTitle?: string;
  bookImage?: string;
  price?: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  orderDate: Date;
  transactionId?: string;
  paidAt?: Date;
  /** Set when a paid order is cancelled and the money is sent back */
  refundId?: string;
  refundStatus?: string;
  refundedAt?: Date;
  updatedAt?: Date;
}

export interface Payment {
  _id?: ObjectId;
  orderId: string;
  transactionId: string;
  amount: number;
  currency: string;
  customerEmail: string;
  paymentMethod?: string;
  paymentStatus: "paid" | "refunded";
  refundId?: string;
  refundedAt?: Date;
  createdAt: Date;
}

export interface WishlistItem {
  _id?: ObjectId;
  userEmail: string;
  bookId: string;
  addedAt: Date;
}
