import { type Container } from 'inversify';
import { enableStaticRendering } from 'mobx-react';
import { type ServerResponse } from 'node:http';
import { type ComponentType } from 'preact';
import { renderToString } from 'preact-render-to-string';

import { UrlUtils } from './url-utils.namespace';
import { Disposer } from '../classes/disposer.class';
import { HeadManager } from '../classes/head-manager.class';
import { RedirectException } from '../classes/redirect-exception.class';
import { RoutePayload } from '../classes/route-payload.class';
import { Router } from '../classes/router.class';
import { ErrorPage } from '../components/error-page.component';
import { RouterOutlet } from '../components/router-outlet.component';
import { RESPONSE } from '../constants';
import { ContainerContext } from '../contexts/container.context';

enableStaticRendering(true);

const renderHtml = (
  head: string,
  root: string,
  routePayloads: RoutePayload<
    {
      [key: string]: any;
    }
  >[],
  lang: string = 'en',
  version: string = '0',
): string =>
  [
    '<!DOCTYPE html><html lang="',
    lang,
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/app.css?v=',
    version,
    '">',
    head,
    '</head><body><div id="root">',
    root,
    '</div><script defer src="/vendor.js?v=',
    version,
    '"></script><script defer src="/app.js?v=',
    version,
    '"></script>',
    '<script type="application/json" id="__USSR_DATA__">',
    JSON.stringify(routePayloads).replace(/</g, '\\u003c'),
    '</script>',
    '</body></html>',
  ].join('');

export async function renderForServer(
  container: Container,
  options: ServerRenderOptions,
): Promise<Buffer> {
  const router = container.get(Router);

  const { errorPage: ErrorPageComponent = ErrorPage, lang, version } = options;
  let body = '';
  let redirectEx: RedirectException | undefined;

  const disposer = container.get(Disposer);

  try {
    const redirectRoute = router.state.matchedRoutes.find((route) => route.redirectTo);

    if (redirectRoute) {
      redirectEx = new RedirectException(
        UrlUtils.redirectTarget(router.state.url, redirectRoute.redirectTo!),
      );
    } else {
      await router.resolvePayloadsForServer();

      body = renderToString(
        <ContainerContext.Provider value={container}>
          <RouterOutlet errorPage={ErrorPageComponent} />
        </ContainerContext.Provider>,
      );
    }
  } catch (error: any) {
    if (error instanceof RedirectException) {
      redirectEx = error;
    } else {
      router.state.payloads.length = 0;
      router.state.payloads.push(RoutePayload.fail(error));

      body = renderToString(
        <ContainerContext.Provider value={container}>
          <RouterOutlet errorPage={ErrorPageComponent} />
        </ContainerContext.Provider>,
      );
    }
  }

  // @ts-ignore
  await disposer._dispose();

  if (redirectEx) {
    const res = container.get<ServerResponse | undefined>(RESPONSE);

    if (!res) {
      throw redirectEx;
    }

    res.statusCode = redirectEx.statusCode;
    res.setHeader('Location', redirectEx.url);

    return Buffer.alloc(0);
  }

  const headManager = container.get(HeadManager);

  const head = headManager.html();
  const routePayloads = router.state.payloads;

  const html = renderHtml(head, body, routePayloads, lang, version);

  return Buffer.from(html, 'utf-8');
}

export interface ServerRenderOptions {
  errorPage?: ComponentType<
    {
      error: Error;
    }
  >;

  /**
   * @default 'en'
   */
  lang?: string;

  /**
   * @default '0'
   */
  version?: string;
}
