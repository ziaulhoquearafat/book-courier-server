import type { ObjectId } from "mongodb";

// Shapes of the documents in MongoDB: the fields the server reads or writes.
// Request bodies are checked against src/schemas before they get here.
// Documents saved before that check existed may hold extra fields.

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
  category?: string;
  /** Who listed the book, as the add-book form sends it */
  seller?: { name?: string | null; email?: string | null; image?: string | null };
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
  userName?: string;
  /** Delivery details from the order form */
  phone?: string;
  address?: string;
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
