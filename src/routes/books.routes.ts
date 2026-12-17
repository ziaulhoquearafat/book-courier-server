import { Router } from "express";
import { validate } from "../middlewares/validate";
import { addBookBody, bookStatusBody, booksQuery, updateBookBody } from "../schemas";
import verifyJWT from "../middlewares/verifyJWT";
import { verifyAdmin, verifyLibrarian } from "../middlewares/verifyRole";
import validateId from "../middlewares/validateId";
import * as books from "../controllers/books.controller";

const router = Router();
router.param("id", validateId);

// Public
router.get("/books", validate({ query: booksQuery }), books.getPublishedBooks);
router.get("/books/latest", books.getLatestBooks); // must stay before /books/:id
router.get("/books/:id", books.getBookById);

// Librarian
router.post("/books", verifyJWT, verifyLibrarian, validate({ body: addBookBody }), books.addBook);
router.patch("/books/:id", verifyJWT, verifyLibrarian, validate({ body: updateBookBody }), books.updateBook);
router.get("/my-books", verifyJWT, verifyLibrarian, books.getMyBooks);

// Admin
router.get("/all-books", verifyJWT, verifyAdmin, books.getAllBooks);
router.patch("/books/:id/status", verifyJWT, verifyAdmin, validate({ body: bookStatusBody }), books.updateBookStatus);
router.delete("/books/:id", verifyJWT, verifyAdmin, books.deleteBook);

export default router;
