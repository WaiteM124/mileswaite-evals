## Summary

<!-- What changed and why. State assumptions and out-of-scope items. -->

## Checklist

- [ ] **Content** — project pages come from `projects/*.md` and keep the four sections (What it does, How it's tested, Results, Limitations)
- [ ] **Public repo** — no links to private repositories, client names, AWS account IDs, internal or staging hostnames, or secrets
- [ ] **No deploy changes** — no custom domain, CNAME, or hosting config
- [ ] **Accessibility** — headings, focus styles, control labels/hit targets, and reduced-motion behaviour preserved on touched pages
- [ ] **Generated HTML** — `npm run generate` leaves no diff against the committed pages
- [ ] **Docs updated** — `README.md` updated if the workflow for adding a project changed

## Test plan

<!-- Commands run locally (e.g. npm run build), or "rely on CI". -->
