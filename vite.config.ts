import {build} from 'esbuild'
import {defineConfig, type Connect} from 'vite'

// Directory indexes on static hosts use canonical trailing-slash URLs.
const pageDirectories: Connect.NextHandleFunction = (req, res, next) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname !== '/feedback' && url.pathname !== '/thank-you')
    return next()
  res.writeHead(308, {Location: url.pathname + '/' + url.search}).end()
}

export default defineConfig({
  optimizeDeps: {exclude: ['mespeak']},
  plugins: [
    {
      // The published engine contains non-UTF-8 bytes that Rolldown rejects.
      name: 'mespeak-browser-module',
      enforce: 'pre',
      resolveId(id) {
        if (id === 'mespeak') return '\0mespeak-browser'
      },
      async load(id) {
        if (id !== '\0mespeak-browser') return
        const result = await build({entryPoints: ['mespeak'], bundle: true,
          format: 'esm', platform: 'browser', write: false, minify: true})
        return result.outputFiles[0]!.text
      },
    },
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
})
