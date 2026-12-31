import { build } from 'esbuild';
import { mkdir, copyFile } from 'node:fs/promises';
await mkdir('dist/main',{recursive:true});
await build({entryPoints:['electron/main.ts'],bundle:true,platform:'node',format:'esm',target:'node24',outfile:'dist/main/index.js',external:['electron','node:*'],sourcemap:true});
await copyFile('electron/preload.cjs','dist/main/preload.cjs');
