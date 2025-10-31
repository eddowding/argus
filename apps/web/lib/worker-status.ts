/**
 * Get real-time WhatsApp connection status directly from the worker
 * This bypasses the potentially stale database cache
 */
export async function getWorkerStatus(): Promise<'connected' | 'disconnected' | 'connecting' | 'qr_pending'> {
  const workerUrl = process.env.WORKER_URL

  if (!workerUrl) {
    console.error('WORKER_URL not configured')
    return 'disconnected'
  }

  try {
    const response = await fetch(`${workerUrl}/shared/status`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
      cache: 'no-store', // Never cache - always get fresh status
      signal: AbortSignal.timeout(5000) // 5 second timeout
    })

    if (!response.ok) {
      console.error(`Worker status check failed: ${response.status}`)
      return 'disconnected'
    }

    const data = await response.json()
    return data.status || 'disconnected'
  } catch (error) {
    console.error('Failed to fetch worker status:', error)
    return 'disconnected'
  }
}
