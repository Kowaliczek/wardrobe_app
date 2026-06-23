import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: 5173, host: true },
  build: {
    target: 'es2020',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          // Transformers + model są duże — wydzielamy, żeby reszta się szybko ładowała.
          transformers: ['@huggingface/transformers']
        }
      }
    }
  }
});
