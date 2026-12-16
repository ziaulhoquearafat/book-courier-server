import type { RequestParamHandler } from "express";
import { isValidId } from "../utils/helpers";

// Used with router.param("id", validateId): a malformed `:id` in the URL
// gets a 400 instead of a 500 from `new ObjectId(...)`.
// Param callbacks only apply to the router they are added to, so every
// router with an `:id` route adds it.
const validateId: RequestParamHandler = (req, res, next, id) => {
  if (!isValidId(id)) {
    res.status(400).send({ message: "Invalid id" });
    return;
  }
  next();
};

export default validateId;
