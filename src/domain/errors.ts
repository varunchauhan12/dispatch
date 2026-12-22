/** A domain error with a stable machine-readable code and the HTTP status the API should use. */
export class DispatchError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status: number, message: string) {
    super(message);
    this.name = 'DispatchError';
    this.code = code;
    this.status = status;
  }
}

export const badRequest = (code: string, message: string) => new DispatchError(code, 400, message);
export const unauthorized = (message = 'Sign in with a known local account.') => new DispatchError('unauthorized', 401, message);
export const forbidden = (message = 'You do not have permission to do that.') => new DispatchError('forbidden', 403, message);
export const notFound = (what: string) => new DispatchError('not_found', 404, `${what} was not found.`);
export const conflict = (code: string, message: string) => new DispatchError(code, 409, message);
