import 'reflect-metadata';
import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { ContainerModule } from 'inversify';
import { type IncomingMessage, type ServerResponse } from 'node:http';
import { type FunctionComponent } from 'preact';

import { Router } from './router.class';
import { RouterOutlet } from '../components/router-outlet.component';
import { createContainer } from '../functions/create-container.function';
import { renderForBrowser } from '../functions/render-for-browser.function';
import { renderForServer } from '../functions/render-for-server.function';
import { useInjection } from '../hooks/use-injection.hook';
import { type LazyRouteLoader, type Route } from '../types';

jest.mock(
  'preact',
  () => ({
    ...jest.requireActual<typeof import('preact')>('preact'),
    hydrate: jest.fn(),
  }),
);

const LazyPage: FunctionComponent = () => {
  const greeting = useInjection<string>('lazy_greeting');

  return <div id="lazy-page">{greeting}</div>;
};

function createLazyRoute(lazySpy?: jest.Mock): Route {
  return {
    path: '/lazy',
    lazy: async (container) => {
      lazySpy?.(container);

      await container.loadAsync(
        new ContainerModule(
          ({ bind }) => {
            bind('lazy_greeting').toConstantValue('hello-lazy');
          },
        ),
      );

      return LazyPage;
    },
    resolve: (container) => ({
      greeting: container.get<string>('lazy_greeting'),
    }),
  };
}

function createReq(url: string): IncomingMessage {
  return {
    url,
  } as IncomingMessage;
}

function createRes(): ServerResponse {
  return {
    statusCode: 200,
    setHeader: jest.fn(),
  } as unknown as ServerResponse;
}

