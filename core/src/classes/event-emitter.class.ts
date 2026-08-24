export type EventEmitterListener<TArgs extends unknown[] = unknown[]> = (...args: TArgs) => void;

export class EventEmitter<Events extends { [K in keyof Events]: unknown[] }> {
  private readonly _listeners = new Map<keyof Events, Set<EventEmitterListener>>();

  on<K extends keyof Events>(event: K, listener: EventEmitterListener<Events[K]>): this {
    const listeners = this._listeners.get(event) ?? new Set<EventEmitterListener>();

    listeners.add(listener as EventEmitterListener);
    this._listeners.set(event, listeners);

    return this;
  }

  once<K extends keyof Events>(event: K, listener: EventEmitterListener<Events[K]>): this {
    const wrapper: EventEmitterListener<Events[K]> = (...args) => {
      this.off(event, wrapper);
      listener(...args);
    };

    return this.on(event, wrapper);
  }

  off<K extends keyof Events>(event: K, listener: EventEmitterListener<Events[K]>): this {
    this._listeners.get(event)?.delete(listener as EventEmitterListener);

    return this;
  }

  emit<K extends keyof Events>(event: K, ...args: Events[K]): boolean {
    const listeners = this._listeners.get(event);

    if (!listeners?.size) {
      return false;
    }

    for (const listener of [...listeners]) {
      listener(...args);
    }

    return true;
  }

  listeners<K extends keyof Events>(event: K): EventEmitterListener<Events[K]>[] {
    return [...this._listeners.get(event) ?? []].map(
      (listener) => listener as EventEmitterListener<Events[K]>,
    );
  }

  removeAllListeners<K extends keyof Events>(event?: K): this {
    if (event === undefined) {
      this._listeners.clear();
    } else {
      this._listeners.delete(event);
    }

    return this;
  }
}
