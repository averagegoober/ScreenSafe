import { build } from 'esbuild'
import { cpSync } from 'node:fs'
cpSync('public', 'dist', { recursive: true })
await build({
  entryPoints: [
    'src/content/shadow.ts',
    'src/worker.ts',
    'src/ui.ts',
    'src/content/generic.ts',
    'src/content/adapters/*.ts',
  ],
  loader: { '.css': 'text' },
  bundle: true,
  entryNames: '[name]',
  outdir: 'dist',
  target: 'chrome120',
  minify: true,
})
