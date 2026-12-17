import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5180,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        configure: proxy => proxy.on('proxyReq', proxyReq => proxyReq.removeHeader('origin'))
      }
    }
  }
});
