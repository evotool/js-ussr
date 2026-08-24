export class RedirectException extends Error {
  constructor(
    readonly url: string,
    readonly statusCode: number = 302,
  ) {
    super(`Redirect to ${url}`);
    this.name = 'RedirectException';
    Object.setPrototypeOf(this, RedirectException.prototype);
  }
}
