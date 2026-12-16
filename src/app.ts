import express from "express";
import cors from "cors";
import routes from "./routes";
import { errorHandler, notFound } from "./middlewares/errorHandler";

const app = express();

app.use(cors({ origin: [process.env.CLIENT_DOMAIN as string], credentials: true }));
app.use(express.json());

// Ping
app.get("/", (req, res) => {
  res.send("Book Courier Server is Running");
});

app.use(routes);

app.use(notFound);
app.use(errorHandler);

export default app;
