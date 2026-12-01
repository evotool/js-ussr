import { Container } from 'inversify';
import { action, makeObservable, observable } from 'mobx';

import { EventEmitter } from './event-emitter.class';
import { RedirectException } from './redirect-exception.class';
import { RoutePayload } from './route-payload.class';
import { RouterStateStorage } from './router-state-storage.class';
import { RouterState } from './router-state.class';
import { InjectableScope, REQUEST, ROUTES, RouterEventTypes } from '../constants';
import { Inject } from '../decorators/inject.decorator';
import { Injectable } from '../decorators/injectable.decorator';
import { Optional } from '../decorators/optional.decorator';
import { UrlUtils } from '../functions/url-utils.namespace';
import { type QueryParams, type Route, type RouterEventPayload } from '../types';

type IncomingMessage = import('http').IncomingMessage;

interface RouterEvents {
  event: [CustomEvent<RouterEventPayload>];
}

@Injectable({ scope: InjectableScope.DEFAULT })
export class Router {
  readonly isBrowser: boolean;

  readonly state!: RouterState;

  private readonly _stateStorage = new RouterStateStorage();

  readonly events = new EventEmitter<RouterEvents>();

  constructor(
    private readonly _container: Container,
    @Inject(ROUTES) private readonly _routes: Route[],
    @Inject(REQUEST) @Optional() private readonly _req?: IncomingMessage,
  ) {
    this.isBrowser = !!global.window;

    const uri = this.isBrowser ? this._getLocationUri(location) : this._req!.url!;

    makeObservable<Router, '_setState'>(
      this,
      {
        state: observable,
        _setState: action,
      },
    );

    this._setState(RouterState.fromUri(uri, this._routes));

    if (!this.isBrowser) {
      return;
    }

    const routePayloadsJson = global.document?.getElementById('__USSR_DATA__')?.textContent;
    const routePayloads = routePayloadsJson ? JSON.parse(routePayloadsJson) : [];

    this._setPayloadsForBrowser(routePayloads);

    addEventListener(
      'popstate',
      () => {
        const uri = this._getLocationUri(location);
        const state = this._stateStorage.get(uri);

        if (!state) {
          window.location.assign(uri);

          return;
        }

        this._setState(state);
        this._dispatchEvent(RouterEventTypes.NAVIGATION_END, state);
      },
    );

    addEventListener(
      'routechange',
      (event) =>
        this.events.emit('event', event as CustomEvent<RouterEventPayload>),
    );
  }

  async navigate(url: string, queryParams: QueryParams = {}): Promise<void> {
    if (Object.keys(queryParams).length) {
      url += `?${UrlUtils.buildQuery(queryParams)}`;
    }

    if (!this.isBrowser) {
      throw new RedirectException(url);
    }

    const state = RouterState.fromUri(url, this._routes);

    this._dispatchEvent(RouterEventTypes.NAVIGATION_START, state);
    this._dispatchEvent(RouterEventTypes.RESOLVE_START, state);

    await this.resolveLazyRoutes(state);
    await state.resolvePayloads(this._container);
    this._dispatchEvent(RouterEventTypes.RESOLVE_END, state);

    this._stateStorage.add(url, state);

    history.pushState(null, '', url);
    this._setState(state);
    this._dispatchEvent(RouterEventTypes.NAVIGATION_END, state);
  }

  async resolvePayloadsForServer(): Promise<void> {
    await this.resolveLazyRoutes();
    await this.state.resolvePayloads(this._container);
  }

  async resolveLazyRoutes(state: RouterState = this.state): Promise<void> {
    const lazyRoutes = state.matchedRoutes.filter((route) => route.lazy && !route.component);

    if (!lazyRoutes.length) {
      return;
    }

    await Promise.all(
      lazyRoutes.map(
        async (route) => {
          route.component = await route.lazy!(this._container);
        },
      ),
    );
  }

  private _setPayloadsForBrowser(payloads: RoutePayload[]): void {
    this.state.payloads.length = 0;
    this.state.payloads.push(...payloads.map((payload) => new RoutePayload(payload)));
  }

  private _setState(state: RouterState): void {
    // @ts-ignore
    this.state = state;
  }

  private _dispatchEvent(type: RouterEventTypes, state: RouterState): void {
    dispatchEvent(
      new CustomEvent<RouterEventPayload>(
        'routechange',
        {
          detail: {
            type,
            state,
          },
        },
      ),
    );
  }

  private _getLocationUri(location: Location): string {
    const { pathname, search, hash } = location;

    return pathname + search + hash;
  }
}
