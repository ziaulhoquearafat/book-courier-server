const { ObjectId } = require("mongodb");
const { connectDB } = require("../config/db");
const { ALLOWED_ROLES } = require("../utils/helpers");

// POST /users - create the user on first sign-up / login
const createUser = async (req, res) => {
  const { users } = await connectDB();
  const { _id, role, createdAt, ...user } = req.body || {};
  if (typeof user.email !== "string" || !user.email.trim())
    return res.status(400).send({ message: "Email is required" });

  const existing = await users.findOne({ email: user.email });
  if (existing)
    return res.send({ message: "User already exists", insertedId: null });

  try {
    const result = await users.insertOne({
      ...user,
      role: "user",
      createdAt: new Date(),
    });
    res.send(result);
  } catch (err) {
    // Two sign-up requests at the same moment: the unique index stops the second
    if (err.code === 11000)
      return res.send({ message: "User already exists", insertedId: null });
    throw err;
  }
};

// GET /users/:email/role
const getUserRole = async (req, res) => {
  const { users } = await connectDB();
  const email = req.params.email;
  if (email !== req.tokenEmail)
    return res.status(403).send({ message: "Forbidden" });
  const user = await users.findOne({ email });
  res.send({ role: user?.role || "user" });
};

// PATCH /users/:email - update own profile
const updateProfile = async (req, res) => {
  const { users } = await connectDB();
  const email = req.params.email;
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
const getAllUsers = async (req, res) => {
  const { users } = await connectDB();
  const allUsers = await users.find().toArray();
  res.send(allUsers);
};

// PATCH /users/:id/role (admin)
const updateUserRole = async (req, res) => {
  const { users } = await connectDB();
  const { role } = req.body || {};
  if (!ALLOWED_ROLES.includes(role))
    return res
      .status(400)
      .send({ message: `Role must be one of: ${ALLOWED_ROLES.join(", ")}` });
  const result = await users.updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: { role } }
  );
  res.send(result);
};

module.exports = {
  createUser,
  getUserRole,
  updateProfile,
  getAllUsers,
  updateUserRole,
};
