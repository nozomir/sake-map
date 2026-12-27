import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // GitHub Pages はサブパス（/sake-map/）で配信されるため、相対パスで参照する
  base: './',
  plugins: [react()],
})
