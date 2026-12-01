export class HttpException extends Error {
  constructor(
    readonly message: string,
    readonly statusCode: number = 500,
    readonly details: {
      [key: string]: any;
    } = {},
  ) {
    super(message);
    this.name = 'HttpException';
    Object.setPrototypeOf(this, HttpException.prototype);
  }

  static create(error: string | Error): HttpException {
    if (error instanceof HttpException) {
      return error;
    }

    const exception = new HttpException(
      (error as Error).message || (error as string),
      (error as HttpException).statusCode || 500,
      (error as HttpException).details || (typeof error === 'string' ? undefined : error),
    );

    if ((error as Error).stack) {
      exception.stack = (error as Error).stack;
    }

    return exception;
  }
}
