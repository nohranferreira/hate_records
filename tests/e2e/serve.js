// Servidor local de teste: serve o site como a Vercel serve (mesmos cabeçalhos do vercel.json e as mesmas
// pastas escondidas do .vercelignore) e expõe tests/fixtures em /__fixtures__/.
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
  '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};
// o que a Vercel não publica (.vercelignore) ou que nunca deve ser servido
const ESCONDIDOS = [/^\/(supabase|tests|docs|api)(\/|$)/, /^\/\.(git|superpowers|vercel)(\/|$)/, /^\/node_modules(\/|$)/];

function regrasDeCabecalho(root) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  return cfg.headers.map((r) => ({
    re: new RegExp('^' + r.source + '$'),
    headers: r.headers.map((h) => ({
      key: h.key,
      // upgrade-insecure-requests quebraria o teste local (http)
      value: h.key === 'Content-Security-Policy' ? h.value.replace('; upgrade-insecure-requests', '') : h.value,
    })),
  }));
}

async function startServer(opts = {}) {
  const root = opts.root || RAIZ;
  const regras = regrasDeCabecalho(root);
  const fixtures = path.join(root, 'tests', 'fixtures');

  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    let arquivo;
    if (p.startsWith('/__fixtures__/')) arquivo = path.join(fixtures, p.slice('/__fixtures__/'.length));
    else if (ESCONDIDOS.some((re) => re.test(p))) arquivo = null;
    else arquivo = path.join(root, p);

    const base = p.startsWith('/__fixtures__/') ? fixtures : root;
    if (!arquivo || !arquivo.startsWith(path.normalize(base)) || !fs.existsSync(arquivo) || fs.statSync(arquivo).isDirectory()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('404');
    }
    const h = { 'Content-Type': MIME[path.extname(arquivo).toLowerCase()] || 'application/octet-stream' };
    for (const r of regras) if (r.re.test(p)) for (const x of r.headers) h[x.key] = x.value;
    res.writeHead(200, h);
    fs.createReadStream(arquivo).pipe(res);
  });

  await new Promise((ok) => server.listen(opts.port || 0, '127.0.0.1', ok));
  const url = `http://127.0.0.1:${server.address().port}`;
  return { url, close: () => new Promise((ok) => server.close(ok)) };
}

module.exports = { startServer, RAIZ };
