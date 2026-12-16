import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { connectDB } from "../config/db";
import { ALLOWED_ROLES, isDuplicateKeyError, isRole } from "../utils/helpers";

// POST /users - create the user on first sign-up / login
export const createUser = async (req: Request, res: Response) => {
  const { users } = await connectDB();
  const { _id, role, createdAt, photo, ...user } = req.body || {};
  if (typeof user.email !== "string" || !user.email.trim())
    return res.status(400).send({ message: "Email is required" });

  const existing = await users.findOne({ email: user.email });
  if (existing)
    return res.send({ message: "User already exists", insertedId: null });

  // Google login sends the picture as `photo`, the other forms as `image`;
  // it is always stored as `image`
  if (user.image === undefined && typeof photo === "string") user.image = photo;

  try {
    const result = await users.insertOne({
      ...user,
      email: user.email,
      role: "user",
      createdAt: new Date(),
    });
    res.send(result);
  } catch (err) {
    // Two sign-up requests at the same moment: the unique index stops the second
    if (isDuplicateKeyError(err))
      return res.send({ message: "User already exists", insertedId: null });
    throw err;
  }
};

// GET /users/:email/role
export const getUserRole = async (req: Request, res: Response) => {
  const { users } = await connectDB();
  const email = req.params.email as string;
  if (email !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });
  const user = await users.findOne({ email });
  res.send({ role: user?.role || "user" });
};

// PATCH /users/:email - update own profile
export const updateProfile = async (req: Request, res: Response) => {
  const { users } = await connectDB();
  const email = req.params.email as string;
  if (email !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });

  const { name, image } = req.body;
  const result = await users.updateOne(
    { email },
    { $set: { name, image, updatedAt: new Date() } }
  );
  res.send(result);
};

// GET /users (admin)
export const getAllUsers = async (req: Request, res: Response) => {
  const { users } = await connectDB();
  const allUsers = await users.find().toArray();
  res.send(allUsers);
};

// PATCH /users/:id/role (admin)
export const updateUserRole = async (req: Request, res: Response) => {
  const { users } = await connectDB();
  const role: unknown = req.body?.role;
  if (!isRole(role))
    return res
      .status(400)
      .send({ message: `Role must be one of: ${ALLOWED_ROLES.join(", ")}` });
  const result = await users.updateOne(
    { _id: new ObjectId(req.params.id as string) },
    { $set: { role } }
  );
  res.send(result);
};
