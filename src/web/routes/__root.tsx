import {
  createRootRoute,
  Outlet,
  useRouterState,
} from '@tanstack/react-router';
import { Toaster } from 'sonner';
import { Layout } from '../components';
import ErrorComponent from '../components/error';
import { useSyncRoots } from '../hooks';

function RootComponent() {
  useSyncRoots();
  const routerState = useRouterState();

  const isFirstLaunch = routerState.location.href === '/first-launch';
  const isReader = routerState.location.href.includes('/read');

  if (isFirstLaunch) {
    return <Outlet />;
  }

  if (isReader) {
    return <Outlet />;
  }

  return (
    <Layout>
      <Outlet />
      <Toaster richColors position='bottom-center' />
    </Layout>
  );
}

export const Route = createRootRoute({
  component: RootComponent,
  errorComponent: (props) => <ErrorComponent {...props} />,
});
