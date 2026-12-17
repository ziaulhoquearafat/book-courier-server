import type { RequestHandler } from "express";
import { firebaseAuth } from "../config/firebase";

// Checks the Firebase ID token in "Authorization: Bearer <token>"
// and puts the user's email on req.tokenEmail.
const verifyJWT: RequestHandler = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      res.status(401).send({ message: "Unauthorized" });
      return;
    }
    const token = authHeader.split(" ")[1];
    const decoded = await firebaseAuth.verifyIdToken(token);
    req.tokenEmail = decoded.email;
    next();
  } catch (err) {
    console.error("JWT Error:", (err as Error).message);
    res.status(401).send({ message: "Invalid token" });
  }
};

export default verifyJWT;
