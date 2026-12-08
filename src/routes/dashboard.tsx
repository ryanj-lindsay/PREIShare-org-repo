import { Outlet, createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import AppShell from '../components/dashboard/AppShell'
import { getSessionUser, signOut } from '../lib/auth/session'

// Parent layout route (and session guard) for every page under /dashboard. Before any dashboard
// page loads, it asks the server who is signed in: getSessionUser is a server function that uses
// the server-only client (src/lib/supabase.server.ts) to verify the session with Supabase. No
// sponsor → redirect to /login. Every child page (home, portfolio, deals, profile, listings,
// properties) inherits this gate. The header's Sign out button clears the session via signOut.
export const Route = createFileRoute('/dashboard')({
  beforeLoad: async ({ location }) => {
    const user = await getSessionUser()
    if (!user) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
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
    await router.navigate({ to: '/login' })
  }

  return (
    <AppShell investorLabel={user.email ?? 'Sponsor'} onSignOut={handleSignOut}>
      <Outlet />
    </AppShell>
  )
}
