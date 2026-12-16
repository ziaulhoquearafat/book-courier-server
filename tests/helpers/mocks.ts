import { vi } from "vitest";
import { ObjectId } from "mongodb";
import { createFakeDb } from "./fakeDb";

// Shared state used by the module mocks in tests/setup.ts

export const fakeDb = createFakeDb();
export const db = fakeDb.collections;

// Stripe: only the calls the server makes
export const stripeMock = {
  checkout: {
    sessions: {
      create: vi.fn(),
      retrieve: vi.fn(),
    },
  },
  refunds: {
    create: vi.fn(),
  },
};

export const resetStripeMock = () => {
  stripeMock.checkout.sessions.create
    .mockReset()
    .mockResolvedValue({ url: "https://stripe.test/checkout" });
  stripeMock.checkout.sessions.retrieve.mockReset();
  stripeMock.refunds.create
    .mockReset()
    .mockImplementation(async (params: { payment_intent: string }) => ({
      id: `re_${params.payment_intent}`,
      status: "succeeded",
    }));
};

// Firebase: in tests the bearer token *is* the user's email.
// The token "invalid" fails verification.
export const verifyIdToken = vi.fn(async (token: string) => {
  if (!token || token === "invalid") throw new Error("Invalid token");
  return { email: token };
});

// ---------- Seed helpers ----------

export const addUser = async (email: string, role = "user") => {
  const doc = { _id: new ObjectId(), email, role, createdAt: new Date() };
  db.users.docs.push(doc);
  return doc;
};

export const addBook = async (overrides: Record<string, unknown> = {}) => {
  const doc = {
    _id: new ObjectId(),
    title: "Test Book",
    author: "Author",
    price: 19.99,
    image: "https://img.test/book.jpg",
    status: "published",
    addedBy: "lib@test.com",
    ratings: [],
    createdAt: new Date(),
    ...overrides,
  };
  db.books.docs.push(doc);
  return doc;
};

export const addOrder = async (overrides: Record<string, unknown> = {}) => {
  const doc = {
    _id: new ObjectId(),
    bookId: String(new ObjectId()),
    userEmail: "user@test.com",
    librarianEmail: "lib@test.com",
    bookTitle: "Test Book",
    price: 19.99,
    orderStatus: "pending",
    paymentStatus: "unpaid",
    orderDate: new Date(),
    ...overrides,
  };
  db.orders.docs.push(doc);
  return doc;
};

/** Authorization header for a signed-in user */
export const auth = (email: string) => ({ Authorization: `Bearer ${email}` });
