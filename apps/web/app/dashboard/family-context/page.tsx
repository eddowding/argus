import { createClient, createServiceRoleClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export default async function TeamContextPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Get user's family account with context using service role client
  const serviceSupabase = await createServiceRoleClient()
  const { data: teamMember } = await serviceSupabase
    .from('team_members')
    .select('team_account_id')
    .eq('user_id', user.id)
    .single()

  if (!teamMember) {
    return (
      <div className="max-w-4xl mx-auto p-8">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-6">
          <p className="text-yellow-900">No family account found. Please complete onboarding first.</p>
        </div>
      </div>
    )
  }

  // Load family context
  const { data: teamAccount } = await serviceSupabase
    .from('team_accounts')
    .select('team_context, context_last_updated, context_message_count')
    .eq('id', teamMember.team_account_id)
    .single()

  const context = teamAccount?.team_context || {}
  const hasContext = Object.keys(context).length > 0

  return (
    <div className="max-w-5xl mx-auto space-y-8">

      {/* Header */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-4xl font-bold text-gray-900" style={{ letterSpacing: '-0.02em' }}>
            Family Context
          </h1>
          <Link
            href="/dashboard/family-context/history"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-purple-700 hover:text-purple-900 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            View History
          </Link>
        </div>
        <p className="text-lg text-gray-600">
          AI-generated understanding of your family, automatically updated every hour
        </p>
        {teamAccount?.context_last_updated && (
          <p className="text-sm text-gray-500 mt-1">
            Last updated: {new Date(teamAccount.context_last_updated).toLocaleString()}
            {teamAccount.context_message_count && ` · ${teamAccount.context_message_count} messages analyzed`}
          </p>
        )}
      </div>

      {/* No Context Yet */}
      {!hasContext && (
        <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-3xl shadow-lg p-12 text-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-blue-100 rounded-2xl flex items-center justify-center">
            <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <h3 className="text-2xl font-bold text-gray-900 mb-3">
            Building Your Family Context
          </h3>
          <p className="text-lg text-gray-600 max-w-xl mx-auto mb-6">
            Context builds automatically as you send messages. Keep texting about your projectren and family life, and we'll learn what matters most to you!
          </p>
          <p className="text-sm text-gray-500">
            Context updates every hour based on your messages
          </p>
        </div>
      )}

      {/* Display Context */}
      {hasContext && (
        <div className="space-y-6">
          {Object.entries(context).map(([key, value]) => {
            // Skip metadata fields
            if (['last_updated', 'message_count', 'messages_analyzed_from', 'messages_analyzed_to'].includes(key)) {
              return null
            }

            return (
              <div key={key} className="bg-white rounded-2xl shadow-lg overflow-hidden border border-gray-100">
                <div className="p-6 bg-gradient-to-r from-purple-50 to-blue-50 border-b border-purple-100">
                  <h3 className="text-xl font-bold text-gray-900 capitalize" style={{ letterSpacing: '-0.01em' }}>
                    {key.replace(/_/g, ' ')}
                  </h3>
                </div>
                <div className="p-6">
                  <pre className="whitespace-pre-wrap font-sans text-gray-700 text-base leading-relaxed">
                    {typeof value === 'string'
                      ? value
                      : JSON.stringify(value, null, 2)}
                  </pre>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Info Card */}
      <div className="bg-gradient-to-br from-lime-50 to-green-50 rounded-2xl p-6 border border-lime-200">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-lime-200 rounded-lg flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-lime-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h4 className="font-bold text-gray-900 mb-1">How Family Context Works</h4>
            <p className="text-sm text-gray-700">
              Our AI analyzes your messages every hour to build a comprehensive understanding of your family -
              communication patterns, what works, current challenges, and family dynamics. This context is used
              to provide highly personalized advice when you ask questions.
            </p>
          </div>
        </div>
      </div>

    </div>
  )
}
