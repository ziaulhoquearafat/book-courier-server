// ObjectId.isValid() also accepts any 12-character string, so check the
// 24-hex-character form the client actually sends.
const isValidId = (id) => typeof id === "string" && /^[a-f\d]{24}$/i.test(id);

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ALLOWED_ROLES = ["user", "librarian", "admin"];

// Fields a librarian must never set directly through the request body
const PROTECTED_BOOK_FIELDS = [
  "_id",
  "addedBy",
  "ratings",
  "status",
  "createdAt",
  "updatedAt",
];

const pickEditableBookFields = (body = {}) => {
  const fields = {};
  for (const [key, value] of Object.entries(body)) {
    if (PROTECTED_BOOK_FIELDS.includes(key)) continue;
    if (key.startsWith("$") || key.includes(".")) continue;
    fields[key] = value;
  }
  return fields;
};

module.exports = {
  isValidId,
  escapeRegex,
  ALLOWED_ROLES,
  pickEditableBookFields,
};
