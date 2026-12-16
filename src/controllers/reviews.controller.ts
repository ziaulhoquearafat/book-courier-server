import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { connectDB } from "../config/db";
import type { Rating } from "../types/models";

// POST /books/:id/review - only after the user's order was delivered
export const addReview = async (req: Request, res: Response) => {
  const { books, orders } = await connectDB();
  const bookId = req.params.id as string;
  const userEmail = req.tokenEmail as string;
  const review: unknown = req.body?.review;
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
    userEmail,
    orderStatus: "delivered",
  });
  if (!order)
    return res
      .status(403)
      .send({ message: "Only delivered orders can be reviewed" });

  // The "not reviewed yet" check is part of the update itself, so two
  // requests at the same moment cannot both add a review.
  const newRating: Rating = {
    userEmail,
    rating,
    review: review?.trim() || "",
    date: new Date(),
  };
  const result = await books.updateOne(
    { _id: new ObjectId(bookId), "ratings.userEmail": { $ne: userEmail } },
    { $push: { ratings: newRating } }
  );
  if (result.matchedCount === 0) {
    const exists = await books.findOne({ _id: new ObjectId(bookId) });
    if (!exists) return res.status(404).send({ message: "Book not found" });
    return res.status(400).send({ message: "Already reviewed" });
  }
  res.send(result);
};

// GET /books/:id/reviews
export const getReviews = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  const book = await books.findOne(
    { _id: new ObjectId(req.params.id as string) },
    { projection: { ratings: 1 } }
  );
  if (!book) return res.status(404).send({ message: "Book not found" });
  res.send(book.ratings || []);
};
