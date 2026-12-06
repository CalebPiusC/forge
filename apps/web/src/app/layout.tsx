import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import '@forge/ui/tokens.css'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'FORGE — From an idea to an engineered product',
    template: '%s · FORGE',
  },
  description:
    'An open-source AI software engineering companion that guides developers from an idea to properly engineered software.',
  applicationName: 'FORGE',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#ffffff',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
