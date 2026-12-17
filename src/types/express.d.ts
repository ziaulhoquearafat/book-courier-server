import type { Role } from "./models";

// Fields our middlewares add to the request
declare global {
  namespace Express {
    interface Request {
      /** Set by verifyJWT: the signed-in user's email from the Firebase token */
      tokenEmail?: string;
      /** Set by verifyLibrarian: the user's role */
      userRole?: Role;
      /** Set by validate({ query }): the parsed query string */
      validatedQuery?: Record<string, unknown>;
    }
  }
}

export {};
