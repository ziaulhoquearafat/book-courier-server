import helmet from "helmet";
import { rateLimit, type Options } from "express-rate-limit";

/**
 * Security headers (X-Content-Type-Options, Strict-Transport-Security,
 * X-Frame-Options, a strict Content-Security-Policy, ...). The API only
 * returns JSON, so the defaults fit; /api-docs relaxes the CSP for itself.
 */
export const securityHeaders = helmet();

const fromEnv = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/**
 * Builds a per-IP rate limiter that answers 429 with the API's usual
 * { message } body.
 *
 * The counters live in memory. On Vercel each running instance keeps its
 * own counts, so the real limit is somewhat higher than configured; a
 * shared store (e.g. Redis) would make it exact.
 */
export const createLimiter = (options: Partial<Options>) =>
  rateLimit({
    windowMs: FIFTEEN_MINUTES,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message: "Too many requests, please try again later" },
    // The test suite sends many requests from one address
    skip: () => process.env.NODE_ENV === "test",
    ...options,
  });

/** Every route: RATE_LIMIT_MAX requests per 15 minutes per IP (default 300) */
export const generalLimiter = createLimiter({
  limit: fromEnv("RATE_LIMIT_MAX", 300),
});

/**
 * Payment routes, which call Stripe: RATE_LIMIT_PAYMENT_MAX requests per
 * 15 minutes per IP (default 30)
 */
export const paymentLimiter = createLimiter({
  limit: fromEnv("RATE_LIMIT_PAYMENT_MAX", 30),
});
