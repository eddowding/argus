import { notFound } from 'next/navigation'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { MarkdownViewer } from '@/components/cms/markdown-viewer'
import Link from 'next/link'

interface VersionedPageProps {
  params: Promise<{
    slug: string
    version: string
  }>
}

export default async function VersionedCMSPage({ params }: VersionedPageProps) {
  const { slug, version } = await params
  const versionNumber = parseInt(version)

  if (isNaN(versionNumber)) {
    notFound()
  }

  const supabase = await createServiceRoleClient()

  // Get the specific version of the page
  const { data: page, error } = await supabase
    .from('cms_pages')
    .select('*')
    .eq('slug', slug)
    .eq('version', versionNumber)
    .single()

  if (error || !page) {
    notFound()
  }

  // Get the latest version to show a warning if viewing an old version
  const { data: latestPage } = await supabase
    .from('cms_pages')
    .select('version')
    .eq('slug', slug)
    .order('version', { ascending: false })
    .limit(1)
    .single()

  const isLatest = !latestPage || page.version === latestPage.version

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Old version warning */}
        {!isLatest && (
          <div className="mb-6 p-4 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg">
            <div className="flex items-start gap-3">
              <svg
                className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
              <div>
                <p className="font-medium text-yellow-900 dark:text-yellow-200">
                  You are viewing an older version
                </p>
                <p className="text-sm text-yellow-700 dark:text-yellow-300 mt-1">
                  This is version {page.version}. A{' '}
                  <Link
                    href={`/${slug}`}
                    className="underline hover:text-yellow-900 dark:hover:text-yellow-100"
                  >
                    newer version (v{latestPage.version})
                  </Link>{' '}
                  is available.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            {page.title}
          </h1>
          <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
            <span>Version {page.version}</span>
            <span>•</span>
            <span>
              Published: {new Date(page.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Content */}
        <MarkdownViewer content={page.content} />

        {/* Navigation */}
        <div className="mt-12 flex items-center justify-between">
          <Link
            href="/"
            className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            ← Back to home
          </Link>
          {!isLatest && (
            <Link
              href={`/${slug}`}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              View latest version →
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

// Generate metadata for SEO
export async function generateMetadata({ params }: VersionedPageProps) {
  const { slug, version } = await params
  const versionNumber = parseInt(version)

  if (isNaN(versionNumber)) {
    return {
      title: 'Page Not Found',
    }
  }

  const supabase = await createServiceRoleClient()

  const { data: page } = await supabase
    .from('cms_pages')
    .select('title')
    .eq('slug', slug)
    .eq('version', versionNumber)
    .single()

  if (!page) {
    return {
      title: 'Page Not Found',
    }
  }

  return {
    title: `${page.title} (v${versionNumber})`,
    description: `${page.title} - Version ${versionNumber} - Argus`,
  }
}
