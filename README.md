# NEXUS

NEXUS is a mobile-first collaboration workspace.

## Current state
- Vite + React + TypeScript frontend
- Interactive local UI prototype
- Supabase client scaffold added
- Initial database schema with row-level security in `supabase/schema.sql`

## Supabase setup
1. Activate and select the Supabase project intended for NEXUS.
2. Review and apply `supabase/schema.sql` in that project's SQL Editor.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the deployment environment.
4. Never put a Supabase secret/service-role key in browser code.

Authentication and live database operations are not yet wired into the UI. The schema must be reviewed and applied to the selected project before connecting the app.

## GitHub Pages deployment
This site is built with the `Deploy NEXUS to GitHub Pages` workflow. GitHub Pages source must be set to **GitHub Actions** so the generated `dist/` artifact is published instead of the repository source files.


## MineFun Wiki
- Separate community wiki entry: `wiki/index.html`
- Public site path: `https://ybynby0-code.github.io/NEXUS-/wiki/`
- Wiki data, authentication, revision history, and image storage use the existing Supabase project `Ghgg`.
