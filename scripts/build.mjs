import { cp, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateData, root } from './generate-data.mjs';

const catalog = await generateData();
await mkdir(resolve(root, 'dist'), { recursive: true });
await cp(resolve(root, 'index.html'), resolve(root, 'dist/index.html'));
await cp(resolve(root, 'assets'), resolve(root, 'dist/assets'), { recursive: true });
await cp(resolve(root, 'data/jobs.json'), resolve(root, 'dist/assets/jobs.json'));
await writeFile(resolve(root, 'dist/.nojekyll'), '');
console.log(`Built Remote Atlas with ${catalog.entries.length} resources in dist/.`);
