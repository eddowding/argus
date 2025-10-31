import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function TeamContextHistoryPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get user's family account
  const serviceSupabase = await createServiceRoleClient()
  const { data: teamMember } = await serviceSupabase
    .from('team_members')
    .select('team_account_id')
    .eq('user_id', user.id)
    .single()

  if (!teamMember) {
    redirect('/dashboard/family-context')
  }

  // Load context snapshots
  const { data: snapshots } = await serviceSupabase
    .from('team_context_snapshots')
    .select('*')
    .eq('team_account_id', teamMember.team_account_id)
    .order('created_at', { ascending: false })
    .limit(50)

  return (
    <div className="max-w-5xl mx-auto space-y-8">

      {/* Header */}
      <div>
        <Link
          href="/dashboard/family-context"
          className="inline-flex items-center gap-2 text-sm font-semibold text-purple-700 hover:text-purple-900 mb-4"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Current Context
        </Link>
        <h1 className="text-4xl font-bold text-gray-900 mb-2" style={{ letterSpacing: '-0.02em' }}>
          Context History
        </h1>
        <p className="text-lg text-gray-600">
          See how your family context has evolved over time
        </p>
      </div>

      {/* No History Yet */}
      {(!snapshots || snapshots.length === 0) && (
        <div className="bg-gray-50 rounded-2xl p-12 text-center">
          <p className="text-gray-600">No context history yet. Context will build over time.</p>
        </div>
      )}

      {/* Timeline */}
      {snapshots && snapshots.length > 0 && (
        <div className="space-y-6">
          {snapshots.map((snapshot, index) => (
            <div
              key={snapshot.id}
              className="bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-100 hover:shadow-xl transition-shadow"
            >
              {/* Snapshot Header */}
              <div className="p-6 bg-gradient-to-r from-purple-50 to-blue-50 border-b border-purple-100">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 text-purple-700 text-xs font-semibold rounded-full">
                        {index === 0 && (
                          <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" />
                          </svg>
                        )}
                        {index === 0 ? 'Current' : `Version ${snapshots.length - index}`}
                      </span>
                      <span className="text-sm text-gray-500 capitalize">
                        {snapshot.snapshot_reason?.replace(/_/g, ' ') || 'Update'}
                      </span>
                    </div>
                    <p className="text-lg font-semibold text-gray-900">
                      {new Date(snapshot.created_at).toLocaleString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </p>
                    {snapshot.message_count && (
                      <p className="text-sm text-gray-600 mt-1">
                        {snapshot.message_count} messages analyzed
                        {snapshot.messages_analyzed_from && snapshot.messages_analyzed_to && (
                          <span className="text-gray-500">
                            {' · '}
                            {new Date(snapshot.messages_analyzed_from).toLocaleDateString()} - {' '}
                            {new Date(snapshot.messages_analyzed_to).toLocaleDateString()}
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Snapshot Content */}
              <div className="p-6">
                <details className="group">
                  <summary className="cursor-pointer list-none">
                    <div className="flex items-center gap-2 text-purple-700 font-semibold hover:text-purple-900">
                      <svg className="w-5 h-5 transition-transform group-open:rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                      <span>{index === 0 ? 'View Current Context' : 'View This Version'}</span>
                    </div>
                  </summary>
                  <div className="mt-4 pl-7">
                    <pre className="whitespace-pre-wrap font-sans text-sm text-gray-700 bg-gray-50 rounded-xl p-4 overflow-x-auto">
                      {JSON.stringify(snapshot.context_data, null, 2)}
                    </pre>
                  </div>
                </details>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  )
}
