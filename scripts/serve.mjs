import { createServer } from 'node:http';
import { readFile, stat, cp } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { generateData, root } from './generate-data.mjs';

const preview = process.argv.includes('--preview');
const directory = preview ? resolve(root, 'dist') : root;
const assetsDirectory = resolve(directory, 'assets');
if (!preview) {
  await generateData();
  await cp(resolve(root, 'data/jobs.json'), resolve(root, 'assets/jobs.json'));
}
const port = Number(process.env.PORT || 4173);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const server = createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(405, { Allow: 'GET, HEAD' });
      response.end('Method not allowed');
      return;
    }
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const file = resolve(directory, relative);
    const isIndex = relative === 'index.html' && file === resolve(directory, 'index.html');
    const isAsset = relative.startsWith('assets/') && file.startsWith(`${assetsDirectory}${sep}`);
    if (!isIndex && !isAsset) {
      response.writeHead(404);
      response.end('Not found');
      return;
    }
    if (!(await stat(file)).isFile()) throw new Error('Not a file');
    const content = await readFile(file);
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(preview ? 'Not found. Run npm run build before previewing.' : 'Not found');
  }
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Set PORT to choose another port.` : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log(`Remote Atlas → http://localhost:${server.address().port}${preview ? ' (production preview)' : ''}`));
