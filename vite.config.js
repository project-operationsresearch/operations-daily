import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  base: '/',
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react-router-dom',
      'qrcode',
      'firebase/app',
      'firebase/auth',
      'firebase/firestore',
    ],
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    allowedHosts: true,
    hmr: false,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|react-router|scheduler)/,
            },
            {
              name: 'vendor-firebase-auth',
              test: /node_modules[\\/](firebase[\\/]auth|@firebase[\\/]auth)/,
            },
            {
              name: 'vendor-firebase-firestore',
              test: /node_modules[\\/](firebase[\\/]firestore|@firebase[\\/]firestore)/,
            },
            {
              name: 'vendor-firebase',
              test: /node_modules[\\/](firebase|@firebase)/,
            },
          ],
        },
      },
    },
  },
})
