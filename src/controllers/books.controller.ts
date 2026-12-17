import type { Request, Response } from "express";
import { ObjectId, type Sort } from "mongodb";
import { connectDB } from "../config/db";
import type { Book } from "../types/models";
import type { AddBookBody, BookStatusBody, BooksQuery, UpdateBookBody } from "../schemas";
import { escapeRegex, omitUndefined, toBookResponse } from "../utils/helpers";

// GET /books - published books, with search, sort and optional pagination
export const getPublishedBooks = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  try {
    const { search, sort, page, limit } = req.validatedQuery as BooksQuery;
    const query: Record<string, unknown> = { status: "published" };
    if (typeof search === "string" && search.trim()) {
      // Escape the text so it is matched literally, not run as a regex
      const safeSearch = escapeRegex(search.trim().slice(0, 100));
      query.title = { $regex: safeSearch, $options: "i" };
    }
    let sortOption: Sort = {};
    if (sort === "price_asc") sortOption = { price: 1 };
    if (sort === "price_desc") sortOption = { price: -1 };
    if (sort === "newest") sortOption = { createdAt: -1 };

    // Without ?page= the response stays a plain array, as before
    if (page === undefined) {
      const list = await books.find(query).sort(sortOption).toArray();
      return res.send(list.map(toBookResponse));
    }

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(String(limit), 10) || 12));
    const [list, total] = await Promise.all([
      books
        .find(query)
        .sort(sortOption)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .toArray(),
      books.countDocuments(query),
    ]);
    res.send({
      books: list.map(toBookResponse),
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    console.error("Get books error:", err);
    res.status(500).send({ message: "Failed to fetch books" });
  }
};

// GET /books/latest - for the homepage
export const getLatestBooks = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  try {
    const list = await books
      .find({ status: "published" })
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray();
    res.send(list.map(toBookResponse));
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch latest books" });
  }
};

// GET /all-books (admin) - including unpublished
export const getAllBooks = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  try {
    const list = await books.find().toArray();
    res.send(list.map(toBookResponse));
  } catch (error) {
    console.error("Get all books error:", error);
    res.status(500).send({ message: "Failed to fetch all books" });
  }
};

// GET /books/:id
export const getBookById = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  try {
    const id = req.params.id as string;
    const book = await books.findOne({ _id: new ObjectId(id) });
    if (!book) return res.status(404).send({ message: "Book not found" });
    res.send(toBookResponse(book));
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch book" });
  }
};

// POST /books (librarian) - always starts unpublished, admin publishes it
export const addBook = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  // `status` from the form is ignored: only an admin can publish
  const { status: _ignored, ...book } = req.body as AddBookBody;
  const result = await books.insertOne({
    ...omitUndefined(book),
    addedBy: req.tokenEmail as string,
    status: "unpublished",
    ratings: [],
    createdAt: new Date(),
  });
  res.send(result);
};

// PATCH /books/:id (librarian) - only their own book
export const updateBook = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  const id = req.params.id as string;
  const book = await books.findOne({ _id: new ObjectId(id) });
  if (!book) return res.status(404).send({ message: "Book not found" });
  if (book.addedBy !== req.tokenEmail)
    return res
      .status(403)
      .send({ message: "You can only edit your own books!" });

  const { status: requestedStatus, ...fields } = req.body as UpdateBookBody;
  const updates: Partial<Book> = {
    ...omitUndefined(fields),
    updatedAt: new Date(),
  };

  // A librarian may hide (unpublish) their own book, but only an admin can
  // publish it. The edit form sends the book's current status back with
  // every save, so an unchanged status is simply ignored.
  if (requestedStatus !== undefined && requestedStatus !== book.status) {
    if (requestedStatus !== "unpublished")
      return res
        .status(403)
        .send({ message: "Only an admin can publish a book" });
    updates.status = "unpublished";
  }
  const result = await books.updateOne(
    { _id: new ObjectId(id) },
    { $set: updates }
  );
  res.send(result);
};

// GET /my-books (librarian)
export const getMyBooks = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  const list = await books.find({ addedBy: req.tokenEmail }).toArray();
  res.send(list.map(toBookResponse));
};

// DELETE /books/:id (admin)
export const deleteBook = async (req: Request, res: Response) => {
  const { books, orders } = await connectDB();
  const id = req.params.id as string;
  const result = await books.deleteOne({ _id: new ObjectId(id) });
  // Only remove unpaid orders; paid orders are financial records and stay.
  // Each order already keeps its own copy of the title, image and price.
  await orders.deleteMany({
    bookId: id,
    paymentStatus: { $ne: "paid" },
  });
  res.send(result);
};

// PATCH /books/:id/status (admin) - publish / unpublish
export const updateBookStatus = async (req: Request, res: Response) => {
  const { books } = await connectDB();
  const id = req.params.id as string;
  const { isPublished } = req.body as BookStatusBody;
  const result = await books.updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        status: isPublished ? "published" : "unpublished",
        updatedAt: new Date(),
      },
    }
  );
  res.send(result);
};
