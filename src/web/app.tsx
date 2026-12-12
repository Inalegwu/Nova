import {
  createHashHistory,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import t, {
  CACHE_BUSTER,
  persister,
  queryClient,
  trpcClient,
} from '@/shared/config';
import './app.css';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import ErrorComponent from './components/error';
import { routeTree } from './routeTree.gen';

const router = createRouter({
  routeTree,
  notFoundMode: 'fuzzy',
  history: createHashHistory(),
  defaultErrorComponent: (props) => <ErrorComponent {...props} />,
  scrollRestoration: true,
  defaultViewTransition: {
    types: ({ toLocation }) => {
      const location = toLocation.href.split('/');
      const isHandlerRoute =
        location[1] === 'session' || location[1] === 'viewer';

      return [isHandlerRoute ? 'slide-back' : 'slide-forward'];
    },
  },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');

if (!rootElement?.innerHTML) {
  const root = ReactDOM.createRoot(rootElement!);

  root.render(
    <StrictMode>
      <t.Provider client={trpcClient} queryClient={queryClient}>
        <PersistQueryClientProvider
          persistOptions={{ persister, buster: CACHE_BUSTER }}
          onSuccess={() => queryClient.invalidateQueries()}
          client={queryClient}
        >
          <RouterProvider defaultViewTransition router={router} />
        </PersistQueryClientProvider>
      </t.Provider>
    </StrictMode>,
  );
}