describe(
  'lazy routes',
  () => {
    describe(
      'server',
      () => {
        it(
          'loads lazy component before payloads and renders it',
          async () => {
            const req = createReq('/lazy');
            const res = createRes();

            const container = createContainer(
              [createLazyRoute()],
              [],
              {
                req,
                res,
              },
            );

            const buffer = await renderForServer(container, {});
            const html = buffer.toString('utf-8');

            expect(res.statusCode).toBe(200);
            expect(html).toContain('<div id="lazy-page">hello-lazy</div>');

            expect(html).toContain(
              '<script type="application/json" id="__USSR_DATA__">[{"value":{"greeting":"hello-lazy"}}]</script>',
            );
          },
        );

        it(
          'registers providers via AsyncContainerModule in the lazy loader',
          async () => {
            const req = createReq('/lazy');
            const res = createRes();

            const container = createContainer(
              [createLazyRoute()],
              [],
              {
                req,
                res,
              },
            );

            const buffer = await renderForServer(container, {});

            expect(container.isBound('lazy_greeting')).toBe(true);
            expect(buffer.toString('utf-8')).toContain('hello-lazy');
          },
        );

        it(
          'resolves lazy only once for the route',
          async () => {
            const lazySpy = jest.fn();
            const req = createReq('/lazy');
            const res = createRes();

            const container = createContainer(
              [createLazyRoute(lazySpy)],
              [],
              {
                req,
                res,
              },
            );

            await renderForServer(container, {});

            expect(lazySpy).toHaveBeenCalledTimes(1);
          },
        );

        it(
          'does not load lazy for redirect routes',
          async () => {
            const lazySpy = jest.fn();
            const req = createReq('/old');
            const res = createRes();

            const container = createContainer(
              [
                {
                  path: '/old',
                  redirectTo: '/new',
                  lazy: lazySpy as unknown as LazyRouteLoader,
                },
              ],
              [],
              {
                req,
                res,
              },
            );

            const buffer = await renderForServer(container, {});

            expect(res.statusCode).toBe(302);
            expect(buffer.length).toBe(0);
            expect(lazySpy).not.toHaveBeenCalled();
          },
        );

        it(
          'renders error page when lazy loader throws',
          async () => {
            const req = createReq('/lazy');
            const res = createRes();

            const container = createContainer(
              [
                {
                  path: '/lazy',
                  lazy: () => Promise.reject(new Error('lazy boom')),
                },
              ],
              [],
              {
                req,
                res,
              },
            );

            const buffer = await renderForServer(container, {});
            const html = buffer.toString('utf-8');

            expect(res.statusCode).toBe(500);
            expect(html).toContain('lazy boom');
            expect(html).toContain('<script defer src="/app.js?v=0"></script>');

            expect(html).toContain(
              '<script type="application/json" id="__USSR_DATA__">[{"error":{"message":"lazy boom","statusCode":500,"details":{},"stack":"Error: lazy boom',
            );
          },
        );
      },
    );

    describe(
      'nested outlets',
      () => {
        const LayoutPage: FunctionComponent = () => (
          <div id="layout">
            <RouterOutlet />
          </div>
        );

        const ChildPage: FunctionComponent = () => <div id="child-page">child</div>;

        it(
          'renders nested route through nested RouterOutlet without parent prop',
          async () => {
            const req = createReq('/child');
            const res = createRes();

            const container = createContainer(
              [{
                path: '/',
                component: LayoutPage,
                children: [{
                  path: 'child',
                  component: ChildPage,
                }],
              }],
              [],
              {
                req,
                res,
              },
            );

            const buffer = await renderForServer(container, {});
            const html = buffer.toString('utf-8');

            expect(res.statusCode).toBe(200);
            expect(html).toContain('<div id="layout">');
            expect(html).toContain('<div id="child-page">child</div>');
          },
        );

        it(
          'supports lazy parent route in nested outlets',
          async () => {
            const req = createReq('/child');
            const res = createRes();

            const container = createContainer(
              [
                {
                  path: '/',
                  lazy: () => Promise.resolve(LayoutPage),
                  children: [{
                    path: 'child',
                    component: ChildPage,
                  }],
                },
              ],
              [],
              {
                req,
                res,
              },
            );

            const buffer = await renderForServer(container, {});
            const html = buffer.toString('utf-8');

            expect(res.statusCode).toBe(200);
            expect(html).toContain('<div id="layout">');
            expect(html).toContain('<div id="child-page">child</div>');
          },
        );
      },
    );

    describe(
      'browser',
      () => {
        afterEach(
          () => {
            delete (global as {
              window?: unknown;
            }).window;

            delete (global as {
              location?: unknown;
            }).location;

            delete (global as {
              history?: unknown;
            }).history;

            delete (global as {
              addEventListener?: unknown;
            }).addEventListener;

            delete (global as {
              dispatchEvent?: unknown;
            }).dispatchEvent;

            delete (global as {
              CustomEvent?: unknown;
            }).CustomEvent;

            delete (global as {
              document?: unknown;
            }).document;
          },
        );

        function setupBrowserStubs(): void {
          (global as {
            window?: unknown;
          }).window = {};

          (global as {
            location?: unknown;
          }).location = {
            pathname: '/home',
            search: '',
            hash: '',
          };

          (global as {
            history?: unknown;
          }).history = {
            length: 5,
            pushState: (_state: unknown, _title: unknown, url: string) => {
              (global as {
                location?: unknown;
              }).location = {
                pathname: url,
                search: '',
                hash: '',
              };
            },
          };

          (global as {
            addEventListener?: unknown;
          }).addEventListener = jest.fn();

          (global as {
            dispatchEvent?: unknown;
          }).dispatchEvent = jest.fn();

          (global as {
            CustomEvent?: unknown;
          }).CustomEvent = class {
            readonly detail: unknown;

            constructor(
              _type: string,
              init?: {
                detail?: unknown;
              },
            ) {
              this.detail = init?.detail;
            }
          };
        }

        it(
          'resolves lazy routes during navigation',
          async () => {
            setupBrowserStubs();

            const lazySpy = jest.fn();
            const lazyRoute = createLazyRoute(lazySpy);

            const container = createContainer(
              [
                {
                  path: '/home',
                  component: () => null,
                },
                lazyRoute,
              ],
              [],
            );

            const router = container.get(Router);

            await router.navigate('/lazy');

            expect(lazySpy).toHaveBeenCalledTimes(1);
            expect(lazySpy).toHaveBeenCalledWith(container);
            expect(lazyRoute.component).toBe(LazyPage);

            expect(router.state.payloads[0].value).toEqual(
              {
                greeting: 'hello-lazy',
              },
            );

            expect(router.state.url).toBe('/lazy');
          },
        );

        it(
          'does not reload already resolved lazy route on second navigation',
          async () => {
            setupBrowserStubs();

            const lazySpy = jest.fn();
            const lazyRoute = createLazyRoute(lazySpy);

            const container = createContainer(
              [
                {
                  path: '/home',
                  component: () => null,
                },
                lazyRoute,
              ],
              [],
            );

            const router = container.get(Router);

            await router.navigate('/lazy');
            await router.navigate('/home');
            await router.navigate('/lazy');

            expect(lazySpy).toHaveBeenCalledTimes(1);
          },
        );

        it(
          'skips lazy route resolution when a payload contains an SSR error',
          async () => {
            setupBrowserStubs();

            (global as {
              document?: unknown;
            }).document = {
              getElementById: (id: string) =>
                id === '__USSR_DATA__'
                  ? {
                    textContent:
                      '[{"error":{"message":"lazy boom","statusCode":500,"details":{},"stack":"Error: lazy boom"}}]',
                  }
                  : null,
            };

            const lazySpy = jest.fn();

            const container = createContainer(
              [
                {
                  path: '/home',
                  component: () => null,
                },
                createLazyRoute(lazySpy),
              ],
              [],
            );

            await renderForBrowser(container, {});

            expect(lazySpy).not.toHaveBeenCalled();
          },
        );
      },
    );
  },
);
