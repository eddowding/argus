interface TimelineHeaderProps {
  onRefresh: () => void
  isRealtime: boolean
  realtimeStatus?: string
  connectionAttempts?: number
  onReconnect?: () => void
}

export default function TimelineHeader({ onRefresh, isRealtime, realtimeStatus = 'connecting', connectionAttempts = 0, onReconnect }: TimelineHeaderProps) {
  return (
    <div className="hidden md:flex justify-between items-center mb-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Timeline</h2>
        <p className="text-gray-600">Every moment captured and treasured</p>
      </div>

      <div className="flex items-center space-x-4">
        <button
          onClick={onRefresh}
          className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-all duration-200 hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
        >
          Refresh
        </button>
        {!isRealtime && connectionAttempts >= 5 && onReconnect && (
          <button
            onClick={onReconnect}
            className="px-4 py-2 text-sm bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-all duration-200"
          >
            Reconnect
          </button>
        )}
        <div className="flex items-center space-x-2">
          <div className={`w-2 h-2 rounded-full transition-colors duration-300 ${
            isRealtime ? 'bg-green-500 animate-pulse' :
            realtimeStatus === 'CHANNEL_ERROR' ? 'bg-red-500' :
            'bg-yellow-400 animate-pulse'
          }`}></div>
          <span className="text-sm text-gray-500" title={`Status: ${realtimeStatus}${connectionAttempts > 0 ? ` (${connectionAttempts} attempts)` : ''}`}>
            {isRealtime ? 'Live' :
             realtimeStatus === 'CHANNEL_ERROR' ? 'Error' :
             realtimeStatus === 'TIMED_OUT' ? 'Timed out' :
             'Connecting...'}
          </span>
        </div>
      </div>
    </div>
  )
}
