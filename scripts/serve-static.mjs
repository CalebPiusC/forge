#!/usr/bin/env node
/**
 * Serve a statically exported directory.
 *
 * Used to preview `apps/site/out` exactly as a static host would serve it —
 * including the `trailingSlash` behaviour — without running Next.js. It is a
 * development convenience, not part of the deployed site.
 *
 * Usage: node scripts/serve-static.mjs <directory> [port]
 */
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'

const root = resolve(process.argv[2] ?? 'apps/site/out')
const port = Number(process.argv[3] ?? 3003)

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
}

async function resolveFile(pathname) {
  // Resolve inside the export root and refuse anything that escapes it.
  const safe = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '')
  const target = join(root, safe)
  if (!target.startsWith(root + sep) && target !== root) return null

  try {
    const info = await stat(target)
    if (info.isDirectory()) {
      const index = join(target, 'index.html')
      const indexInfo = await stat(index).catch(() => null)
      return indexInfo ? index : null
    }
    return target
  } catch {
    return null
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`)
  let pathname = url.pathname

  // Match `trailingSlash: true`: a directory URL without the trailing slash
  // redirects, so relative links behave the same locally as on the host. Only
  // redirect when the directory actually exists, otherwise a typo would look
  // like a working link.
  if (!pathname.endsWith('/') && !extname(pathname)) {
    const asDirectory = await resolveFile(`${pathname}/`)
    if (asDirectory) {
      res.writeHead(301, { location: `${pathname}/${url.search}` })
      res.end()
      return
    }
  }

  const file = await resolveFile(pathname)

  if (!file) {
    const notFound = await resolveFile('/404.html')
    if (notFound) {
      const body = await readFile(notFound)
      res.writeHead(404, { 'content-type': TYPES['.html'] })
      res.end(body)
      return
    }
    res.writeHead(404, { 'content-type': 'text/plain' })
    res.end('Not found')
    return
  }

  const body = await readFile(file)
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-store',
  })
  res.end(body)
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${port}`)
})
