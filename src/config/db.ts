import {
  MongoClient,
  type Collection,
  type CreateIndexesOptions,
  type IndexSpecification,
} from "mongodb";
import type { Book, Order, Payment, User, WishlistItem } from "../types/models";

const client = new MongoClient(process.env.MONGODB_URI as string);

export interface Collections {
  users: Collection<User>;
  books: Collection<Book>;
  orders: Collection<Order>;
  payments: Collection<Payment>;
  wishlist: Collection<WishlistItem>;
}

type IndexDef = {
  collection: { collectionName: string; createIndex: Collection["createIndex"] };
  keys: IndexSpecification;
  options: CreateIndexesOptions;
};

// Index creation must never stop the server (e.g. old duplicate data), so
// each one is tried on its own and only logged on failure.
async function ensureIndexes(c: Collections): Promise<void> {
  const indexes: IndexDef[] = [
    { collection: c.payments, keys: { transactionId: 1 }, options: { unique: true } },
    { collection: c.users, keys: { email: 1 }, options: { unique: true } },
    { collection: c.wishlist, keys: { userEmail: 1, bookId: 1 }, options: { unique: true } },
    { collection: c.orders, keys: { userEmail: 1, orderDate: -1 }, options: {} },
    { collection: c.orders, keys: { librarianEmail: 1, orderDate: -1 }, options: {} },
    { collection: c.books, keys: { status: 1, createdAt: -1 }, options: {} },
    { collection: c.books, keys: { addedBy: 1 }, options: {} },
  ];
  for (const { collection, keys, options } of indexes) {
    try {
      await collection.createIndex(keys, options);
    } catch (err) {
      console.error(
        `Index ${collection.collectionName} ${JSON.stringify(keys)} failed:`,
        (err as Error).message
      );
    }
  }
}

// One shared connection promise, so parallel requests on a cold start
// (Vercel) do not each try to connect.
let connectPromise: Promise<Collections> | null = null;

/** Connects once and resolves to the typed collections. */
export function connectDB(): Promise<Collections> {
  if (!connectPromise) {
    connectPromise = (async () => {
      await client.connect();
      const db = client.db("bookCourierDB");
      const collections: Collections = {
        users: db.collection<User>("users"),
        books: db.collection<Book>("books"),
        orders: db.collection<Order>("orders"),
        payments: db.collection<Payment>("payments"),
        wishlist: db.collection<WishlistItem>("wishlist"),
      };
      console.log("✅ MongoDB Connected!");
      await ensureIndexes(collections);
      return collections;
    })().catch((err: unknown) => {
      connectPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return connectPromise;
}
