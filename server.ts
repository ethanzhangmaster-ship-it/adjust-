import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Request Logger
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    next();
  });

  // Manual Proxy for Adjust API
  // We use a manual proxy to avoid configuration issues with http-proxy-middleware
  app.use('/api/adjust', async (req, res) => {
    const targetBase = 'https://automate.adjust.com';
    const targetPath = req.url; // Express strips '/api/adjust', so this is '/reports-service/...'
    
    // Ensure targetPath starts with /
    const normalizedPath = targetPath.startsWith('/') ? targetPath : `/${targetPath}`;
    const targetUrl = `${targetBase}${normalizedPath}`;

    console.log(`[Proxy] Forwarding ${req.method} ${req.originalUrl} to ${targetUrl}`);

    try {
      // Filter headers to avoid host mismatches
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(req.headers)) {
        if (key !== 'host' && key !== 'connection' && key !== 'content-length' && value) {
           headers[key] = Array.isArray(value) ? value.join(',') : value;
        }
      }

      const response = await fetch(targetUrl, {
        method: req.method,
        headers: headers,
        // Body handling can be added here if POST is needed in the future
      });

      console.log(`[Proxy] Response status: ${response.status}`);

      res.status(response.status);
      response.headers.forEach((val, key) => {
         // Forward relevant headers
         if (key !== 'content-encoding' && key !== 'content-length') {
            res.setHeader(key, val);
         }
      });

      const buffer = await response.arrayBuffer();
      res.send(Buffer.from(buffer));

    } catch (error) {
      console.error('[Proxy] Error:', error);
      res.status(500).json({ error: 'Internal Proxy Error', details: String(error) });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    // Dynamic import to avoid 'vite' dependency issues in production
    try {
      const vite = await import('vite');
      const viteServer = await vite.createServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(viteServer.middlewares);
    } catch (e) {
      console.error('Failed to load Vite:', e);
    }
  } else {
    // Serve static files from dist directory
    app.use(express.static(path.join(__dirname, 'dist')));

    // Handle SPA routing: return index.html for all other routes
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
