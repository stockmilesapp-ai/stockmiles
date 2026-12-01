import { createBrowserRouter } from 'react-router';
import { RootLayout } from '@/app/RootLayout.tsx';
import { AppPage } from '@/features/app/pages/AppPage.tsx';
import { RequireAuth } from '@/features/auth/components/RequireAuth.tsx';
import { LoginPage } from '@/features/auth/pages/LoginPage.tsx';
import { HomePage } from '@/features/home/pages/HomePage.tsx';
import { NotFoundPage } from '@/features/home/pages/NotFoundPage.tsx';

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/login', element: <LoginPage /> },
      {
        path: '/app',
        element: <RequireAuth />,
        children: [{ index: true, element: <AppPage /> }],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
