'use client'

import { useState, useEffect, use } from 'react'
import Link from 'next/link'

interface Version {
  id: string
  slug: string
  title: string
  version: number
  created_at: string
  created_by: string
}

interface VersionHistoryProps {
  params: Promise<{ slug: string }>
}

export default function VersionHistoryPage({ params }: VersionHistoryProps) {
  const { slug } = use(params)
  const [versions, setVersions] = useState<Version[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadVersions()
  }, [slug])

  async function loadVersions() {
    try {
      const response = await fetch(`/api/cms/pages/${slug}/versions`)
      if (!response.ok) {
        throw new Error('Failed to load versions')
      }
      const data = await response.json()
      setVersions(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load versions')
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading version history...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="max-w-2xl">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-700">Error: {error}</p>
          <Link
            href="/admin/cms"
            className="text-blue-600 hover:text-blue-800 mt-2 inline-block"
          >
            ← Back to CMS
          </Link>
        </div>
      </div>
    )
  }

  const latestVersion = versions[0]

  return (
    <div className="max-w-4xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              Version History: /{slug}
            </h2>
            <p className="text-gray-600 mt-1">
              {versions.length} version{versions.length !== 1 ? 's' : ''} •
              Latest: v{latestVersion?.version}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Link
              href={`/admin/cms/edit/${slug}`}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Create New Version
            </Link>
            <Link
              href="/admin/cms"
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Back to CMS
            </Link>
          </div>
        </div>
      </div>

      {/* Version Timeline */}
      <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
        <div className="divide-y divide-gray-200">
          {versions.map((version, index) => (
            <div
              key={version.id}
              className="p-6 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span
                      className={`px-3 py-1 text-sm font-semibold rounded-full ${
                        index === 0
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      Version {version.version}
                    </span>
                    {index === 0 && (
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-700 rounded">
                        LATEST
                      </span>
                    )}
                  </div>

                  <h3 className="text-lg font-medium text-gray-900 mb-1">
                    {version.title}
                  </h3>

                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span>
                      Published: {new Date(version.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center space-x-3 ml-4">
                  <Link
                    href={`/${slug}/${version.version}`}
                    target="_blank"
                    className="px-3 py-1.5 text-sm text-blue-600 hover:text-blue-800 border border-blue-600 rounded-lg hover:bg-blue-50 transition-colors"
                  >
                    View
                  </Link>
                  {index === 0 && (
                    <Link
                      href={`/admin/cms/edit/${slug}`}
                      className="px-3 py-1.5 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Edit
                    </Link>
                  )}
                </div>
              </div>

              {index !== versions.length - 1 && (
                <div className="mt-4 flex items-center">
                  <div className="w-0.5 h-8 bg-gray-200 ml-4"></div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Info Box */}
      <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <svg
            className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          <div className="text-sm text-blue-900">
            <p className="font-medium mb-1">About Version Control</p>
            <p>
              Each time you save changes to a page, a new version is created. All
              versions are preserved and accessible. Users always see the latest
              version by default, but can access any previous version via the URL.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
