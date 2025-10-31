'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { MarkdownViewer } from '@/components/cms/markdown-viewer'

interface EditPageProps {
  params: Promise<{ slug: string }>
}

export default function EditCMSPage({ params }: EditPageProps) {
  const { slug } = use(params)
  const router = useRouter()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [currentVersion, setCurrentVersion] = useState(1)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)

  useEffect(() => {
    loadPage()
  }, [slug])

  async function loadPage() {
    try {
      const response = await fetch(`/api/cms/pages?slug=${slug}`)
      if (!response.ok) {
        throw new Error('Page not found')
      }
      const page = await response.json()
      setTitle(page.title)
      setContent(page.content)
      setCurrentVersion(page.version)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load page')
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setError(null)

    if (!title || !content) {
      setError('Title and content are required')
      return
    }

    setSaving(true)

    try {
      const response = await fetch('/api/cms/pages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ slug, title, content }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to save page')
      }

      router.push('/admin/cms')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save page')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Loading page...</div>
      </div>
    )
  }

  if (error && !title) {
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

  return (
    <div className="max-w-7xl">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Edit Page: /{slug}</h2>
            <p className="text-gray-600 mt-1">
              Current version: v{currentVersion} • Creating new version: v
              {currentVersion + 1}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Link
              href={`/admin/cms/versions/${slug}`}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              View History
            </Link>
            <Link
              href="/admin/cms"
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </Link>
          </div>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-700">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        {/* Editor Column */}
        <div className="space-y-6">
          {/* Form Fields */}
          <div className="bg-white rounded-lg border border-gray-200 p-6 space-y-6">
            {/* Slug (read-only) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Slug (URL path)
              </label>
              <div className="flex items-center px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-600">
                <span className="mr-2">/</span>
                <span>{slug}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                Slug cannot be changed after creation
              </p>
            </div>

            {/* Title */}
            <div>
              <label
                htmlFor="title"
                className="block text-sm font-medium text-gray-700 mb-2"
              >
                Page Title
              </label>
              <input
                type="text"
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Privacy Policy"
                required
              />
            </div>

            {/* Content */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="content"
                  className="block text-sm font-medium text-gray-700"
                >
                  Content (Markdown)
                </label>
                <button
                  type="button"
                  onClick={() => setShowPreview(!showPreview)}
                  className="text-sm text-blue-600 hover:text-blue-800"
                >
                  {showPreview ? 'Hide' : 'Show'} Preview
                </button>
              </div>
              <textarea
                id="content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full h-96 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                placeholder="# Your markdown content here..."
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Supports GitHub-flavored markdown with tables, links, and more
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end space-x-3 pt-4 border-t">
              <Link
                href="/admin/cms"
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </Link>
              <button
                onClick={handleSave}
                disabled={saving || !title || !content}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {saving ? 'Publishing...' : `Publish v${currentVersion + 1}`}
              </button>
            </div>
          </div>
        </div>

        {/* Preview Column */}
        <div>
          <div className="bg-white rounded-lg border border-gray-200 p-6 sticky top-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Live Preview
            </h3>
            {showPreview && content ? (
              <div className="prose prose-sm max-w-none">
                <MarkdownViewer content={content} />
              </div>
            ) : (
              <div className="text-gray-400 text-sm text-center py-12">
                {showPreview
                  ? 'Start typing to see preview...'
                  : 'Click "Show Preview" to see rendered markdown'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
