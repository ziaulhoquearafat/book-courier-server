# Book Courier — Server

The backend of **Book Courier**, an online bookshop where librarians list books, an admin publishes them, and customers order, pay with Stripe, and review what they received.

- **Client:** [book-courier-client](https://github.com/ziaulhoquearafat/book-courier-client) (React + Vite)
- **API docs:** `/api-docs` on any running server (Swagger UI), or the raw OpenAPI document at `/openapi.json`

## Tech stack

| | |
|---|---|
| Runtime | Node.js 22, TypeScript |
| Web | Express 5 |
| Database | MongoDB (official driver) |
| Auth | Firebase Authentication (ID tokens checked with `firebase-admin`) |
| Payments | Stripe Checkout, with refunds |
| Validation | zod |
| Security | helmet, express-rate-limit |
| Tests | Vitest + Supertest |
| Hosting | Vercel |

## Getting started

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev            # http://localhost:3000, restarts on changes
```

See [`.env.example`](.env.example) for every variable and where to get it.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Run locally with `tsx`, restarting on file changes |
| `npm test` | Run the test suite once (`npm run test:watch` to keep it running) |
| `npm run typecheck` | Check types in the source and the tests |
| `npm run build` | Compile to `dist/` |
| `npm start` | Run the compiled server (`dist/index.js`) |

The tests need no database or keys: MongoDB, Firebase and Stripe are replaced by in-memory fakes (`tests/setup.ts`, `tests/helpers/`).

## Roles

| Role | Can |
|---|---|
| `user` | Browse, order, pay, cancel a pending order (refunded if paid), wishlist, review delivered books |
| `librarian` | Add books (they start unpublished), edit and unpublish own books, ship and deliver orders of own books |
| `admin` | Everything above, plus publish/unpublish and delete any book, list users and change roles |

Everyone starts as `user`; only an admin can change a role.

## Order and payment flow

1. The customer places an order: `pending`, `unpaid`.
2. `POST /create-checkout-session` sends them to Stripe Checkout. The price always comes from the database.
3. Stripe returns them to the client's payment-success page, which calls `POST /verify-payment`: the order becomes `paid` and stays `pending`.
4. The librarian moves it to `shipped`, then `delivered`. After delivery the customer can review the book.
5. Cancelling a pending order (customer or librarian) refunds it through Stripe if it was paid. If Stripe fails, nothing changes.

## Project structure

```
index.ts                  entry point: loads .env, exports the app (Vercel), listens locally
src/
  app.ts                  Express app: CORS, helmet, rate limit, routes, 404, errors
  config/                 MongoDB connection and indexes, Firebase Admin, Stripe
  middlewares/            verifyJWT, verifyRole, validate (zod), validateId, security, errorHandler
  schemas/                zod schemas for every request body and the /books query
  controllers/            route handlers per feature
  services/               shared logic (order cancellation and refunds)
  routes/                 one router per feature, plus the docs routes
  docs/openapi.ts         the OpenAPI document (request bodies generated from the schemas)
  types/                  MongoDB document types, Express request fields
  utils/                  small helpers, HttpError
tests/                    Vitest tests and the in-memory fakes
```

## Errors

Errors are JSON: `{ "message": "..." }`. Validation errors (400) also list each problem:

```json
{
  "message": "Title is required",
  "errors": [{ "field": "title", "message": "Title is required" }]
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid input or malformed id |
| 401 | Missing or invalid Firebase ID token |
| 403 | Signed in, but not allowed |
| 404 | Not found |
| 409 | The data changed meanwhile, or a paid order cannot be refunded automatically |
| 429 | Rate limit reached (300 requests / 15 min per IP; 30 on the Stripe routes) |
| 502 | Stripe failed |

## Deploying

Vercel builds `index.ts` with `@vercel/node` (see `vercel.json`) on Node 22 (`engines` in `package.json`). Set the variables from `.env.example` in the Vercel project settings.

Rate-limit counters live in each server instance's memory, so on Vercel the real limit is somewhat higher than configured.
