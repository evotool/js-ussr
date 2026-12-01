import { Container } from 'inversify';
import { type IncomingMessage, type ServerResponse } from 'node:http';

import { bindProviders } from './bind-providers.function';
import { Reflector } from './reflector.namespace';
import { Disposer } from '../classes/disposer.class';
import { HeadManager } from '../classes/head-manager.class';
import { Router } from '../classes/router.class';
import { INJECTABLE_MKEY, REQUEST, RESPONSE, ROUTES } from '../constants';
import { type ClassProvider, type Provider, type Route, type Type } from '../types';

export function createContainer(
  routes: Route[],
  providers: (Provider | Type)[] = [],
  serverOptions?: ServerOptions,
): Container {
  const container = new Container();
  const globalProviders: (Provider | Type)[] = [];

  globalProviders.push(
    Disposer,
    HeadManager,
    Router,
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
      useValue: serverOptions?.req,
    },
    {
      provide: RESPONSE,
      useValue: serverOptions?.res,
    },
  );

  const allProviders: Provider[] = providers.concat(globalProviders).map(
    (provider) =>
      typeof provider === 'function'
        ? Reflector.find<ClassProvider>(INJECTABLE_MKEY, provider) ||
        ({
          provide: provider,
          useClass: provider,
        } as ClassProvider)
        : provider,
  );

  bindProviders(container, allProviders);

  return container;
}

export interface ServerOptions {
  req: IncomingMessage;
  res: ServerResponse;
}
