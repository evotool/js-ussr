import 'reflect-metadata';
import { describe, expect, it, jest } from '@jest/globals';
import { Container } from 'inversify';
import { type IncomingMessage, type ServerResponse } from 'node:http';
import { type ComponentType, type FunctionComponent } from 'preact';

import { Disposer } from '../classes/disposer.class';
import { HeadManager } from '../classes/head-manager.class';
import { RedirectException } from '../classes/redirect-exception.class';
import { Router } from '../classes/router.class';
import { Head } from '../components/head.component';
import { REQUEST, RESPONSE, ROUTES } from '../constants';
import { type DisposeFn, type Provider, type Route } from '../types';
import { bindProviders } from './bind-providers.function';
import { createContainer } from './create-container.function';
import { renderForServer } from './render-for-server.function';

const HomePage: FunctionComponent = () => (
  <div>
    <Head>
      <title>Home page</title>
    </Head>
    <h1>Hello USSR</h1>
  </div>
);

const PayloadPage: FunctionComponent = () => <div>payload</div>;

const BoomComponent: FunctionComponent = () => {
  throw new Error('render boom');
};

const CustomErrorPage: ComponentType<
  {
    error: Error;
  }
> = ({ error }) => <div id="custom-error-page">{error.message}</div>;

type SetHeaderFn = (name: string, value: number | string | readonly string[]) => void;

interface Harness {
  container: Container;
  req: IncomingMessage;
  res: ServerResponse;
  setHeader: jest.Mock<SetHeaderFn>;
}

function createReq(url: string): IncomingMessage {
  return {
    url,
  } as IncomingMessage;
}

function createRes(): {
  res: ServerResponse;
  setHeader: jest.Mock<SetHeaderFn>;
} {
  const setHeader = jest.fn<SetHeaderFn>();

  const res = {
    statusCode: 200,
    setHeader,
  } as unknown as ServerResponse;

  return {
    res,
    setHeader,
  };
}

function createHarness(routes: Route[], url: string = '/'): Harness {
  const req = createReq(url);
  const { res, setHeader } = createRes();

  const container = createContainer(
    routes,
    [],
    {
      req,
      res,
    },
  );

  return {
    container,
    req,
    res,
    setHeader,
  };
}

interface ManualHarnessOptions {
  url?: string;
  withResponse?: boolean;
  disposeFns?: DisposeFn[];
}

function createManualHarness(routes: Route[], options: ManualHarnessOptions = {}): Harness {
  const { url = '/', withResponse = true, disposeFns = [] } = options;
  const req = createReq(url);
  const { res, setHeader } = createRes();
  const container = new Container();

  const providers: Provider[] = [
    {
      provide: Container,
      useValue: container,
    },
    {
      provide: ROUTES,
      useValue: routes,
    },
    {
      provide: REQUEST,
      useValue: req,
    },
    {
      provide: RESPONSE,
      useValue: withResponse ? res : undefined,
    },
    {
      provide: HeadManager,
      useClass: HeadManager,
    },
    {
      provide: Router,
      useClass: Router,
    },
    {
      provide: Disposer,
      useClass: Disposer,
    },
  ];

  bindProviders(container, providers);

  const disposer = container.get(Disposer);

  for (const disposeFn of disposeFns) {
    disposer.add(disposeFn);
  }

  return {
    container,
    req,
    res,
    setHeader,
  };
}

