import { createServiceRoleClient } from '@/lib/supabase/server'
import { FileText, Calendar, User, Shield, Ban, RotateCcw, Trash2, AlertTriangle } from 'lucide-react'

interface AuditLog {
  id: string
  admin_user_id: string
  admin_email: string
  action: string
  target_user_id: string
  target_email: string
  reason: string | null
  metadata: any
  created_at: string
}

export default async function AuditLogPage() {
  const supabase = await createServiceRoleClient()

  try {
    const { data: logs, error } = await supabase
      .from('admin_audit_log')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (error) {
      console.error('Error fetching audit log:', error)
      return (
        <div className="max-w-6xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <p className="text-red-700">Error loading audit log: {error.message}</p>
          </div>
        </div>
      )
    }

    const getActionIcon = (action: string) => {
      switch (action) {
        case 'suspend_user':
          return <Ban className="w-5 h-5 text-orange-600" />
        case 'unsuspend_user':
          return <RotateCcw className="w-5 h-5 text-green-600" />
        case 'soft_delete_user':
          return <Trash2 className="w-5 h-5 text-red-600" />
        case 'hard_delete_user':
          return <AlertTriangle className="w-5 h-5 text-red-700" />
        default:
          return <Shield className="w-5 h-5 text-blue-600" />
      }
    }

    const getActionLabel = (action: string) => {
      return action
        .split('_')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    }

    const getActionColor = (action: string) => {
      switch (action) {
        case 'suspend_user':
          return 'bg-orange-100 text-orange-800 border-orange-200'
        case 'unsuspend_user':
          return 'bg-green-100 text-green-800 border-green-200'
        case 'soft_delete_user':
          return 'bg-red-100 text-red-800 border-red-200'
        case 'hard_delete_user':
          return 'bg-red-200 text-red-900 border-red-300'
        default:
          return 'bg-blue-100 text-blue-800 border-blue-200'
      }
    }

    return (
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center space-x-3">
            <FileText className="w-8 h-8 text-blue-600" />
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Audit Log</h1>
              <p className="text-gray-600">Complete history of administrative actions</p>
            </div>
          </div>
        </div>

        <div className="bg-white shadow-sm rounded-lg border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-gray-900">Recent Actions</h2>
              <span className="text-sm text-gray-500">Showing last 100 entries</span>
            </div>
          </div>

          <div className="divide-y divide-gray-200">
            {logs && logs.length > 0 ? (
              logs.map((log: AuditLog) => (
                <div key={log.id} className="p-6 hover:bg-gray-50 transition-colors">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-4 flex-1">
                      <div className="mt-1">
                        {getActionIcon(log.action)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-2">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getActionColor(log.action)}`}>
                            {getActionLabel(log.action)}
                          </span>
                          <span className="text-sm text-gray-500">
                            {new Date(log.created_at).toLocaleString()}
                          </span>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center text-sm">
                            <Shield className="w-4 h-4 text-gray-400 mr-2" />
                            <span className="text-gray-600">Admin:</span>
                            <span className="ml-2 font-medium text-gray-900">{log.admin_email}</span>
                          </div>

                          <div className="flex items-center text-sm">
                            <User className="w-4 h-4 text-gray-400 mr-2" />
                            <span className="text-gray-600">Target:</span>
                            <span className="ml-2 font-medium text-gray-900">{log.target_email}</span>
                            <span className="ml-2 text-xs text-gray-500">({log.target_user_id.slice(0, 8)}...)</span>
                          </div>

                          {log.reason && (
                            <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                              <p className="text-xs font-medium text-gray-700 mb-1">Reason:</p>
                              <p className="text-sm text-gray-900">{log.reason}</p>
                            </div>
                          )}

                          {log.metadata && log.action === 'hard_delete_user' && (
                            <div className="mt-2 p-3 bg-red-50 rounded-lg border border-red-200">
                              <p className="text-xs font-medium text-red-700 mb-2">Deleted Data:</p>
                              <div className="grid grid-cols-2 gap-2 text-sm">
                                <div>
                                  <span className="text-gray-600">Messages:</span>
                                  <span className="ml-2 font-medium text-gray-900">{log.metadata.messages || 0}</span>
                                </div>
                                <div>
                                  <span className="text-gray-600">Analysis:</span>
                                  <span className="ml-2 font-medium text-gray-900">{log.metadata.analysis || 0}</span>
                                </div>
                                <div>
                                  <span className="text-gray-600">Media:</span>
                                  <span className="ml-2 font-medium text-gray-900">{log.metadata.media || 0}</span>
                                </div>
                                <div>
                                  <span className="text-gray-600">Sessions:</span>
                                  <span className="ml-2 font-medium text-gray-900">{log.metadata.sessions || 0}</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No audit logs</h3>
                <p className="text-gray-500">No administrative actions have been performed yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  } catch (error) {
    console.error('Error in audit log page:', error)
    return (
      <div className="max-w-6xl mx-auto">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-700">
            Unexpected error loading audit log. Please check the server logs.
          </p>
        </div>
      </div>
    )
  }
}
