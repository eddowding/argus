'use client'

import { useState } from 'react'

export default function GenerateContextPage() {
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)

  const generateContext = async () => {
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const response = await fetch('/api/debug/generate-my-context', {
        method: 'POST'
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Failed to generate context')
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
      <h1 className="text-3xl font-bold mb-6">Generate Family Context</h1>

      <button
        onClick={generateContext}
        disabled={loading}
        className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? 'Generating...' : 'Generate Context Now'}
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
              Context generated from {result.messages_analyzed} messages
            </p>
            <p className="text-green-700 text-sm mt-2">
              Context keys: {result.context_keys?.join(', ')}
            </p>
          </div>

          <div className="p-4 bg-white border rounded-lg">
            <h3 className="font-semibold mb-2">Generated Context:</h3>
            <pre className="text-sm overflow-auto max-h-96 bg-gray-50 p-4 rounded">
              {JSON.stringify(result.context, null, 2)}
            </pre>
          </div>

          <div className="mt-4">
            <a
              href="/settings"
              className="inline-block px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
            >
              View in Settings Page
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
