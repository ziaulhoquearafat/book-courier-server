import express from "express";
import cors from "cors";
import routes from "./routes";
import docsRoutes from "./routes/docs.routes";
import { errorHandler, notFound } from "./middlewares/errorHandler";
import { generalLimiter, securityHeaders } from "./middlewares/security";

const app = express();

// Vercel puts one proxy in front of the app. Trusting it makes req.ip the
// visitor's address, so the rate limits count each visitor separately.
app.set("trust proxy", 1);

// CORS first, so even a 429 from the rate limiter reaches the browser
// with CORS headers and shows as "too many requests", not a CORS error
app.use(cors({ origin: [process.env.CLIENT_DOMAIN as string], credentials: true }));
app.use(securityHeaders);
app.use(generalLimiter);
app.use(express.json());

// Ping
app.get("/", (req, res) => {
  res.send("Book Courier Server is Running");
});

app.use(docsRoutes);
app.use(routes);

app.use(notFound);
app.use(errorHandler);

export default app;
