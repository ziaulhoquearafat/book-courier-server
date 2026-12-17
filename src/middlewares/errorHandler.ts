import type { ErrorRequestHandler, RequestHandler } from "express";
import { HttpError } from "../utils/httpError";

export const notFound: RequestHandler = (req, res) => {
  res.status(404).send({ message: "Route not found" });
};

// Express 5 sends errors from async routes here, so a route without its own
// try/catch still answers with JSON instead of an HTML error page.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) return;
  // An expected refusal thrown on purpose: answer with its status
  if (err instanceof HttpError) {
    res.status(err.status).send({ message: err.message });
    return;
  }
  console.error(`${req.method} ${req.originalUrl} error:`, err);
  const type = (err as { type?: unknown } | null)?.type;
  if (type === "entity.parse.failed") {
    res.status(400).send({ message: "Invalid JSON body" });
    return;
  }
  if (type === "StripeInvalidRequestError") {
    res.status(400).send({ message: "Invalid payment request" });
    return;
  }
  // Stripe could not be reached or failed on its side
  if (typeof type === "string" && type.startsWith("Stripe")) {
    res.status(502).send({ message: "Payment service error, please try again" });
    return;
  }
  res.status(500).send({ message: "Something went wrong" });
};
