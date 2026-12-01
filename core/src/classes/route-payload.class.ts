import { HttpException } from './http-exception.class';
import { RedirectException } from './redirect-exception.class';

export class RoutePayload<TValue extends {
  [key: string]: any;
} = {
  [key: string]: any;
}> {
  readonly value: TValue | undefined;
  readonly error: HttpException | undefined;

  constructor({ value, error }: Partial<RoutePayload<TValue>>) {
    this.value = value ?? undefined;
    this.error = error ? HttpException.create(error) : undefined;
  }

  toJSON(): {
    [key: string]: any;
  } {
    return {
      value: this.value,
      error: this.error && {
        message: this.error.message,
        statusCode: this.error.statusCode,
        details: this.error.details,
        stack: this.error.stack,
      },
    };
  }

  static success<TValue extends {
    [key: string]: any;
  }>(value: TValue): RoutePayload<TValue> {
    return new RoutePayload(
      {
        value,
      },
    );
  }

  static fail(error: string | Error): RoutePayload {
    if (error instanceof RedirectException) {
      throw error;
    }

    return new RoutePayload(
      {
        error: HttpException.create(error),
      },
    );
  }
}
