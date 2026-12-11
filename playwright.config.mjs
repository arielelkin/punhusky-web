import {defineConfig, devices} from '@playwright/test'

const deployedURL = process.env.PUNHUSKY_TEST_URL

export default defineConfig({
  fullyParallel: true,
  workers: 4,
  testDir: './tests/browser',
  timeout: 60000,
  expect: {timeout: 20000},
  use: {baseURL: deployedURL || 'http://127.0.0.1:15473', trace: 'retain-on-failure'},
  projects: [
    {name: 'chromium', use: devices['Desktop Chrome']},
    {name: 'mobile-webkit', use: devices['iPhone 11 Pro']},
  ],
  webServer: deployedURL ? undefined : {
    command: (process.env.CI ? '' : 'npx vite build --base=./ --outDir dist/site && ') +
      'npx vite preview --outDir dist/site --host 127.0.0.1 --port 15473 --strictPort',
    url: 'http://127.0.0.1:15473',
  },
})
