const { ObjectId } = require("mongodb");
const { connectDB } = require("../config/db");

// POST /books/:id/review - only after the user's order was delivered
const addReview = async (req, res) => {
  const { books, orders } = await connectDB();
  const bookId = req.params.id;
  const { review } = req.body || {};
  const rating = Number(req.body?.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res
      .status(400)
      .send({ message: "Rating must be a whole number from 1 to 5" });
  if (review !== undefined && typeof review !== "string")
    return res.status(400).send({ message: "Review must be text" });
  if (typeof review === "string" && review.length > 2000)
    return res
      .status(400)
      .send({ message: "Review is too long (max 2000 characters)" });

  const order = await orders.findOne({
    bookId,
    userEmail: req.tokenEmail,
    orderStatus: "delivered",
  });
  if (!order)
    return res
      .status(403)
      .send({ message: "Only delivered orders can be reviewed" });

  // The "not reviewed yet" check is part of the update itself, so two
  // requests at the same moment cannot both add a review.
  const result = await books.updateOne(
    { _id: new ObjectId(bookId), "ratings.userEmail": { $ne: req.tokenEmail } },
    {
      $push: {
        ratings: {
          userEmail: req.tokenEmail,
          rating,
          review: review?.trim() || "",
          date: new Date(),
        },
      },
    }
  );
  if (result.matchedCount === 0) {
    const exists = await books.findOne({ _id: new ObjectId(bookId) });
    if (!exists) return res.status(404).send({ message: "Book not found" });
    return res.status(400).send({ message: "Already reviewed" });
  }
  res.send(result);
};

// GET /books/:id/reviews
const getReviews = async (req, res) => {
  const { books } = await connectDB();
  const book = await books.findOne(
    { _id: new ObjectId(req.params.id) },
    { projection: { ratings: 1 } }
  );
  if (!book) return res.status(404).send({ message: "Book not found" });
  res.send(book.ratings || []);
};

module.exports = { addReview, getReviews };
