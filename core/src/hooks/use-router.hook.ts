import { reaction } from 'mobx';
import { useEffect, useState } from 'preact/hooks';

import { useInjection } from './use-injection.hook';
import { Router } from '../classes/router.class';

export function useRouter(): Router {
  const router = useInjection(Router);
  const [, setTick] = useState(0);

  useEffect(
    () =>
      reaction(
        // @ts-ignore
        () => router._stateVersion,
        () => setTick((tick) => tick + 1),
      ),
    [router],
  );

  return router;
}
