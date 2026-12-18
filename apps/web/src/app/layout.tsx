import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import '@forge/ui/tokens.css'
import './globals.css'
import { AppBar } from '@/components/app-bar'
import { RouteFocus } from '@/components/route-focus'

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
  themeColor: '#000000',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <div className="app">
          <AppBar />
          {/* Focusable by script only, so the skip link and route changes can
              move focus here; it is not a stop in the tab order. */}
          <main id="main" className="app-main" tabIndex={-1}>
            {children}
          </main>
          <RouteFocus />
          <footer className="app-foot">
            <div className="app-foot__inner">
              <p>FORGE is open source under the MIT License.</p>
              <p className="app-foot__meta">Local by design · SQLite on this machine</p>
            </div>
          </footer>
        </div>
      </body>
    </html>
  )
}
