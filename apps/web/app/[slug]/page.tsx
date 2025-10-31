import { notFound } from 'next/navigation'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { MarkdownViewer } from '@/components/cms/markdown-viewer'
import Link from 'next/link'

interface PageProps {
  params: Promise<{
    slug: string
  }>
}

// This will generate static pages at build time for known slugs
export async function generateStaticParams() {
  const supabase = await createServiceRoleClient()

  const { data } = await supabase
    .from('cms_pages')
    .select('slug')
    .order('slug')

  if (!data) return []

  // Get unique slugs
  const uniqueSlugs = Array.from(new Set(data.map(page => page.slug)))

  return uniqueSlugs.map(slug => ({
    slug,
  }))
}

export default async function CMSPage({ params }: PageProps) {
  const { slug } = await params
  const supabase = await createServiceRoleClient()

  // Get the latest version of the page
  const { data: page, error } = await supabase
    .from('cms_pages')
    .select('*')
    .eq('slug', slug)
    .order('version', { ascending: false })
    .limit(1)
    .single()

  if (error || !page) {
    notFound()
  }

  // Get all versions for the version selector
  const { data: versions } = await supabase
    .from('cms_pages')
    .select('version, created_at')
    .eq('slug', slug)
    .order('version', { ascending: false })

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <div className="max-w-4xl mx-auto px-4 py-12">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            {page.title}
          </h1>
          <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
            <span>Version {page.version}</span>
            <span>•</span>
            <span>
              Last updated: {new Date(page.created_at).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Content */}
        <MarkdownViewer content={page.content} />

        {/* Version History */}
        {versions && versions.length > 1 && (
          <div className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
              Version History
            </h3>
            <div className="space-y-2">
              {versions.map((v) => (
                <Link
                  key={v.version}
                  href={`/${slug}/${v.version}`}
                  className={`block px-4 py-2 rounded-lg transition-colors ${
                    v.version === page.version
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 font-medium'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  Version {v.version} - {new Date(v.created_at).toLocaleDateString()}
                  {v.version === page.version && ' (current)'}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Back to home */}
        <div className="mt-12">
          <Link
            href="/"
            className="text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
          >
            ← Back to home
          </Link>
        </div>
      </div>
    </div>
  )
}

// Generate metadata for SEO
export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params
  const supabase = await createServiceRoleClient()

  const { data: page } = await supabase
    .from('cms_pages')
    .select('title')
    .eq('slug', slug)
    .order('version', { ascending: false })
    .limit(1)
    .single()

  if (!page) {
    return {
      title: 'Page Not Found',
    }
  }

  return {
    title: page.title,
    description: `${page.title} - Argus`,
  }
}
