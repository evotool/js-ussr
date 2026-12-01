import { observer } from 'mobx-react';
import { type ComponentType, type FunctionComponent } from 'preact';
import { useContext, useEffect } from 'preact/hooks';

import { ErrorPage } from './error-page.component';
import { HttpException } from '../classes/http-exception.class';
import { RouterOutletContext } from '../contexts/router-outlet.context';
import { UrlUtils } from '../functions/url-utils.namespace';
import { useRouter } from '../hooks/use-router.hook';

export const RouterOutlet: FunctionComponent<RouterOutletProps> = observer(
  (props) => {
    const { errorPage } = props;

    const router$ = useRouter();
    const { url, matchedRoutes, payloads, notFound } = router$.state;

    const parentRouteIndex = useContext(RouterOutletContext);

    useEffect(
      () => {
        if (router$.state.fragment) {
          const fragmentElement = document.getElementById(router$.state.fragment);

          if (fragmentElement) {
            requestAnimationFrame(
              () => {
                scrollTo(0, fragmentElement.offsetTop);
              },
            );

            return;
          }
        }

        scrollTo(0, 0);
      },
      [router$.state],
    );

    if (parentRouteIndex < 0) {
      const FallbackComponent = errorPage || ErrorPage;

      if (notFound) {
        return <FallbackComponent error={new HttpException('Route not found', 404)} />;
      }

      const routePayloadWithError = payloads.find((payload) => payload.error);

      if (routePayloadWithError) {
        return <FallbackComponent error={routePayloadWithError.error!} />;
      }

      const hasRedirectError = matchedRoutes.some(
        (route) => route.redirectTo && route.redirectTo === url,
      );

      if (hasRedirectError) {
        return <FallbackComponent error={new HttpException('Bad route (CURRENT_PAGE_REDIRECT)')} />;
      }

      const hasNoComponentError =
        matchedRoutes.every((route) => !route.redirectTo) &&
      matchedRoutes.some((route) => !route.component && !route.lazy);

      if (hasNoComponentError) {
        return <FallbackComponent error={new HttpException('Bad route (NO_COMPONENT)')} />;
      }
    }

    const routeIndex = parentRouteIndex + 1;
    const route = matchedRoutes[routeIndex];

    if (!route) {
      return null;
    }

    const routePayload = payloads[routeIndex];

    if (route.redirectTo) {
      if (!router$.isBrowser) {
        return null;
      }

      void router$.navigate(UrlUtils.redirectTarget(url, route.redirectTo)).catch(console.error);

      return null;
    }

    const RouteComponent = route.component!;

    return (
      <RouterOutletContext.Provider value={routeIndex}>
        <RouteComponent {...routePayload.value} />
      </RouterOutletContext.Provider>
    );
  },
);

export interface RouterOutletProps {
  errorPage?: ComponentType<
    {
      error: Error;
    }
  >;
}
