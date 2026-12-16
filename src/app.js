const express = require("express");
const cors = require("cors");
const routes = require("./routes");
const { notFound, errorHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(cors({ origin: [process.env.CLIENT_DOMAIN], credentials: true }));
app.use(express.json());

// Ping
app.get("/", (req, res) => res.send("Book Courier Server is Running"));

app.use(routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
