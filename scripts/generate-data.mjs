import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { parseCatalog } from './catalog.mjs';

export const root = resolve(fileURLToPath(new URL('../', import.meta.url)));

export async function generateData() {
  const markdown = await readFile(resolve(root, 'README.md'), 'utf8');
  const entries = parseCatalog(markdown);
  if (!entries.some((entry) => entry.type === 'board')) {
    throw new Error('No job boards found in README.md. Check the source headings before building.');
  }
  const catalog = {
    source: 'https://github.com/lukasz-madon/awesome-remote-job',
    entries,
  };
  await mkdir(resolve(root, 'assets'), { recursive: true });
  await writeFile(resolve(root, 'assets/catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`);
  return catalog;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const catalog = await generateData();
  console.log(`Generated ${catalog.entries.length} resources from README.md.`);
}
