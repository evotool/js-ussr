import { type Container } from 'inversify';

import { RoutePayload } from './route-payload.class';
import { UrlUtils } from '../functions/url-utils.namespace';
import { type Params, type QueryParams, type Route } from '../types';

export class RouterState {
  readonly payloads: RoutePayload[] = [];

  constructor(
    readonly url: string,
    readonly path: string,
    readonly params: Params,
    readonly queryParams: QueryParams,
    readonly fragment: string,
    readonly matchedRoutes: Route[],
    readonly notFound: boolean = false,
  ) {}

  async resolvePayloads(container: Container): Promise<RoutePayload[]> {
    const payloads = await Promise.all(
      this.matchedRoutes.map(
        (route) =>
          Promise.resolve(route.resolve?.call(this, container) || {}).then(
            (value) => RoutePayload.success(value),
            (err) => RoutePayload.fail(err),
          ),
      ),
    );

    this.payloads.length = 0;
    this.payloads.push(...payloads);

    return this.payloads;
  }

  static fromUri(url: string, routes: Route[]): RouterState {
    const matchedRoutes: Route[] = [];

    const [urlPathWithQuery, fragment = ''] = url.split('#', 2);
    const [urlPath, urlQuery = ''] = urlPathWithQuery.split('?', 2);

    let route: Route | undefined,
      path = '',
      params: Params | undefined;

    let notFound = false;

    do {
      let fullRoutePath = '/';

      route = routes.find(
        (route) => {
          fullRoutePath = UrlUtils.joinPath(path, route.path);

          const fullMatch = !route.children;
          const match = UrlUtils.paramify(fullRoutePath, fullMatch);

          params = match(urlPath);

          return params;
        },
      );

      if (!route) {
        notFound = true;

        break;
      }

      matchedRoutes.push(route);
      path = fullRoutePath;

      if (!route.children) {
        break;
      }

      routes = route.children;
      // eslint-disable-next-line no-constant-condition
    } while (true);

    const queryParams = UrlUtils.parseQuery(urlQuery);

    const state = new RouterState(
      url,
      path,
      params || {},
      queryParams,
      fragment,
      matchedRoutes,
      notFound,
    );

    return state;
  }
}
