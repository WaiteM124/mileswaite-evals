import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked } from 'marked';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const projectsDir = join(root, 'projects');

const SITE_TITLE = 'Miles Waite - Evals';
const INTRO =
  "Published evaluation methods, results, and known weak spots for Miles Waite's AI projects.";
const HERO_TAGLINE =
  'Building governed, evaluation-driven AI systems that reason over live enterprise data and take real actions under auditable human control.';
const ENGINEERING = [
  'Twenty years of enterprise risk architecture and real-time systems now extend into current production AI work.',
  'Floating maxima under opacity is a conceptual stress-testing approach.',
  'Robust systems resist stress. Antifragile systems use evidence from stress and failure to strengthen evaluations, controls, and recovery paths through human engineering. Opacity means incomplete knowledge of future conditions rather than hidden system behaviour.',
];

const REQUIRED_SECTIONS = ['What it does', "How it's tested", 'Results', 'Limitations'];

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23000'/%3E%3Cpath d='M6 24c5-10 15-10 20 0' fill='none' stroke='%23fff' stroke-width='1.5'/%3E%3Cpath d='M8 21c4-8 12-8 16 0' fill='none' stroke='%23ff0000' stroke-width='1.5'/%3E%3Cpath d='M10 18c3-6 9-6 12 0' fill='none' stroke='%2300ff00' stroke-width='1.5'/%3E%3C/svg%3E";

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function plainText(markdown) {
  return markdown
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const METHODOLOGY_SOURCE = 'evaluation-methodology.md';
const METHODOLOGY_HREF = '/methodology/';
const PLAN_PDF = {
  slug: 'ap-open-model-plan',
  href: '/ap-open-model-plan.pdf',
};

export function createMarked({ externalHint }) {
  const instance = new Marked({ gfm: true, async: false });
  instance.use({
    renderer: {
      table(token) {
        const header = token.header
          .map((cell) => `<th scope="col">${this.parser.parseInline(cell.tokens)}</th>`)
          .join('');
        const body = token.rows
          .map((row) => {
            const cells = row
              .map((cell) => `<td>${this.parser.parseInline(cell.tokens)}</td>`)
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('');
        return `<table class="agent-table"><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>\n`;
      },
      link(token) {
        const text = this.parser.parseInline(token.tokens);
        const href = escapeHtml(token.href ?? '');
        const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
        if (!externalHint) return `<a href="${href}"${title}>${text}</a>`;
        const external = /^https?:/i.test(token.href ?? '');
        const extra = external ? ' target="_blank" rel="noopener noreferrer"' : '';
        const hint = external ? '<span class="sr-only"> (opens in a new tab)</span>' : '';
        return `<a class="link" href="${href}"${title}${extra}>${text}${hint}</a>`;
      },
      image(token) {
        const href = escapeHtml(token.href ?? '');
        const alt = escapeHtml(token.text ?? '');
        const title = token.title ? ` title="${escapeHtml(token.title)}"` : '';
        return `<img src="${href}" alt="${alt}"${title} />`;
      },
    },
  });
  return instance;
}

const marked = createMarked({ externalHint: true });

function decodeHtml(value) {
  return value
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");
}

function markdownToVisible(chunk) {
  return chunk
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function visibleText(html) {
  const withoutHints = html.replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '');
  const withAlts = withoutHints.replace(/<img\b([^>]*)>/gi, (_, attrs) => {
    const alt = attrs.match(/\balt="([^"]*)"/i);
    return alt ? ` ${alt[1]} ` : ' ';
  });
  return decodeHtml(withAlts.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

function assertRendered(file, markdown, html) {
  const text = visibleText(html);
  for (const line of markdown.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(trimmed)) continue;
    if (trimmed.startsWith('|')) {
      for (const cell of trimmed.split('|').map((cell) => markdownToVisible(cell)).filter(Boolean)) {
        if (!text.includes(cell)) throw new Error(`${file}: rendered page is missing table cell "${cell}"`);
      }
      continue;
    }
    let chunk = trimmed.replace(/^#+\s+/, '');
    if (chunk.startsWith('- ')) chunk = chunk.slice(2);
    chunk = markdownToVisible(chunk);
    if (chunk && !text.includes(chunk)) throw new Error(`${file}: rendered page is missing "${chunk}"`);
  }
}

function hasSection(markdown, section) {
  return new RegExp(`^## ${section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').test(markdown);
}

function shortLabel(title) {
  const colon = title.indexOf(':');
  return (colon === -1 ? title : title.slice(0, colon)).trim();
}

function firstProseParagraph(markdown) {
  const withoutTitle = markdown.replace(/^# .+(?:\r?\n)+/, '');
  const blocks = withoutTitle.split(/\n\s*\n/).map((block) => block.trim());
  for (const block of blocks) {
    const prose = block
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#') && !line.startsWith('|') && !line.startsWith('- '))
      .join(' ')
      .trim();
    if (!prose || /^\*[^*]+\*$/.test(prose)) continue;
    return prose;
  }
  return '';
}

function kicker(markdown) {
  const match = markdown.match(/^\*([^*]+)\*\s*$/m);
  return match ? match[1].trim() : '';
}

function renderMarkdown(file, markdown) {
  const rendered = marked.parse(markdown);
  if (typeof rendered !== 'string') throw new Error(`${file}: markdown renderer returned a non-string`);
  const html = rendered.trim();
  assertRendered(file, markdown, html);
  return html;
}

function parseProject(filePath) {
  const markdown = readFileSync(filePath, 'utf8');
  const slug = basename(filePath, '.md');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new Error(`${slug}.md: filename must be a lowercase slug (letters, numbers, and hyphens)`);
  }
  const titleLine = markdown.match(/^# (.+)$/m);
  if (!titleLine) throw new Error(`${slug}.md: add a single "# Title" heading`);
  const title = titleLine[1].trim();
  if ((markdown.match(/^# /gm) ?? []).length !== 1) {
    throw new Error(`${slug}.md: use exactly one h1`);
  }
  const looksStandard = ['What it does', "How it's tested", 'Results'].some((section) =>
    hasSection(markdown, section),
  );
  if (looksStandard) {
    for (const section of REQUIRED_SECTIONS) {
      if (!hasSection(markdown, section)) throw new Error(`${slug}.md: missing section "## ${section}"`);
    }
  }
  const standard = looksStandard;
  const paragraph = standard
    ? (markdown.split(/^## What it does$/m)[1] ?? '')
        .split(/\n\s*\n/)
        .map((block) => block.trim())
        .find((block) => block && !block.startsWith('#') && !block.startsWith('|') && !block.startsWith('-'))
    : firstProseParagraph(markdown);
  if (!paragraph) {
    throw new Error(
      standard
        ? `${slug}.md: "## What it does" needs an opening paragraph`
        : `${slug}.md: needs an opening paragraph`,
    );
  }

  const html = renderMarkdown(`${slug}.md`, markdown);
  return { slug, title, summary: plainText(paragraph), html, standard, related: [], parent: null };
}

function canonicalProject(group) {
  return group.find((item) => item.standard) ?? group[0];
}

function linkRelated(projects) {
  const groups = new Map();
  for (const project of projects) {
    project.parent = null;
    project.related = [];
    const label = shortLabel(project.title);
    const group = groups.get(label) ?? [];
    group.push(project);
    groups.set(label, group);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const parent = canonicalProject(group);
    for (const project of group) {
      if (project.slug === parent.slug) {
        project.related = group.filter((item) => item.slug !== parent.slug);
      } else {
        project.parent = parent;
        project.related = group.filter(
          (item) => item.slug !== project.slug && item.slug !== parent.slug,
        );
      }
    }
  }
}

function navLabel(project, projects) {
  const label = shortLabel(project.title);
  const shared = projects.filter((item) => shortLabel(item.title) === label);
  if (shared.length < 2) return label;
  if (project.slug === canonicalProject(shared).slug) return label;
  const colon = project.title.indexOf(':');
  return colon === -1 ? project.title : project.title.slice(colon + 1).trim();
}

function projectAnchor(project, projects) {
  return `<a class="link" href="/projects/${project.slug}/">${escapeHtml(navLabel(project, projects))}</a>`;
}

function insertAfterDateLine(html, block) {
  const match = html.match(/<p><em>[\s\S]*?<\/em><\/p>/);
  if (!match) return null;
  const at = match.index + match[0].length;
  return `${html.slice(0, at)}\n${block}${html.slice(at)}`;
}

function withPageExtras(project, projects) {
  const extras = [];
  if (project.slug === PLAN_PDF.slug) {
    extras.push(
      `<p class="download-pdf"><a class="link" href="${PLAN_PDF.href}">Download PDF</a></p>`,
    );
  }
  const related = [];
  if (project.parent) related.push(projectAnchor(project.parent, projects));
  for (const item of project.related) related.push(projectAnchor(item, projects));
  if (related.length) extras.push(`<p class="related">Related: ${related.join(', ')}</p>`);
  if (!extras.length) return project.html;
  const html = insertAfterDateLine(project.html, extras.join('\n'));
  if (!html) throw new Error(`${project.slug}.md: expected an italic date line`);
  return html;
}

function loadMethodology() {
  const filePath = join(root, METHODOLOGY_SOURCE);
  const markdown = readFileSync(filePath, 'utf8');
  const titleLine = markdown.match(/^# (.+)$/m);
  if (!titleLine) throw new Error(`${METHODOLOGY_SOURCE}: add a single "# Title" heading`);
  const title = titleLine[1].trim();
  if ((markdown.match(/^# /gm) ?? []).length !== 1) {
    throw new Error(`${METHODOLOGY_SOURCE}: use exactly one h1`);
  }
  const description = kicker(markdown) || plainText(firstProseParagraph(markdown));
  if (!description) throw new Error(`${METHODOLOGY_SOURCE}: needs an opening paragraph`);
  return {
    title,
    description,
    html: renderMarkdown(METHODOLOGY_SOURCE, markdown),
  };
}

function loadProjects() {
  mkdirSync(projectsDir, { recursive: true });
  return readdirSync(projectsDir)
    .filter((name) => name.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b))
    .map((name) => parseProject(join(projectsDir, name)));
}

function removeStale(slugs) {
  for (const entry of readdirSync(projectsDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || slugs.has(entry.name)) continue;
    const dir = join(projectsDir, entry.name);
    rmSync(join(dir, 'index.html'), { force: true });
    if (readdirSync(dir).length === 0) rmSync(dir, { recursive: true, force: true });
  }
}

function head({ title, description, ogType }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <meta
      name="description"
      content="${escapeHtml(description)}"
    />
    <meta name="author" content="Miles Waite" />
    <meta name="theme-color" content="#f3f2ee" />
    <script>
      (function () {
        var theme = 'light';
        try {
          var stored = localStorage.getItem('miles-theme');
          theme =
            stored === 'light' || stored === 'dark'
              ? stored
              : matchMedia('(prefers-color-scheme: dark)').matches
                ? 'dark'
                : 'light';
        } catch (e) {}
        document.documentElement.dataset.theme = theme;
        document.documentElement.dataset.headerInk = Math.random() < 0.5 ? 'red' : 'green';
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', theme === 'dark' ? '#141413' : '#f3f2ee');
      })();
    </script>
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta
      property="og:description"
      content="${escapeHtml(description)}"
    />
    <meta property="og:type" content="${ogType}" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta
      name="twitter:description"
      content="${escapeHtml(description)}"
    />
    <link
      rel="icon"
      href="${FAVICON}"
    />
    <link rel="stylesheet" href="/src/style.css" />
  </head>`;
}

function themeButton() {
  return `    <button class="theme-toggle" type="button" data-theme-toggle aria-label="Switch to dark theme">D</button>
    <script>
      (function () {
        var button = document.querySelector('[data-theme-toggle]');
        var dark = document.documentElement.dataset.theme === 'dark';
        button.textContent = dark ? 'L' : 'D';
        button.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
      })();
    </script>`;
}

function siteHeader(current) {
  const projectsCurrent = current === 'home' ? ' aria-current="page"' : '';
  const methodologyCurrent = current === 'methodology' ? ' aria-current="page"' : '';
  return `      <header class="site-header">
        <a class="brand" href="/">Miles Waite</a>
        <nav class="site-nav" aria-label="Primary">
          <a class="link" href="/#projects"${projectsCurrent}>Projects</a>
          <a class="link" href="${METHODOLOGY_HREF}"${methodologyCurrent}>Methodology</a>
        </nav>
      </header>`;
}

function documentPage({
  title,
  description,
  ogType,
  shellClass,
  current,
  main,
  script = '/src/case-study.ts',
}) {
  return `<!-- Generated by scripts/generate-pages.mjs. Do not edit by hand. -->
${head({ title, description, ogType })}
  <body>
${themeButton()}
    <div class="${shellClass}">
${siteHeader(current)}
      <main>
${main}
      </main>
    </div>
    <script type="module" src="${script}"></script>
  </body>
</html>
`;
}

function homePage(projects) {
  const items = projects
    .map(
      (project) => `          <article class="work-item">
            <h3>${escapeHtml(project.title)}</h3>
            <p class="summary">${escapeHtml(project.summary)}</p>
            <a class="link" href="/projects/${project.slug}/">Read the evaluation</a>
          </article>`,
    )
    .join('\n');
  const engineering = ENGINEERING.map((paragraph) => `            <p>${escapeHtml(paragraph)}</p>`).join('\n');
  const main = `        <section class="hero" aria-labelledby="hero-name">
          <div class="hero-visual" data-hero="" aria-hidden="true"></div>
          <h1 id="hero-name">Miles Waite</h1>
          <p class="role">Principal AI Engineer &amp; Systems Architect</p>
          <p class="affiliation">Director, <a href="https://setecai.co.uk" target="_blank" rel="noopener noreferrer">Setec AI Ltd<span class="sr-only"> (opens in a new tab)</span></a></p>
          <p class="intro">${escapeHtml(HERO_TAGLINE)}</p>
          <a class="link cta" href="https://ai.mileswaite.net/#work" target="_blank" rel="noopener noreferrer">View selected work<span class="sr-only"> (opens in a new tab)</span></a>
        </section>
        <section class="section" id="engineering" aria-labelledby="engineering-heading">
          <h2 id="engineering-heading">Engineering context</h2>
          <div class="engineering-copy">
${engineering}
          </div>
        </section>
        <section class="section" aria-label="Evals">
          <div class="engineering-copy">
            <p>${escapeHtml(INTRO)}</p>
          </div>
        </section>
        <section class="section" id="projects" aria-labelledby="projects-heading">
          <h2 id="projects-heading">Projects</h2>
          <div class="work-list">
${items}
          </div>
        </section>`;
  return documentPage({
    title: SITE_TITLE,
    description: INTRO,
    ogType: 'website',
    shellClass: 'shell',
    current: 'home',
    main,
    script: '/src/home.ts',
  });
}

function projectPage(project, projects) {
  const title = `${project.title} — ${SITE_TITLE}`;
  const main = `        <p class="return">
          <a class="link" href="/#projects">Back to projects</a>
        </p>
        <article class="article">
${withPageExtras(project, projects)}
          <p class="closing-link">
            <a class="link" href="/#projects">Back to projects</a>
          </p>
        </article>`;
  return documentPage({
    title,
    description: project.summary,
    ogType: 'article',
    shellClass: 'shell article-shell',
    current: project.slug,
    main,
  });
}

function methodologyPage(methodology) {
  const title = `${methodology.title} — ${SITE_TITLE}`;
  const main = `        <p class="return">
          <a class="link" href="/">Home</a>
        </p>
        <article class="article">
${methodology.html}
          <p class="closing-link">
            <a class="link" href="/">Home</a>
          </p>
        </article>`;
  return documentPage({
    title,
    description: methodology.description,
    ogType: 'article',
    shellClass: 'shell article-shell',
    current: 'methodology',
    main,
  });
}

function generatePages() {
  const projects = loadProjects();
  linkRelated(projects);
  const methodology = loadMethodology();
  removeStale(new Set(projects.map((project) => project.slug)));
  writeFileSync(join(root, 'index.html'), homePage(projects));
  for (const project of projects) {
    const dir = join(projectsDir, project.slug);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), projectPage(project, projects));
  }
  const methodologyDir = join(root, 'methodology');
  mkdirSync(methodologyDir, { recursive: true });
  writeFileSync(join(methodologyDir, 'index.html'), methodologyPage(methodology));
  console.log(
    `Generated home, ${projects.length} project page${projects.length === 1 ? '' : 's'}, and methodology.`,
  );
}

const isDirect = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirect) {
  try {
    generatePages();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
