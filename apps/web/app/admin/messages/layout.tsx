import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { isSystemAdmin as checkSystemAdmin } from '@/lib/auth'

export default async function AdminMessagesLayout({
  projectren,
}: {
  projectren: React.ReactNode
}) {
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
    <div className="min-h-screen bg-gray-50">
      <div className="mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Admin header */}
        <div className="mb-8">
          <div className="bg-red-50 border border-red-200 rounded-md p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">
                  Admin Mode Active
                </h3>
                <div className="mt-2 text-sm text-red-700">
                  <p>You are viewing data across all users in the system. Handle with care.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mb-8">
          <div className="border-b border-gray-200">
            <div className="-mb-px flex space-x-8">
              <a
                href="/dashboard"
                className="border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm"
              >
                ← Back to Dashboard
              </a>
              <a
                href="/admin/messages"
                className="border-indigo-500 text-indigo-600 whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm"
              >
                All Messages
              </a>
            </div>
          </div>
        </nav>

        {projectren}
      </div>
    </div>
  )
}