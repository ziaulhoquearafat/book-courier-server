// ObjectId.isValid() also accepts any 12-character string, so check the
// 24-hex-character form the client actually sends.
export const isValidId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f\d]{24}$/i.test(id);

export const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// MongoDB duplicate-key error (a unique index stopped an insert)
export const isDuplicateKeyError = (err: unknown): boolean =>
  (err as { code?: unknown } | null)?.code === 11000;

// The client reads `isPublished` (e.g. the admin's Manage Books page), while
// the database stores `status`. Every book the API returns gets both.
export const toBookResponse = <T extends { status?: string }>(book: T) => ({
  ...book,
  isPublished: book.status === "published",
});

/**
 * Drops keys whose value is undefined, so optional fields the client did not
 * send are not written to MongoDB as null.
 */
export const omitUndefined = <T extends Record<string, unknown>>(obj: T) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as { [K in keyof T]?: Exclude<T[K], undefined> };
