import {defineConfig, type Connect} from 'vite'

// Directory indexes on static hosts use canonical trailing-slash URLs.
const pageDirectories: Connect.NextHandleFunction = (req, res, next) => {
  const url = new URL(req.url ?? '/', 'http://localhost')
  if (url.pathname !== '/feedback' && url.pathname !== '/thank-you')
    return next()
  res.writeHead(308, {Location: url.pathname + '/' + url.search}).end()
}

export default defineConfig({
  plugins: [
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
