const { connectDB } = require("../config/db");

// Use after verifyJWT: these read req.tokenEmail.

const verifyAdmin = async (req, res, next) => {
  const { users } = await connectDB();
  const user = await users.findOne({ email: req.tokenEmail });
  if (!user || user.role !== "admin")
    return res.status(403).send({ message: "Forbidden" });
  next();
};

// Librarians and admins both pass
const verifyLibrarian = async (req, res, next) => {
  const { users } = await connectDB();
  const user = await users.findOne({ email: req.tokenEmail });
  if (!user || (user.role !== "librarian" && user.role !== "admin"))
    return res.status(403).send({ message: "Forbidden" });
  req.userRole = user.role;
  next();
};

module.exports = { verifyAdmin, verifyLibrarian };
