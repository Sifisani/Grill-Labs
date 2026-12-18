import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  // Set the third parameter to '' to load all env regardless of the `VITE_` prefix.
  const env = loadEnv(mode, (process as any).cwd(), '');

  return {
    plugins: [react()],
    resolve: {
      alias: {
        '@core': path.resolve(__dirname, './src/core'),
        '@ui': path.resolve(__dirname, './src/ui'),
        '@infra': path.resolve(__dirname, './src/infra'),
        '@': path.resolve(__dirname, './src')
      }
    },
    define: {
      // Vital: This replaces 'process.env.API_KEY' in the code with the actual value from your environment (Vercel/Local)
      'process.env.API_KEY': JSON.stringify(env.API_KEY || env.VITE_API_KEY || env.VITE_GOOGLE_GENAI_API_KEY || '')
    },
    server: {
      hmr: false,
    },
    build: {
      outDir: 'dist',
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    }
  };
});
