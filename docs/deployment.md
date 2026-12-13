# Agency OS on Cloudflare Workers

The dedicated gridline-agency-os Worker tracks main in Samjain211/gridline-agency-os. Leave portfolio, DNS and routes unchanged. Keep the Free plan. Use Node 24, npm run build and npx wrangler deploy from the repository root. The assets directory is dist. Use npx wrangler deploy --dry-run for local verification. Confirm the production target before merging.

Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY as build variables. Use the existing project URL and public publishable key. The project-specific legacy anon JWT is also accepted. Build fails for missing settings. Never set privileged credentials in frontend variables.

The existing database already has the details migration. For an empty database apply supabase/schema.sql then the migration. Run supabase/security-test.sql in the SQL editor as administrator with rollback intact. Disable public signup in Auth and provision the owner privately with a password. Check login, CRUD, reload, sign out and isolation in preview before promotion. Check _headers on the served page. Roll back via Worker deployment history if necessary. The additive details column can stay.

AI uses an already available browser LanguageModel, otherwise provides a prompt. No remote provider, workflow executor or automatic outbound actions. Finance uses BDT and calendar entries use Dhaka wall time.