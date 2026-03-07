import { defineConfig } from 'vite';

export default defineConfig({
    base: './', // Serve assets relative to index.html
    build: {
        outDir: 'dist',
    }
});
