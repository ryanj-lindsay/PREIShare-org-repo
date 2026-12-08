import { createFileRoute, redirect } from '@tanstack/react-router'

// The sponsor sign-in page moved to /login (src/routes/login.tsx). This keeps old /auth/login links
// and bookmarks working, including the dashboard return path.
export const Route = createFileRoute('/auth/login')({
  beforeLoad: ({ search }) => {
    const target = (search as Record<string, unknown>).redirect
    throw redirect({
      to: '/login',
      search: { redirect: typeof target === 'string' && target.startsWith('/dashboard') ? target : undefined },
    })
  },
})
