const express = require("express");
const verifyJWT = require("../middlewares/verifyJWT");
const { verifyAdmin, verifyLibrarian } = require("../middlewares/verifyRole");
const validateId = require("../middlewares/validateId");
const books = require("../controllers/books.controller");

const router = express.Router();
router.param("id", validateId);

// Public
router.get("/books", books.getPublishedBooks);
router.get("/books/latest", books.getLatestBooks); // must stay before /books/:id
router.get("/books/:id", books.getBookById);

// Librarian
router.post("/books", verifyJWT, verifyLibrarian, books.addBook);
router.patch("/books/:id", verifyJWT, verifyLibrarian, books.updateBook);
router.get("/my-books", verifyJWT, verifyLibrarian, books.getMyBooks);

// Admin
router.get("/all-books", verifyJWT, verifyAdmin, books.getAllBooks);
router.patch("/books/:id/status", verifyJWT, verifyAdmin, books.updateBookStatus);
router.delete("/books/:id", verifyJWT, verifyAdmin, books.deleteBook);

module.exports = router;
