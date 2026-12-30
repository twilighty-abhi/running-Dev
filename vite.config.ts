import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { content } from './scripts/content-plugin.ts'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? (process.env.BASE ?? '/running-Dev/') : '/',
  plugins: [content(), react()],
  build: { chunkSizeWarningLimit: 700 },
}))
