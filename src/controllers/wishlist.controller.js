const { ObjectId } = require("mongodb");
const { connectDB } = require("../config/db");
const { isValidId } = require("../utils/helpers");

// POST /wishlist
const addToWishlist = async (req, res) => {
  const { wishlist } = await connectDB();
  const { bookId } = req.body || {};
  if (!isValidId(bookId))
    return res.status(400).send({ message: "Invalid book id" });
  const existing = await wishlist.findOne({ userEmail: req.tokenEmail, bookId });
  if (existing) return res.send({ message: "Already in wishlist" });

  try {
    const result = await wishlist.insertOne({
      userEmail: req.tokenEmail,
      bookId,
      addedAt: new Date(),
    });
    res.send({ success: true, result });
  } catch (err) {
    // Double click: the unique index stops the second insert
    if (err.code === 11000)
      return res.send({ message: "Already in wishlist" });
    throw err;
  }
};

// GET /my-wishlist - the user's wishlist with full book details
const getMyWishlist = async (req, res) => {
  const { wishlist, books } = await connectDB();
  const items = await wishlist.find({ userEmail: req.tokenEmail }).toArray();
  // Skip any old entry with a malformed id instead of failing the whole list
  const bookIds = items
    .filter((item) => isValidId(item.bookId))
    .map((item) => new ObjectId(item.bookId));
  const list = await books.find({ _id: { $in: bookIds } }).toArray();
  res.send({ success: true, books: list });
};

// DELETE /wishlist/:bookId
const removeFromWishlist = async (req, res) => {
  const { wishlist } = await connectDB();
  const result = await wishlist.deleteOne({
    userEmail: req.tokenEmail,
    bookId: req.params.bookId,
  });
  res.send({ success: true, result });
};

module.exports = { addToWishlist, getMyWishlist, removeFromWishlist };
