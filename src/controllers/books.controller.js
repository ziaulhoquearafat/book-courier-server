const { ObjectId } = require("mongodb");
const { connectDB } = require("../config/db");
const { escapeRegex, pickEditableBookFields } = require("../utils/helpers");

// GET /books - published books, with search, sort and optional pagination
const getPublishedBooks = async (req, res) => {
  const { books } = await connectDB();
  try {
    const { search, sort, page, limit } = req.query;
    let query = { status: "published" };
    if (typeof search === "string" && search.trim()) {
      // Escape the text so it is matched literally, not run as a regex
      const safeSearch = escapeRegex(search.trim().slice(0, 100));
      query.title = { $regex: safeSearch, $options: "i" };
    }
    let sortOption = {};
    if (sort === "price_asc") sortOption = { price: 1 };
    if (sort === "price_desc") sortOption = { price: -1 };
    if (sort === "newest") sortOption = { createdAt: -1 };

    // Without ?page= the response stays a plain array, as before
    if (page === undefined) {
      const list = await books.find(query).sort(sortOption).toArray();
      return res.send(list);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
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
      books: list,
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
const getLatestBooks = async (req, res) => {
  const { books } = await connectDB();
  try {
    const list = await books
      .find({ status: "published" })
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray();
    res.send(list);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch latest books" });
  }
};

// GET /all-books (admin) - including unpublished
const getAllBooks = async (req, res) => {
  const { books } = await connectDB();
  try {
    const list = await books.find().toArray();
    res.send(list);
  } catch (error) {
    console.error("Get all books error:", error);
    res.status(500).send({ message: "Failed to fetch all books" });
  }
};

// GET /books/:id
const getBookById = async (req, res) => {
  const { books } = await connectDB();
  try {
    const { id } = req.params;
    const book = await books.findOne({ _id: new ObjectId(id) });
    if (!book) return res.status(404).send({ message: "Book not found" });
    res.send(book);
  } catch (err) {
    res.status(500).send({ message: "Failed to fetch book" });
  }
};

// POST /books (librarian) - always starts unpublished, admin publishes it
const addBook = async (req, res) => {
  const { books } = await connectDB();
  const book = pickEditableBookFields(req.body);
  const result = await books.insertOne({
    ...book,
    addedBy: req.tokenEmail,
    status: "unpublished",
    ratings: [],
    createdAt: new Date(),
  });
  res.send(result);
};

// PATCH /books/:id (librarian) - only their own book
const updateBook = async (req, res) => {
  const { books } = await connectDB();
  const id = req.params.id;
  const book = await books.findOne({ _id: new ObjectId(id) });
  if (!book) return res.status(404).send({ message: "Book not found" });
  if (book.addedBy !== req.tokenEmail)
    return res
      .status(403)
      .send({ message: "You can only edit your own books!" });

  const updates = { ...pickEditableBookFields(req.body), updatedAt: new Date() };

  // A librarian may hide (unpublish) their own book, but only an admin can publish
  if (req.body?.status !== undefined) {
    if (req.body.status !== "unpublished")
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
const getMyBooks = async (req, res) => {
  const { books } = await connectDB();
  const list = await books.find({ addedBy: req.tokenEmail }).toArray();
  res.send(list);
};

// DELETE /books/:id (admin)
const deleteBook = async (req, res) => {
  const { books, orders } = await connectDB();
  const id = req.params.id;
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
const updateBookStatus = async (req, res) => {
  const { books } = await connectDB();
  const id = req.params.id;
  const { isPublished } = req.body || {};
  if (typeof isPublished !== "boolean")
    return res.status(400).send({ message: "isPublished must be true or false" });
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

module.exports = {
  getPublishedBooks,
  getLatestBooks,
  getAllBooks,
  getBookById,
  addBook,
  updateBook,
  getMyBooks,
  deleteBook,
  updateBookStatus,
};
