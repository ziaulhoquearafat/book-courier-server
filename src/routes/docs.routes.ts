import { Router } from "express";
import helmet from "helmet";
import { openApiDocument } from "../docs/openapi";

// API docs: GET /openapi.json (the document) and GET /api-docs (Swagger UI).
// Swagger UI is loaded from jsDelivr: the swagger-ui-express package often
// cannot find its static files inside a Vercel function.

const SWAGGER_UI = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.36.0";

const router = Router();

router.get("/openapi.json", (_req, res) => {
  res.json(openApiDocument);
});

// The page needs Swagger UI's script and styles from the CDN, so it relaxes
// the strict default Content-Security-Policy for itself only.
const docsCsp = helmet.contentSecurityPolicy({
  directives: {
    "script-src": ["'self'", "https://cdn.jsdelivr.net"],
    "style-src": ["'self'", "https://cdn.jsdelivr.net", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "https://cdn.jsdelivr.net"],
  },
});

router.get("/api-docs", docsCsp, (_req, res) => {
  res.type("html").send(`<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Book Courier API</title>
    <link rel="stylesheet" href="${SWAGGER_UI}/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="${SWAGGER_UI}/swagger-ui-bundle.js"></script>
    <script src="/api-docs/init.js"></script>
  </body>
</html>`);
});

// Kept out of the page so the CSP needs no 'unsafe-inline' for scripts
router.get("/api-docs/init.js", (_req, res) => {
  res
    .type("application/javascript")
    .send(
      'window.ui = SwaggerUIBundle({ url: "/openapi.json", dom_id: "#swagger-ui", persistAuthorization: true });'
    );
});

export default router;
