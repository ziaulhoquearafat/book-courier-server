import type { Request, Response } from "express";
import { ObjectId } from "mongodb";
import { connectDB } from "../config/db";
import type { CreateUserBody, UpdateProfileBody, UpdateRoleBody } from "../schemas";
import { isDuplicateKeyError, omitUndefined } from "../utils/helpers";

// POST /users - create the user on first sign-up / login.
// The role is always "user"; only an admin can change it.
export const createUser = async (req: Request, res: Response) => {
  const { users } = await connectDB();
  const { email, name, image, photo } = req.body as CreateUserBody;

  const existing = await users.findOne({ email });
  if (existing)
    return res.send({ message: "User already exists", insertedId: null });

  try {
    const result = await users.insertOne({
      email,
      ...omitUndefined({
        name: name ?? undefined,
        // Google login sends the picture as `photo`, the other forms as
        // `image`; it is always stored as `image`
        image: image ?? photo ?? undefined,
      }),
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

  const { name, image } = req.body as UpdateProfileBody;
  const result = await users.updateOne(
    { email },
    { $set: { ...omitUndefined({ name, image }), updatedAt: new Date() } }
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
  const { role } = req.body as UpdateRoleBody;
  const result = await users.updateOne(
    { _id: new ObjectId(req.params.id as string) },
    { $set: { role } }
  );
  res.send(result);
};
