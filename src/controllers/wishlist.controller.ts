import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { connectDB } from "../config/db";
import { isDuplicateKeyError, isValidId, toBookResponse } from "../utils/helpers";

// POST /wishlist
export const addToWishlist = async (req: Request, res: Response) => {
  const { wishlist } = await connectDB();
  const bookId: unknown = req.body?.bookId;
  if (!isValidId(bookId))
    return res.status(400).send({ message: "Invalid book id" });
  const userEmail = req.tokenEmail as string;
  const existing = await wishlist.findOne({ userEmail, bookId });
  if (existing) return res.send({ message: "Already in wishlist" });

  try {
    const result = await wishlist.insertOne({
      userEmail,
      bookId,
      addedAt: new Date(),
    });
    res.send({ success: true, result });
  } catch (err) {
    // Double click: the unique index stops the second insert
    if (isDuplicateKeyError(err))
      return res.send({ message: "Already in wishlist" });
    throw err;
  }
};

// GET /my-wishlist - the user's wishlist with full book details
export const getMyWishlist = async (req: Request, res: Response) => {
  const { wishlist, books } = await connectDB();
  const items = await wishlist.find({ userEmail: req.tokenEmail }).toArray();
  // Skip any old entry with a malformed id instead of failing the whole list
  const bookIds = items
    .filter((item) => isValidId(item.bookId))
    .map((item) => new ObjectId(item.bookId));
  const list = await books.find({ _id: { $in: bookIds } }).toArray();
  res.send({ success: true, books: list.map(toBookResponse) });
};

// DELETE /wishlist/:bookId
export const removeFromWishlist = async (req: Request, res: Response) => {
  const { wishlist } = await connectDB();
  const result = await wishlist.deleteOne({
    userEmail: req.tokenEmail,
    bookId: req.params.bookId as string,
  });
  res.send({ success: true, result });
};
