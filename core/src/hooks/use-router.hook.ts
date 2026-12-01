import { useInjection } from './use-injection.hook';
import { Router } from '../classes/router.class';

export function useRouter(): Router {
  const router$ = useInjection(Router);

  // reading state subscribes the calling observer to router changes
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  router$.state;

  return router$;
}
