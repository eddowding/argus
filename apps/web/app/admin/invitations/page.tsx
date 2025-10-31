import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'
import InvitationsTable from '@/components/admin/InvitationsTable'

// Force dynamic rendering
export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function AdminInvitationsPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Check if user is system admin
  const isSystemAdmin = checkSystemAdmin(user.email)

  if (!isSystemAdmin) {
    redirect('/dashboard')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Family Invitations</h1>
        <p className="text-gray-600">
          Monitor and manage family invitations across all accounts
        </p>
      </div>

      <InvitationsTable />
    </div>
  )
}
