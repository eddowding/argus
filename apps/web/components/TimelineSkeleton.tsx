export default function TimelineSkeleton() {
  return (
    <div className="max-w-4xl mx-auto animate-pulse">
      {/* Header Skeleton */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <div className="h-8 w-32 bg-gray-200 rounded mb-2"></div>
          <div className="h-4 w-64 bg-gray-200 rounded"></div>
        </div>
        <div className="flex items-center space-x-4">
          <div className="h-10 w-24 bg-gray-200 rounded-lg"></div>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-gray-300 rounded-full"></div>
            <div className="h-4 w-16 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>

      {/* Timeline Skeleton */}
      {[1, 2, 3].map((dayIndex) => (
        <div key={dayIndex} className="mb-8">
          {/* Date Header */}
          <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm border-b border-gray-200 pb-2 mb-4">
            <div className="h-6 w-32 bg-gray-200 rounded"></div>
            <div className="w-12 h-0.5 bg-blue-200 mt-1"></div>
          </div>

          {/* Messages for this date */}
          <div className="space-y-4 pl-4 border-l-2 border-gray-100">
            {[1, 2].map((msgIndex) => (
              <div
                key={msgIndex}
                className="relative bg-white rounded-lg border border-gray-200 p-4 shadow-sm"
                style={{ animationDelay: `${(dayIndex - 1) * 200 + msgIndex * 100}ms` }}
              >
                {/* Timeline dot */}
                <div className="absolute -left-6 top-4 w-3 h-3 bg-gray-300 rounded-full border-2 border-white shadow"></div>

                {/* Message header */}
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center space-x-2">
                    <div className="w-8 h-8 bg-gray-200 rounded"></div>
                    <div className="h-4 w-16 bg-gray-200 rounded"></div>
                  </div>
                  <div className="h-6 w-20 bg-gray-200 rounded-full"></div>
                </div>

                {/* Message content */}
                <div className="space-y-2 mb-3">
                  <div className="h-4 w-full bg-gray-200 rounded"></div>
                  <div className="h-4 w-3/4 bg-gray-200 rounded"></div>
                </div>

                {/* Tags */}
                <div className="flex flex-wrap gap-2">
                  <div className="h-6 w-16 bg-gray-200 rounded-full"></div>
                  <div className="h-6 w-20 bg-gray-200 rounded-full"></div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
