import { Router } from 'express';
import { openApiSpec } from './openapi.js';

export function createDocsRouter(): Router {
  const router = Router();

  router.get('/openapi.json', (_req, res) => {
    res.status(200).json(openApiSpec);
  });

  router.get('/', (_req, res) => {
    const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>CloudVault API Docs</title>
    <style>
      body { font-family: system-ui, sans-serif; max-width: 860px; margin: 2rem auto; padding: 0 1rem; color: #0f172a; }
      code { background: #f1f5f9; padding: 0.15rem 0.35rem; border-radius: 4px; }
      pre { background: #0f172a; color: #f8fafc; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    </style>
  </head>
  <body>
    <h1>CloudVault API Reference</h1>
    <p>OpenAPI 3.1 JSON specification: <a href="/api/docs/openapi.json"><code>/api/docs/openapi.json</code></a></p>
    <pre>${JSON.stringify(openApiSpec, null, 2)}</pre>
  </body>
</html>`;
    res.status(200).type('html').send(html);
  });

  return router;
}

export const docsRouter: Router = createDocsRouter();
