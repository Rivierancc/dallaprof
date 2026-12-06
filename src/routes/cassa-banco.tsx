import { createFileRoute, redirect } from '@tanstack/react-router';

// Compatibility only: the former till screen has been removed.
export const Route = createFileRoute('/cassa-banco')({
  beforeLoad: ({ location }) => {
    throw redirect({ to: '/cassa', search: true, hash: location.hash, replace: true, statusCode: 301 });
  },
});
