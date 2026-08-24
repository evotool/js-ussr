import { inspect } from 'node:util';

export function log(...args: any[]): void {
  process.stdout.write(
    `${new Date().toISOString()} ${args
      .map((arg) => typeof arg === 'string' ? arg : inspect(arg, false, null, true))
      .join(' ')}\n`,
  );
}
