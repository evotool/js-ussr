import { type AnyDecorator } from '../types';

type Target = object;

export namespace Reflector {
  export function find<T>(key: string, target: Target): T | undefined;
  export function find<T>(key: string, target: Target, propertyKey: PropertyKey): T | undefined;

  export function find<T>(key: string, target: Target, propertyKey?: PropertyKey): T | undefined {
    return propertyKey === undefined
      ? (Reflect.getOwnMetadata(key, target) as T | undefined)
      : (Reflect.getOwnMetadata(key, target, propertyKey as string | symbol) as T | undefined);
  }

  export function get<T>(key: string, target: Target): T;
  export function get<T>(key: string, target: Target, propertyKey: PropertyKey): T;

  export function get<T>(key: string, target: Target, propertyKey?: PropertyKey): T {
    const metadata = find<T>(key, target, propertyKey!);

    if (!metadata) {
      throw new Error(`Metadata not found: ${key}`);
    }

    return metadata;
  }

  export function set<T>(key: string, value: T): AnyDecorator {
    return Reflect.metadata(key, value);
  }

  export function add<T>(key: string, value: T): AnyDecorator {
    return (target, propertyKey) => {
      const array = find<T[]>(key, target, propertyKey!);

      if (!array) {
        set(key, [value])(target, propertyKey);

        return;
      }

      array.push(value);
    };
  }
}
