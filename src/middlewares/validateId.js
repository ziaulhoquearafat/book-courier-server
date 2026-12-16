const { isValidId } = require("../utils/helpers");

// Used with router.param("id", validateId): a malformed `:id` in the URL
// gets a 400 instead of a 500 from `new ObjectId(...)`.
// Param callbacks only apply to the router they are added to, so every
// router with an `:id` route adds it.
const validateId = (req, res, next, id) => {
  if (!isValidId(id)) return res.status(400).send({ message: "Invalid id" });
  next();
};

module.exports = validateId;
