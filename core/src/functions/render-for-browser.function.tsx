import { type Container } from 'inversify';
import { type ComponentType, hydrate } from 'preact';

import { Router } from '../classes/router.class';
import { RouterOutlet } from '../components/router-outlet.component';
import { ContainerContext } from '../contexts/container.context';

export async function renderForBrowser(
  container: Container,
  options: BrowserRenderOptions = {},
): Promise<void> {
  const router = container.get(Router);

  const hasError = router.state.payloads.some((payload) => payload.error);

  if (!hasError) {
    await router.resolveLazyRoutes();
  }

  const { errorPage } = options;

  hydrate(
    <ContainerContext.Provider value={container}>
      <RouterOutlet errorPage={errorPage} />
    </ContainerContext.Provider>,
    document.getElementById('root')!,
  );
}

export interface BrowserRenderOptions {
  errorPage?: ComponentType<
    {
      error: Error;
    }
  >;
}
