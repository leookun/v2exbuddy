import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { build } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const distDir = path.join(root, 'dist')

fs.rmSync(distDir, { recursive: true, force: true })
fs.mkdirSync(distDir, { recursive: true })

// 1. Copy static public assets (manifest.json + icons)
fs.cpSync(path.join(root, 'public'), distDir, { recursive: true })

// 2. Build early-cloak.js (IIFE at document_start)
await build({
  configFile: false,
  root,
  publicDir: false,
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: distDir,
    emptyOutDir: false,
    minify: 'esbuild',
    lib: {
      entry: path.join(root, 'src/content/earlyCloak.ts'),
      name: 'V2DBEarlyCloak',
      formats: ['iife'],
      fileName: () => 'early-cloak.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
})

// 3. Build content.js (IIFE at document_idle, Shadow DOM React app + inlined CSS & mascot assets)
await build({
  configFile: false,
  root,
  publicDir: false,
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: distDir,
    emptyOutDir: false,
    minify: 'esbuild',
    assetsInlineLimit: 1024 * 512,
    cssCodeSplit: false,
    lib: {
      entry: path.join(root, 'src/content/index.tsx'),
      name: 'V2DBContent',
      formats: ['iife'],
      fileName: () => 'content.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
})

// 4. Build background.js (MV3 service worker ES module)
await build({
  configFile: false,
  root,
  publicDir: false,
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: distDir,
    emptyOutDir: false,
    minify: 'esbuild',
    lib: {
      entry: path.join(root, 'src/background/index.ts'),
      formats: ['es'],
      fileName: () => 'background.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
})

// 5. Build popup.html + popup bundle
await build({
  configFile: false,
  root,
  base: './',
  publicDir: false,
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    outDir: distDir,
    emptyOutDir: false,
    minify: 'esbuild',
    assetsInlineLimit: 1024 * 512,
    rollupOptions: {
      input: {
        popup: path.join(root, 'popup.html'),
      },
      output: {
        entryFileNames: 'popup.js',
        chunkFileNames: 'popup-[name].js',
        assetFileNames: 'popup-[name][extname]',
      },
    },
  },
})

console.log('\n✅ Built Chrome extension cleanly into:', distDir)
