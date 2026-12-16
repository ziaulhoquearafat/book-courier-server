const notFound = (req, res) => {
  res.status(404).send({ message: "Route not found" });
};

// Express 5 sends errors from async routes here, so a route without its own
// try/catch still answers with JSON instead of an HTML error page.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error(`${req.method} ${req.originalUrl} error:`, err);
  if (res.headersSent) return;
  if (err.type === "entity.parse.failed")
    return res.status(400).send({ message: "Invalid JSON body" });
  if (err.type === "StripeInvalidRequestError")
    return res.status(400).send({ message: "Invalid payment request" });
  res.status(500).send({ message: "Something went wrong" });
};

module.exports = { notFound, errorHandler };
