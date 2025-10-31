import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const { email, name, verificationCode } = await request.json()

    if (!email || !name || !verificationCode) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Call the worker service to send the verification email
    const workerResponse = await fetch(`${process.env.WORKER_URL}/send-verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email,
        name,
        verificationCode
      })
    })

    if (!workerResponse.ok) {
      // Dev fallback: allow flow to continue locally without email infra
      if (process.env.NODE_ENV !== 'production') {
        console.warn('Worker failed to send verification email; using dev fallback')
        return NextResponse.json({ success: true, devFallback: true })
      }
      throw new Error('Failed to send verification email')
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error sending verification email:', error)
    if (process.env.NODE_ENV !== 'production') {
      console.warn('Using dev fallback due to error in send-verification')
      return NextResponse.json({ success: true, devFallback: true })
    }
    return NextResponse.json(
      { error: 'Failed to send verification email' },
      { status: 500 }
    )
  }
}