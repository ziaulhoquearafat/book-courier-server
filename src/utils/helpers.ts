import type { Book, Role } from "../types/models";

// ObjectId.isValid() also accepts any 12-character string, so check the
// 24-hex-character form the client actually sends.
export const isValidId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f\d]{24}$/i.test(id);

export const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const ALLOWED_ROLES: readonly Role[] = ["user", "librarian", "admin"];

export const isRole = (value: unknown): value is Role =>
  ALLOWED_ROLES.includes(value as Role);

// MongoDB duplicate-key error (a unique index stopped an insert)
export const isDuplicateKeyError = (err: unknown): boolean =>
  (err as { code?: unknown } | null)?.code === 11000;

// Fields a librarian must never set directly through the request body
const PROTECTED_BOOK_FIELDS = [
  "_id",
  "addedBy",
  "ratings",
  "status",
  "createdAt",
  "updatedAt",
];

// The result can also hold extra fields the client sent; they are stored
// as before but are not part of the Book type.
export const pickEditableBookFields = (
  body: Record<string, unknown> = {}
): Partial<Book> => {
  const fields: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (PROTECTED_BOOK_FIELDS.includes(key)) continue;
    if (key.startsWith("$") || key.includes(".")) continue;
    fields[key] = value;
  }
  return fields;
};

// The client reads `isPublished` (e.g. the admin's Manage Books page), while
// the database stores `status`. Every book the API returns gets both.
export const toBookResponse = <T extends { status?: string }>(book: T) => ({
  ...book,
  isPublished: book.status === "published",
});
