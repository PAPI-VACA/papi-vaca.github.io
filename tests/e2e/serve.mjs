// Servidor estático mínimo para las pruebas de navegador.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.bin': 'application/octet-stream', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };

export async function startServer(root) {
  root = path.resolve(root.replace(/^\/(?=[A-Za-z]:)/, ''));   // en Windows llega como /C:/...
  const served = [];
  const server = http.createServer(async (req, res) => {
    const clean = decodeURIComponent(req.url.split('?')[0]);
    const rel = clean.endsWith('/') ? clean + 'index.html' : clean;
    const file = path.join(root, rel);
    if (!file.startsWith(path.resolve(root))) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      served.push({ url: rel, bytes: body.length });
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end('no');
    }
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  return { url: `http://127.0.0.1:${port}/`, served, close: () => new Promise((ok) => server.close(ok)) };
}

// Desde la portada, toca CORRER y escoge pista como lo haría el jugador.
export async function correr(page, pista = 'centro') {
  await page.waitForFunction(() => window.__game && window.__game.frames > 2, null, { timeout: 20000 });
  await page.click('[data-act="correr"]');
  await page.click(`[data-act="pista"][data-value="${pista}"]`);
  await page.waitForFunction(() => window.__game.state === 'carrera');
}
