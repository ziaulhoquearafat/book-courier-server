/**
 * An error with an HTTP status. Throw it from a route or service and the
 * error handler answers with that status and `{ message }`.
 */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}
