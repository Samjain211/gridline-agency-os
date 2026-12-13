# Agency OS on Cloudflare Pages

Use only the dedicated Agency OS Pages project on Free. Leave the public portfolio, routes and DNS unchanged. Verify the repository and preview settings before merging. Build with Node 24, npm ci and npm run build, output dist. Set VITE_SUPABASE_URL to the existing Agency OS project URL and VITE_SUPABASE_ANON_KEY to its sb_publishable_ key for each environment. Never use secret or service role keys. Missing settings show a configuration screen.

The existing database already has the details migration. For an empty database apply supabase/schema.sql then the migration. Run supabase/security-test.sql in the SQL editor as administrator with rollback intact. Disable public signup in Auth and provision the owner privately with a password. Check login, CRUD, reload, sign out and isolation in preview before promotion. Check _headers on the served page. Roll back via Pages deployment history if necessary. The additive details column can stay.

AI uses an already available browser LanguageModel, otherwise provides a prompt. No remote provider, workflow executor or automatic outbound actions. Finance uses BDT and calendar entries use Dhaka wall time.