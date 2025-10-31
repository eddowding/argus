import { vi } from 'vitest'

export const mockSocket = {
  ev: {
    on: vi.fn(),
    off: vi.fn()
  },
  end: vi.fn(),
  logout: vi.fn()
}

export const mockBaileys = {
  makeWASocket: vi.fn(() => mockSocket),
  DisconnectReason: {
    loggedOut: 401,
    connectionClosed: 428,
    connectionLost: 408,
    connectionReplaced: 440,
    timedOut: 408,
    badSession: 500,
    restartRequired: 515
  },
  fetchLatestBaileysVersion: vi.fn(async () => ({ version: [2, 3000, 0], isLatest: true })),
  Browsers: {
    appropriate: vi.fn((name: string) => [name, 'Chrome', '118.0.0'])
  },
  useMultiFileAuthState: vi.fn(),
  useSingleFileAuthState: vi.fn()
}

vi.mock('@whiskeysockets/baileys', () => mockBaileys)