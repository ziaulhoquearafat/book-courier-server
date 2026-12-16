const express = require("express");

const router = express.Router();

// Every router uses full paths (e.g. "/books/:id"), so all URLs stay
// exactly the same as before the split.
router.use(require("./users.routes"));
router.use(require("./books.routes"));
router.use(require("./orders.routes"));
router.use(require("./wishlist.routes"));
router.use(require("./reviews.routes"));
router.use(require("./payments.routes"));

module.exports = router;
