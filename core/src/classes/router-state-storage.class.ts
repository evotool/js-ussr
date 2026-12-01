import { type RouterState } from './router-state.class';

export class RouterStateStorage {
  private readonly _states: {
    [key: string]: RouterState;
  } = {};

  private _stateCount = 0;
  private readonly _maxStateCount = global.window ? history.length : 1;

  get(key: string): RouterState | undefined {
    return this._states[key];
  }

  add(key: string, state: RouterState): void {
    this._states[key] = state;
    this._stateCount++;

    if (this._stateCount > this._maxStateCount) {
      for (const key in this._states) {
        if (Object.hasOwn(this._states, key)) {
          delete this._states[key];

          break;
        }
      }
    }
  }
}
