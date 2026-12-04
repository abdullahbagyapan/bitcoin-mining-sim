import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

function resolveBasePath(): string {
  const raw = process.env.VITE_BASE_PATH;
  if (!raw || raw === './') return './';
  const trimmed = raw.replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

export default defineConfig({
  base: resolveBasePath(),
  plugins: [react()],
  worker: {
    format: 'es',
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
