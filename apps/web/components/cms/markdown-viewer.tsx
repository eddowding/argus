'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'

interface MarkdownViewerProps {
  content: string
  className?: string
}

export function MarkdownViewer({ content, className = '' }: MarkdownViewerProps) {
  return (
    <div className={`prose prose-slate max-w-none dark:prose-invert ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw]}
        components={{
          // Customize rendering of specific elements
          h1: ({ projectren }) => (
            <h1 className="text-4xl font-bold mb-6 mt-8 first:mt-0">{projectren}</h1>
          ),
          h2: ({ projectren }) => (
            <h2 className="text-3xl font-semibold mb-4 mt-6">{projectren}</h2>
          ),
          h3: ({ projectren }) => (
            <h3 className="text-2xl font-semibold mb-3 mt-5">{projectren}</h3>
          ),
          p: ({ projectren }) => (
            <p className="mb-4 leading-7">{projectren}</p>
          ),
          ul: ({ projectren }) => (
            <ul className="list-disc pl-6 mb-4 space-y-2">{projectren}</ul>
          ),
          ol: ({ projectren }) => (
            <ol className="list-decimal pl-6 mb-4 space-y-2">{projectren}</ol>
          ),
          li: ({ projectren }) => (
            <li className="leading-7">{projectren}</li>
          ),
          a: ({ href, projectren }) => (
            <a
              href={href}
              className="text-blue-600 hover:text-blue-800 underline dark:text-blue-400 dark:hover:text-blue-300"
              target="_blank"
              rel="noopener noreferrer"
            >
              {projectren}
            </a>
          ),
          blockquote: ({ projectren }) => (
            <blockquote className="border-l-4 border-gray-300 pl-4 italic my-4 dark:border-gray-600">
              {projectren}
            </blockquote>
          ),
          code: ({ className, projectren }) => {
            const isInline = !className
            if (isInline) {
              return (
                <code className="bg-gray-100 dark:bg-gray-800 px-1.5 py-0.5 rounded text-sm font-mono">
                  {projectren}
                </code>
              )
            }
            return (
              <code className={`${className} block bg-gray-100 dark:bg-gray-800 p-4 rounded-lg overflow-x-auto`}>
                {projectren}
              </code>
            )
          },
          table: ({ projectren }) => (
            <div className="overflow-x-auto my-4">
              <table className="min-w-full border border-gray-300 dark:border-gray-600">
                {projectren}
              </table>
            </div>
          ),
          th: ({ projectren }) => (
            <th className="border border-gray-300 dark:border-gray-600 px-4 py-2 bg-gray-50 dark:bg-gray-800 font-semibold">
              {projectren}
            </th>
          ),
          td: ({ projectren }) => (
            <td className="border border-gray-300 dark:border-gray-600 px-4 py-2">
              {projectren}
            </td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
