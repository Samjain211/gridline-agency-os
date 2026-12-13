# Deployment
1. Create Supabase project, execute supabase/schema.sql once, disable public signup and create your own authorized user.
2. Copy .env.example to .env.local and set project URL and public anon key. Never use service-role key in frontend.
3. npm install; npm run build; npm run dev.
4. Connect private GitHub repo to Cloudflare Pages, build command npm run build, output dist, configure public VITE variables.
5. Configure n8n on a secured host. Store AI provider credentials in n8n, not frontend. Use authenticated webhooks and verify caller identity. External actions require human approval.
6. Test two accounts for record isolation, login/logout, CRUD and error states before real client use.
No deployment or external service provisioning has been performed.
