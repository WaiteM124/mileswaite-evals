# Miles Waite - Evals

Published evaluation methods, results, and known weak spots for Miles Waite's AI projects.

The site is a Vite multi-page app. Layout, header, theme toggle, scroll progress, styles, and the homepage cylinder are the public profile shell from [mileswaite-profile](https://github.com/WaiteM124/mileswaite-profile), which powers ai.mileswaite.net. The cylinder code, animation, and styling match that site. The hero and engineering-context wording match it too. The evals intro and project list follow that block. Selected work, case studies, contact details, and images are not part of this site. The header uses the same classes as that site: the name on the left links home, and Projects and Methodology sit on the right. `a.brand` keeps the name the same colour and weight as the profile brand, without an underline.

This repository does not set a custom domain, CNAME, or deploy target. Nothing here points the site at a host.

## Develop

```bash
npm ci
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

`npm run build` regenerates the HTML, typechecks, and writes the static site to `dist/`.

## Add a project

Adding a page is one markdown file.

1. Create `projects/<slug>.md`.
   - `<slug>` is the URL, `/projects/<slug>/`. Use lowercase letters, numbers, and hyphens.
   - Start with one `# Title`. The top navigation does not list projects. Text before the first colon is the short name used when a related page shares that name.
   - Include these sections, as level-2 headings, in this order:
     - `## What it does`
     - `## How it's tested`
     - `## Results`
     - `## Limitations`
   - The first paragraph under `What it does` is the summary on the home page.
   - Write results as GitHub-flavoured markdown tables. The generator renders them with the existing `agent-table` styles.
2. Run `npm run generate`. `npm run dev` and `npm run build` generate as well.
3. Commit the markdown file and the generated `index.html` and `projects/<slug>/index.html`.

`projects/ap-automation.md` is the current page. Edit that file, then regenerate, to change the AP automation evaluation. Do not hand-edit the generated HTML.

Keep the repository public-safe. Do not add links to private repositories, client names, AWS account IDs, internal or staging hostnames, or secrets.

## Checks

CI confirms the committed HTML matches `npm run generate`, then builds, validates HTML, and checks links. It does not deploy.

## Pages on this site

`projects/rag-platform.md` is the RAG platform evaluation. Edit the markdown, then regenerate. Do not hand-edit the generated HTML.

A project file that does not use the four standard sections is still published. When the title before the colon matches a standard project, the generator lists it beside that project on the home page and as a related link on both pages. `projects/ap-open-model-plan.md` is the open-weight model plan for AP Automation. Its printable file is `public/ap-open-model-plan.pdf`, linked from the plan page. Regenerate the PDF with `node scripts/print-open-model-plan.mjs`. That step uses Playwright against the installed Chrome and is not an npm dependency.

`evaluation-methodology.md` generates `/methodology/` and the "Methodology" item in the top navigation. It is not a project card. The home page hero and cylinder are unchanged by adding pages.
