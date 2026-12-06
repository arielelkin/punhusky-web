import {readFile} from 'node:fs/promises'
import {defineConfig, type Connect} from 'vite'

// meSpeak distributes its generated engine as Latin-1.
const decodeEngine = {
  name: 'mespeak-source-encoding',
  load(id: string) {
    if (id.endsWith('/mespeak/src/ESpeak.js')) return readFile(id, 'latin1')
  },
}
// Directory indexes on static hosts use canonical trailing-slash URLs.
const pageDirectories: Connect.NextHandleFunction = (req, res, next) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname !== '/feedback' && url.pathname !== '/thank-you')
    return next()
  res.writeHead(308, {Location: url.pathname + '/' + url.search}).end()
}

export default defineConfig({
  plugins: [
    decodeEngine,
    {
      name: 'page-directories',
      configureServer(server) {
        server.middlewares.use(pageDirectories)
      },
      configurePreviewServer(server) {
        server.middlewares.use(pageDirectories)
      },
    },
  ],
  build: {
    rollupOptions: {
      input: ['index.html', 'feedback/index.html', 'thank-you/index.html'],
    },
  },
  worker: {plugins: () => [decodeEngine]},
  optimizeDeps: {rolldownOptions: {plugins: [decodeEngine]}},
})
