const http = require('http');

const GROQ_KEY = process.env.GROQ_API_KEY || 'PEGA_TU_KEY_AQUI';
const PORT = process.env.PORT || 3000;

const ORIGENES_PERMITIDOS = [
  'https://am4741587-cell.github.io',
  'https://paisdossier.netlify.app',
  'https://cryptodominicana.netlify.app'
];

function setCORS(req, res) {
  const origin = req.headers.origin;
  if (ORIGENES_PERMITIDOS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

const server = http.createServer((req, res) => {
  setCORS(req, res);

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, {'Content-Type': 'text/plain'});
    res.end('Proxy activo');
    return;
  }

  if (req.method === 'POST' && req.url === '/api/consulta') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body);
        const prompt = parsed.prompt;
        const conBusqueda = parsed.conBusqueda;
        if (!prompt || typeof prompt !== 'string') {
          res.writeHead(400, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({ error: 'Falta el campo prompt' }));
          return;
        }

        const modelo = conBusqueda ? 'groq/compound' : 'llama-3.3-70b-versatile';

        const respuestaGroq = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + GROQ_KEY
          },
          body: JSON.stringify({
            model: modelo,
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.2
          })
        });

        const data = await respuestaGroq.json();

        if (data.error) {
          res.writeHead(502, {'Content-Type': 'application/json'});
          res.end(JSON.stringify({ error: data.error.message || 'Error de Groq' }));
          return;
        }

        res.writeHead(200, {'Content-Type': 'application/json'});
        res.end(JSON.stringify({ contenido: data.choices[0].message.content }));

      } catch (e) {
        res.writeHead(500, {'Content-Type': 'application/json'});
        res.end(JSON.stringify({ error: 'Error interno: ' + e.message }));
      }
    });
    return;
  }

  res.writeHead(404, {'Content-Type': 'application/json'});
  res.end(JSON.stringify({ error: 'Ruta no encontrada' }));
});

server.listen(PORT, function() {
  console.log('Proxy escuchando en puerto ' + PORT);
});
