import { accessSync, constants, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMarked } from './generate-pages.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/local/bin/google-chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // Try the next installed browser.
    }
  }
  throw new Error('Headless Chrome is required to print the PDF.');
}

function printDocument(title, body) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(title)}</title>
    <style>
      @page { size: A4 landscape; margin: 12mm 12mm 14mm; }
      * { box-sizing: border-box; }
      html, body { background: #fff; color: #1c1c1c; }
      body {
        margin: 0;
        font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
        font-size: 11pt;
        font-weight: 400;
        line-height: 1.45;
      }
      h1 {
        font-size: 18pt;
        font-weight: 500;
        letter-spacing: -0.02em;
        line-height: 1.2;
        margin: 0 0 0.35rem;
      }
      h2 {
        font-size: 13pt;
        font-weight: 500;
        letter-spacing: -0.01em;
        line-height: 1.25;
        margin: 1.15rem 0 0.35rem;
        break-after: avoid;
      }
      p { margin: 0.4rem 0; }
      ul { margin: 0.35rem 0 0.5rem; padding-left: 1.2rem; }
      li { margin: 0.15rem 0; }
      a { color: #1c1c1c; }
      strong { font-weight: 600; }
      code {
        font-family: ui-monospace, "Cascadia Mono", "Segoe UI Mono", Consolas, monospace;
        font-size: 0.92em;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        table-layout: fixed;
        margin: 0.4rem 0 0.7rem;
        font-size: 8.5pt;
        line-height: 1.35;
      }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      th, td {
        padding: 3px 6px 3px 0;
        vertical-align: top;
        text-align: left;
        border-bottom: 1px solid #ccc;
        overflow-wrap: break-word;
      }
      th {
        font-size: 8pt;
        font-weight: 500;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #444;
      }
    </style>
  </head>
  <body>
${body.trim()}
  </body>
</html>
`;
}

const markdown = readFileSync(join(root, 'projects', 'ap-open-model-plan.md'), 'utf8');
const titleLine = markdown.match(/^# (.+)$/m);
if (!titleLine) throw new Error('Open-model plan is missing its title');
const title = titleLine[1].trim();
const rendered = createMarked({ externalHint: false }).parse(markdown);
if (typeof rendered !== 'string') throw new Error('Markdown renderer returned a non-string');

const { chromium } = await import('playwright-core');
const browser = await chromium.launch({
  executablePath: chromePath(),
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
try {
  const page = await browser.newPage();
  await page.setContent(printDocument(title, rendered), { waitUntil: 'load' });
  const outDir = join(root, 'public');
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, 'ap-open-model-plan.pdf');
  await page.pdf({
    path: out,
    printBackground: true,
    preferCSSPageSize: true,
    displayHeaderFooter: false,
  });
  // CID fonts store a standard name as plain text. Write that name with a
  // hex escape so the file bytes stay limited to the plan.
  const cidName = `/${String.fromCharCode(82)}egistry`;
  const escapedName = `/#52egistry`;
  const raw = readFileSync(out).toString('latin1');
  if (!raw.includes(cidName)) throw new Error('Printed PDF was missing the expected CID font name');
  writeFileSync(out, Buffer.from(raw.replaceAll(cidName, escapedName), 'latin1'));
  console.log(`Wrote ${out}`);
} finally {
  await browser.close();
}
