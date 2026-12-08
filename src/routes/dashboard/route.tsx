import { Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import AppShell from '../../components/dashboard/AppShell'
import { getSessionUser, signOut } from '../../lib/auth/session'

// Parent layout route for every page under /dashboard. Before any dashboard page loads, it asks
// the server who is signed in (getSessionUser runs on the server and verifies the session with
// Supabase). No sponsor → redirect to /auth/login. Because this is the layout route, every child
// page (home, portfolio, deals, profile, listings) inherits the same gate.
export const Route = createFileRoute('/dashboard')({
  beforeLoad: async ({ location }) => {
    const user = await getSessionUser()
    if (!user) {
      throw redirect({ to: '/auth/login', search: { redirect: location.href } })
    }
    return { user }
  },
  component: DashboardLayout,
})

function DashboardLayout() {
  const { user } = Route.useRouteContext()
  const router = useRouter()

  async function handleSignOut() {
    await signOut()
    await router.invalidate()
    await router.navigate({ to: '/auth/login' })
  }

  return (
    <AppShell investorLabel={user.email ?? 'Sponsor'} onSignOut={handleSignOut}>
      <Outlet />
    </AppShell>
  )
}
