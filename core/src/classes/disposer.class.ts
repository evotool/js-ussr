import { Injectable } from '../decorators/injectable.decorator';
import { DisposeFn } from '../types';

@Injectable()
export class Disposer {
  private readonly _disposeFns: DisposeFn[] = [];

  add(dispose: DisposeFn): void {
    this._disposeFns.push(dispose);
  }

  protected async _dispose(): Promise<void> {
    const disposeFns = this._disposeFns.splice(0, this._disposeFns.length);

    await Promise.all(disposeFns.map((dispose) => dispose()?.catch(console.error)));
  }
}
