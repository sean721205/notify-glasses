import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { handleGoogleRequest } from './server/google'

function todayDevPlugin(): Plugin {
  return {
    name: 'today-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? ''
        void (async () => {
          if (await handleGoogleRequest(req, res)) return

          if (url.split('?')[0] === '/widget/manifest.json') {
            const host = req.headers.host ?? 'localhost:5173'
            const manifest = JSON.parse(
              readFileSync(resolve('public/widget/manifest.json'), 'utf8'),
            ) as {
              data: { endpoint: string; request: { url: string } }
            }
            const endpoint = `http://${host}/api/widget`
            manifest.data.endpoint = endpoint
            manifest.data.request.url = endpoint
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify(manifest))
            return
          }

          next()
        })().catch((error: unknown) => {
          res.statusCode = 500
          res.end(error instanceof Error ? error.message : 'server error')
        })
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))
  return {
    base: './',
    plugins: [todayDevPlugin()],
    server: { host: true, port: 5173, strictPort: true },
    build: { target: 'esnext' },
  }
})
