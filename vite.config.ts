import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));

function generatePages(): void {
  const result = spawnSync(process.execPath, [resolve(root, 'scripts/generate-pages.mjs')], {
    cwd: root,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error('Page generation failed');
  }
}

generatePages();

function inputs(): Record<string, string> {
  const pages: Record<string, string> = {
    main: resolve(root, 'index.html'),
  };
  const methodology = resolve(root, 'methodology/index.html');
  if (existsSync(methodology)) pages.methodology = methodology;
  const dir = resolve(root, 'projects');
  if (!existsSync(dir)) return pages;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const html = resolve(dir, entry.name, 'index.html');
    if (existsSync(html)) pages[entry.name] = html;
  }
  return pages;
}

function watchProjects(): Plugin {
  return {
    name: 'watch-eval-projects',
    configureServer(server) {
      let ready = false;
      server.httpServer?.once('listening', () => {
        ready = true;
      });
      server.watcher.add(resolve(root, 'projects'));
      server.watcher.add(resolve(root, 'evaluation-methodology.md'));
      const regen = (file: string) => {
        if (!ready || !file.endsWith('.md')) return;
        generatePages();
        server.ws.send({ type: 'full-reload' });
      };
      server.watcher.on('add', regen);
      server.watcher.on('change', regen);
      server.watcher.on('unlink', regen);
    },
  };
}

export default defineConfig({
  appType: 'mpa',
  plugins: [watchProjects()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: inputs(),
    },
  },
});
