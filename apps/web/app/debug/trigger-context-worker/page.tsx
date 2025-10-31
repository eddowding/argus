'use client'

import { useState } from 'react'

export default function TriggerContextWorkerPage() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  const triggerContextUpdate = async () => {
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const response = await fetch('/api/trigger-worker-context', {
        method: 'POST'
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Failed to trigger context update')
      } else {
        setResult(data)
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto p-8">
      <h1 className="text-3xl font-bold mb-6">Trigger Family Context Generation (Worker)</h1>

      <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <p className="text-sm text-blue-900">
          This triggers the worker's <code className="bg-blue-100 px-1 rounded">/update-contexts</code> endpoint
          which processes all families with messages in the last 48 hours.
        </p>
      </div>

      <button
        onClick={triggerContextUpdate}
        disabled={loading}
        className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Triggering Worker...' : 'Trigger Context Update (Worker)'}
      </button>

      {error && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h3 className="font-semibold text-red-900">Error</h3>
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {result && (
        <div className="mt-6 space-y-4">
          <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
            <h3 className="font-semibold text-green-900">Success!</h3>
            <p className="text-green-800">
              {result.message}
            </p>
            <div className="mt-2 text-sm text-green-700">
              <p>Total families: {result.total_families}</p>
              <p>Successful: {result.success}</p>
              <p>Errors: {result.errors}</p>
            </div>
          </div>

          {result.results && result.results.length > 0 && (
            <div className="p-4 bg-white border rounded-lg">
              <h3 className="font-semibold mb-2">Results by Family:</h3>
              <div className="space-y-2">
                {result.results.map((r: any, idx: number) => (
                  <div
                    key={idx}
                    className={`p-3 rounded ${
                      r.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
                    }`}
                  >
                    <p className="font-mono text-xs break-all mb-2">{r.family_id}</p>
                    {r.success ? (
                      <p className="text-green-700 text-sm">✅ Success ({r.messages} messages)</p>
                    ) : (
                      <div>
                        <p className="text-red-700 text-sm font-semibold mb-1">❌ Failed</p>
                        <p className="text-red-600 text-xs break-words bg-red-100 p-2 rounded mb-2">{r.error}</p>
                        {r.logs && r.logs.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs font-semibold text-gray-700 mb-1">Console Logs:</p>
                            <div className="bg-gray-900 text-gray-100 p-2 rounded text-xs font-mono max-h-48 overflow-y-auto">
                              {r.logs.map((log: string, i: number) => (
                                <div key={i} className="mb-1">{log}</div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="p-4 bg-gray-50 border rounded-lg">
            <h3 className="font-semibold mb-2">Full Response (for debugging):</h3>
            <pre className="text-xs overflow-auto max-h-96 bg-white p-4 rounded border">
              {JSON.stringify(result, null, 2)}
            </pre>
          </div>

          <div className="mt-4">
            <a
              href="/settings"
              className="inline-block px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
            >
              View Context in Settings
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
