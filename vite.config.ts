import { cpSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  build: {
    copyPublicDir: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/three/build/three.core')) return 'three-core';
          if (id.includes('/three/build/')) return 'three';
          if (id.includes('/src/engine/procedural/')) return 'creatures';
        },
      },
    },
  },
  plugins: [
    react(),
    {
      name: 'copy-runtime-assets',
      apply: 'build',
      writeBundle({ dir }) {
        // Keep local Blender exports out of the production build.
        if (!dir) return;
        for (const name of ['inter', 'space-grotesk', 'jetbrains-mono']) {
          cpSync(resolve('node_modules/@fontsource-variable', name, 'LICENSE'),
            resolve(dir, 'licenses', name + '.txt'));
        }
        cpSync('public', dir, {
          recursive: true,
          filter: path => resolve(path) !== resolve('public/models'),
        });
      },
    },
  ],
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
});
