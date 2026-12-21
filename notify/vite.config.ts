import { defineConfig, type Plugin } from 'vite'
import { handleNotifyRequest } from './server/http'

function notifyDevPlugin(): Plugin {
  return {
    name: 'notify-dev',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url ?? ''
        void (async () => {
          const port = server.config.server.port ?? 5175
          if (await handleNotifyRequest(req, res, port)) return

          next()
        })().catch((error: unknown) => {
          res.statusCode = 500
          res.end(error instanceof Error ? error.message : 'server error')
        })
      })
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [notifyDevPlugin()],
  server: { host: true, port: 5175, strictPort: true },
  build: { target: 'esnext' },
})
