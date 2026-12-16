import type { RequestHandler } from "express";
import { connectDB } from "../config/db";

// Use after verifyJWT: these read req.tokenEmail.

export const verifyAdmin: RequestHandler = async (req, res, next) => {
  const { users } = await connectDB();
  const user = await users.findOne({ email: req.tokenEmail });
  if (!user || user.role !== "admin") {
    res.status(403).send({ message: "Forbidden" });
    return;
  }
  next();
};

// Librarians and admins both pass
export const verifyLibrarian: RequestHandler = async (req, res, next) => {
  const { users } = await connectDB();
  const user = await users.findOne({ email: req.tokenEmail });
  if (!user || (user.role !== "librarian" && user.role !== "admin")) {
    res.status(403).send({ message: "Forbidden" });
    return;
  }
  req.userRole = user.role;
  next();
};
