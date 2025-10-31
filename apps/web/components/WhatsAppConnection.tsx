'use client'

import { useState, useEffect, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import QRCode from 'qrcode'

interface WhatsAppConnectionProps {
  initialStatus: string
}

export default function WhatsAppConnection({ initialStatus }: WhatsAppConnectionProps) {
  const [status, setStatus] = useState(initialStatus)
  const [qrCode, setQrCode] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const supabase = createClient()

  // Set up real-time subscription for connection status
  useEffect(() => {
    const channel = supabase
      .channel('whatsapp_status')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'whatsapp_sessions'
        },
        (payload) => {
          console.log('Connection status update:', payload)
          if (payload.new) {
            setStatus(payload.new.connection_status)

            // Clear QR code when connected
            if (payload.new.connection_status === 'connected') {
              setQrCode(null)
            }
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  // Poll for QR code only when needed
  useEffect(() => {
    let interval: NodeJS.Timer | null = null

    const tick = async () => {
      try {
        const res = await fetch('/api/whatsapp/qr', { cache: 'no-store' })
        const data = await res.json()

        // Sync local status with backend/worker view
        if (typeof data.status === 'string' && data.status !== status) {
          setStatus(data.status)
        }

        if (data.qr && data.qr !== qrCode) {
          const qrDataUrl = await QRCode.toDataURL(data.qr, { width: 256 })
          setQrCode(qrDataUrl)
        }

        if (!data.qr && qrCode) {
          setQrCode(null)
        }
      } catch (err) {
        console.error('Failed to fetch QR:', err)
      }
    }

    // Always check once on mount; then poll while not fully connected
    tick()

    if (status !== 'connected') {
      interval = setInterval(tick, 2000)
    }

    return () => {
      if (interval) clearInterval(interval)
    }
  }, [status, qrCode])


  const handleConnect = async () => {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/whatsapp/connect', {
        method: 'POST',
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to initiate connection')
      }

      setStatus('connecting')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleDisconnect = async () => {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/whatsapp/disconnect', {
        method: 'POST',
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to disconnect')
      }

      setStatus('disconnected')
      setQrCode(null)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleReconnect = async () => {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/whatsapp/reconnect', {
        method: 'POST',
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Failed to reconnect')
      }

      setStatus('connecting')
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = () => {
    switch (status) {
      case 'connected':
        return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">Connected</span>
      case 'connecting':
        return <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded-full">Connecting...</span>
      case 'qr_pending':
        return <span className="px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded-full">Scan QR</span>
      default:
        return <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full">Disconnected</span>
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <span className="text-sm font-medium text-gray-700">Status:</span>
          {getStatusBadge()}
        </div>

        {status === 'disconnected' && (
          <button
            onClick={handleConnect}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Connecting...' : 'Connect WhatsApp'}
          </button>
        )}

        {status === 'connected' && (
          <div className="flex space-x-2">
            <button
              onClick={handleDisconnect}
              disabled={loading}
              className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Disconnecting...' : 'Disconnect'}
            </button>
            <button
              onClick={handleReconnect}
              disabled={loading}
              className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Reconnecting...' : 'Force Reconnect'}
            </button>
          </div>
        )}

        {(status === 'connecting' || status === 'qr_pending') && (
          <button
            onClick={handleReconnect}
            disabled={loading}
            className="px-4 py-2 bg-orange-600 text-white rounded-md hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Reconnecting...' : 'Force Reconnect'}
          </button>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-50 text-red-800 rounded-md">
          {error}
        </div>
      )}

      {qrCode && (
        <div className="text-center space-y-4 py-8">
          <p className="text-sm text-gray-600">
            Scan this QR code with WhatsApp on your phone:
          </p>
          <div className="flex justify-center">
            <img src={qrCode} alt="WhatsApp QR Code" className="border p-4 bg-white rounded-lg shadow" />
          </div>
          <p className="text-xs text-gray-500">
            Open WhatsApp → Settings → Linked Devices → Link a Device
          </p>
        </div>
      )}

      {status === 'connecting' && !qrCode && (
        <div className="text-center py-8">
          <div className="inline-flex items-center space-x-2">
            <svg className="animate-spin h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <span className="text-sm text-gray-600">Connecting with existing session...</span>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            No QR code needed if already connected. Use "Force Reconnect" if there are issues.
          </p>
        </div>
      )}
    </div>
  )
}
