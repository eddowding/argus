import { NextResponse } from 'next/server'

export async function POST() {
  try {
    const workerUrl = process.env.WORKER_URL
    const workerApiKey = process.env.WORKER_API_KEY

    if (!workerUrl || !workerApiKey) {
      return NextResponse.json({ error: 'Worker not configured' }, { status: 500 })
    }

    // Call worker to update contexts
    const response = await fetch(`${workerUrl}/update-contexts`, {
      method: 'POST',
      headers: {
        'x-api-key': workerApiKey,
        'Content-Type': 'application/json'
      }
    })

    const data = await response.json()

    return NextResponse.json({
      success: response.ok,
      status: response.status,
      data
    })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
