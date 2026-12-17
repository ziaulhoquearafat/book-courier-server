import type { RequestHandler } from "express";
import type { z } from "zod";

interface Schemas {
  body?: z.ZodType;
  query?: z.ZodType;
}

/**
 * Checks req.body and/or req.query against zod schemas. On success the
 * parsed values replace the raw ones (unknown fields dropped, numbers
 * coerced): req.body, and req.validatedQuery because Express 5 does not
 * allow replacing req.query. On failure it answers 400:
 *   { message: "<first problem>", errors: [{ field, message }, ...] }
 */
export const validate =
  ({ body, query }: Schemas): RequestHandler =>
  (req, res, next) => {
    const problems: { field: string; message: string }[] = [];

    if (body) {
      const result = body.safeParse(req.body ?? {});
      if (result.success) req.body = result.data;
      else
        for (const issue of result.error.issues)
          problems.push({ field: issue.path.join("."), message: issue.message });
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (result.success) req.validatedQuery = result.data as Record<string, unknown>;
      else
        for (const issue of result.error.issues)
          problems.push({ field: issue.path.join("."), message: issue.message });
    }

    if (problems.length) {
      res.status(400).send({ message: problems[0].message, errors: problems });
      return;
    }
    next();
  };
