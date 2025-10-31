import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const workerUrl = process.env.WORKER_URL
    const workerApiKey = process.env.WORKER_API_KEY

    if (!workerUrl || !workerApiKey) {
      return NextResponse.json(
        { error: 'Worker not configured. Set WORKER_URL and WORKER_API_KEY environment variables.' },
        { status: 500 }
      )
    }

    // Call worker's /update-contexts endpoint
    const response = await fetch(`${workerUrl}/update-contexts`, {
      method: 'POST',
      headers: {
        'x-api-key': workerApiKey,
        'Content-Type': 'application/json'
      }
    })

    const data = await response.json()

    if (!response.ok) {
      return NextResponse.json(
        { error: data.error || 'Worker returned error', details: data },
        { status: response.status }
      )
    }

    return NextResponse.json(data)
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message, stack: error.stack },
      { status: 500 }
    )
  }
}