describe(
  'renderForServer',
  () => {
    describe(
      'render',
      () => {
        it(
          'renders html with head, root content and scripts',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                },
              ],
            );

            const buffer = await renderForServer(harness.container, {});
            const html = buffer.toString('utf-8');

            expect(html.startsWith('<!DOCTYPE html><html lang="en">')).toBe(true);
            expect(html).toContain('<link rel="stylesheet" href="/app.css?v=0">');
            expect(html).toContain('<title>Home page</title>');
            expect(html).toContain('<div id="root">');
            expect(html).toContain('<h1>Hello USSR</h1>');
            expect(html).toContain('<script defer src="/vendor.js?v=0"></script>');
            expect(html).toContain('<script defer src="/app.js?v=0"></script>');
            expect(html).toContain('<script type="application/json" id="__USSR_DATA__">[{"value":{}}]</script>');
          },
        );

        it(
          'applies lang and version options',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                },
              ],
            );

            const buffer = await renderForServer(
              harness.container,
              {
                lang: 'ru',
                version: '42',
              },
            );

            const html = buffer.toString('utf-8');

            expect(html.startsWith('<!DOCTYPE html><html lang="ru">')).toBe(true);
            expect(html).toContain('/app.css?v=42');
            expect(html).toContain('/vendor.js?v=42');
            expect(html).toContain('/app.js?v=42');
          },
        );

        it(
          'escapes html in route payloads',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: PayloadPage,
                  resolve: () => ({
                    html: '<script>alert(1)</script>',
                  }),
                },
              ],
            );

            const buffer = await renderForServer(harness.container, {});
            const html = buffer.toString('utf-8');

            expect(html).toContain('<script type="application/json" id="__USSR_DATA__">[');
            expect(html).toContain('\\u003cscript>alert(1)\\u003c/script>');
            expect(html).not.toContain('<script>alert(1)</script>');
          },
        );

        it(
          'renders not found page for unknown url',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                },
              ],
              '/missing',
            );

            const buffer = await renderForServer(harness.container, {});
            const html = buffer.toString('utf-8');

            expect(html).toContain('404 Not Found');
            expect(html).toContain('Route not found');
            expect(html).toContain('<script type="application/json" id="__USSR_DATA__">[]</script>');
            expect(html).toContain('<script defer src="/app.js?v=0"></script>');
            expect(harness.res.statusCode).toBe(404);
          },
        );
      },
    );

    describe(
      'errors',
      () => {
        it(
          'renders default error page on resolve failure',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                  resolve: () => {
                    throw new Error('boom');
                  },
                },
              ],
            );

            const buffer = await renderForServer(harness.container, {});
            const html = buffer.toString('utf-8');

            expect(html).toContain('500 Internal Server Error');
            expect(html).toContain('boom');
            expect(html).toContain('<script defer src="/app.js?v=0"></script>');
            expect(harness.res.statusCode).toBe(500);
          },
        );

        it(
          'renders custom error page from options',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                  resolve: () => {
                    throw new Error('boom');
                  },
                },
              ],
            );

            const buffer = await renderForServer(
              harness.container,
              {
                errorPage: CustomErrorPage,
              },
            );

            const html = buffer.toString('utf-8');

            expect(html).toContain('id="custom-error-page"');
            expect(html).toContain('boom');
            expect(html).not.toContain('Internal Server Error');
            expect(harness.res.statusCode).toBe(200);
          },
        );

        it(
          'renders error page when component throws during render',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: BoomComponent,
                },
              ],
            );

            const buffer = await renderForServer(harness.container, {});
            const html = buffer.toString('utf-8');

            expect(html).toContain('500 Internal Server Error');
            expect(html).toContain('render boom');
            expect(html).toContain('<script defer src="/vendor.js?v=0"></script>');
            expect(html).toContain('<script defer src="/app.js?v=0"></script>');

            expect(html).toContain(
              '<script type="application/json" id="__USSR_DATA__">[{"error":{"message":"render boom","statusCode":500,"details":{},"stack":"Error: render boom',
            );

            expect(harness.res.statusCode).toBe(500);
          },
        );
      },
    );

    describe(
      'redirects',
      () => {
        it(
          'returns empty buffer with redirect headers',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/old',
                  redirectTo: '/new',
                },
              ],
              '/old',
            );

            const buffer = await renderForServer(harness.container, {});

            expect(buffer.length).toBe(0);
            expect(harness.res.statusCode).toBe(302);
            expect(harness.setHeader).toHaveBeenCalledWith('Location', '/new');
          },
        );

        it(
          'resolves relative redirectTo against request url',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/old',
                  redirectTo: 'new',
                },
              ],
              '/old',
            );

            const buffer = await renderForServer(harness.container, {});

            expect(buffer.length).toBe(0);
            expect(harness.setHeader).toHaveBeenCalledWith('Location', '/old/new');
          },
        );

        it(
          'handles RedirectException thrown from resolve',
          async () => {
            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                  resolve: () => {
                    throw new RedirectException('/login', 301);
                  },
                },
              ],
            );

            const buffer = await renderForServer(harness.container, {});

            expect(buffer.length).toBe(0);
            expect(harness.res.statusCode).toBe(301);
            expect(harness.setHeader).toHaveBeenCalledWith('Location', '/login');
          },
        );

        it(
          'throws RedirectException when response is not provided',
          async () => {
            const harness = createManualHarness(
              [
                {
                  path: '/old',
                  redirectTo: '/new',
                },
              ],
              {
                url: '/old',
                withResponse: false,
              },
            );

            let error: unknown = null;

            try {
              await renderForServer(harness.container, {});
            } catch (reason: unknown) {
              error = reason;
            }

            expect(error).toBeInstanceOf(RedirectException);

            expect(error).toMatchObject(
              {
                url: '/new',
                statusCode: 302,
              },
            );
          },
        );
      },
    );

    describe(
      'disposers',
      () => {
        it(
          'invokes disposers after render',
          async () => {
            const spySync = jest.fn(() => undefined);
            const spyAsync = jest.fn(() => Promise.resolve(undefined));

            const harness = createManualHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                },
              ],
              {
                disposeFns: [spySync, spyAsync],
              },
            );

            await renderForServer(harness.container, {});

            expect(spySync).toHaveBeenCalledTimes(1);
            expect(spyAsync).toHaveBeenCalledTimes(1);
          },
        );

        it(
          'invokes disposers on redirect',
          async () => {
            const spy = jest.fn(() => undefined);

            const harness = createManualHarness(
              [
                {
                  path: '/old',
                  redirectTo: '/new',
                },
              ],
              {
                url: '/old',
                disposeFns: [spy],
              },
            );

            await renderForServer(harness.container, {});

            expect(spy).toHaveBeenCalledTimes(1);
          },
        );

        it(
          'invokes disposers added through the container and forgets them',
          async () => {
            const spy = jest.fn(() => undefined);

            const harness = createHarness(
              [
                {
                  path: '/',
                  component: HomePage,
                },
              ],
            );

            harness.container.get(Disposer).add(spy);

            await renderForServer(harness.container, {});
            await renderForServer(harness.container, {});

            expect(spy).toHaveBeenCalledTimes(1);
          },
        );
      },
    );
  },
);
