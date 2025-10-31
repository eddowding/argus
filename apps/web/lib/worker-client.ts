/**
 * Worker API client utilities
 */

interface WorkerRequestInit extends RequestInit {
  body?: string
}

/**
 * Make an authenticated request to the worker service
 * @param endpoint - The endpoint path (e.g., '/shared/reconnect')
 * @param options - Fetch options
 * @returns Fetch response
 */
export async function callWorker(
  endpoint: string,
  options: WorkerRequestInit = {}
): Promise<Response> {
  const workerUrl = process.env.WORKER_URL || 'http://localhost:3003'
  const workerApiKey = process.env.WORKER_API_KEY

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {})
  }

  if (workerApiKey) {
    headers['Authorization'] = `Bearer ${workerApiKey}`
  }

  const url = `${workerUrl}${endpoint}`

  return fetch(url, {
    ...options,
    headers,
  })
}