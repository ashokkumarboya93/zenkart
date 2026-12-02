import { mkdir, readdir, readFile } from 'node:fs/promises'
import { extname, relative } from 'node:path'
import { build } from 'esbuild'

// Embed Vite's browser files so Sites can deploy a single Worker entry point.
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}
const directory = '.zenkart-build'
const files = (await readdir(directory, { recursive: true, withFileTypes: true })).filter((file) => file.isFile())
const assets = await Promise.all(files.map(async ({ name, parentPath }) => {
  const path = parentPath + '/' + name
  const type = types[extname(name)] ?? 'application/octet-stream'
  return ['/' + relative(directory, path).replaceAll('\\', '/'), [type, (await readFile(path)).toString('base64')]]
}))

await mkdir('dist/server', { recursive: true })
await build({
  entryPoints: ['worker/index.js'],
  outfile: 'dist/server/index.js',
  format: 'esm',
  platform: 'browser',
  conditions: ['worker'],
  bundle: true,
  minify: true,
  plugins: [{
    name: 'zenkart-assets',
    setup(builder) {
      builder.onResolve({ filter: /^\.\/assets\.js$/ }, () => ({ path: 'assets', namespace: 'zenkart' }))
      builder.onLoad({ filter: /.*/, namespace: 'zenkart' }, () => ({
        contents: 'export const assets = new Map(' + JSON.stringify(assets) + ');',
      }))
    },
  }],
})
