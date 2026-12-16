import type { ErrorRequestHandler, RequestHandler } from "express";

export const notFound: RequestHandler = (req, res) => {
  res.status(404).send({ message: "Route not found" });
};

// Express 5 sends errors from async routes here, so a route without its own
// try/catch still answers with JSON instead of an HTML error page.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  console.error(`${req.method} ${req.originalUrl} error:`, err);
  if (res.headersSent) return;
  const type = (err as { type?: unknown } | null)?.type;
  if (type === "entity.parse.failed") {
    res.status(400).send({ message: "Invalid JSON body" });
    return;
  }
  if (type === "StripeInvalidRequestError") {
    res.status(400).send({ message: "Invalid payment request" });
    return;
  }
  res.status(500).send({ message: "Something went wrong" });
};
