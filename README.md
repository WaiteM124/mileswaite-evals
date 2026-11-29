# Miles Waite - Evals

Published evaluation methods, results, and known weak spots for Miles Waite's AI projects.

The site is a Vite multi-page app. Layout, header, theme toggle, scroll progress, styles, and the homepage cylinder are the public profile shell from [mileswaite-profile](https://github.com/WaiteM124/mileswaite-profile), which powers ai.mileswaite.net. The cylinder code, animation, and styling match that site. The hero and engineering-context wording match it too. The evals intro and project list follow that block. Selected work, case studies, contact details, and images are not part of this site. `src/style.css` is unchanged.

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
   - Start with one `# Title`. The navigation label is the title before the first colon, or the whole title when there is no colon.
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
