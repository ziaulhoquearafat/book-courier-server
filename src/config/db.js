const { MongoClient } = require("mongodb");

const client = new MongoClient(process.env.MONGODB_URI);

// Filled in once the first connection succeeds
const collections = {};

// Index creation must never stop the server (e.g. old duplicate data), so
// each one is tried on its own and only logged on failure.
async function ensureIndexes() {
  const indexes = [
    [collections.payments, { transactionId: 1 }, { unique: true }],
    [collections.users, { email: 1 }, { unique: true }],
    [collections.wishlist, { userEmail: 1, bookId: 1 }, { unique: true }],
    [collections.orders, { userEmail: 1, orderDate: -1 }, {}],
    [collections.orders, { librarianEmail: 1, orderDate: -1 }, {}],
    [collections.books, { status: 1, createdAt: -1 }, {}],
    [collections.books, { addedBy: 1 }, {}],
  ];
  for (const [collection, keys, options] of indexes) {
    try {
      await collection.createIndex(keys, options);
    } catch (err) {
      console.error(
        `Index ${collection.collectionName} ${JSON.stringify(keys)} failed:`,
        err.message
      );
    }
  }
}

// One shared connection promise, so parallel requests on a cold start
// (Vercel) do not each try to connect.
let connectPromise;

/**
 * Connects once and resolves to the collections:
 * { users, books, orders, payments, wishlist }
 */
function connectDB() {
  if (!connectPromise) {
    connectPromise = (async () => {
      await client.connect();
      const db = client.db("bookCourierDB");
      collections.users = db.collection("users");
      collections.books = db.collection("books");
      collections.orders = db.collection("orders");
      collections.payments = db.collection("payments");
      collections.wishlist = db.collection("wishlist");
      console.log("✅ MongoDB Connected!");
      await ensureIndexes();
      return collections;
    })().catch((err) => {
      connectPromise = null; // allow a retry on the next request
      throw err;
    });
  }
  return connectPromise;
}

module.exports = { connectDB };
