# Gridline Cloud Discovery Worker

Live database configuration (27 Dec 2026): isolated owner-scoped candidate and run tables; PostgreSQL cron calls `gridline_cloud.refresh()` hourly at minute 15. The first manual execution completed successfully (31 feed entries scanned, 1 candidate added). An actual scheduled execution has not yet been verified.

Source: [We Work Remotely design RSS](https://weworkremotely.com/categories/remote-design-jobs.rss). Store listing titles and source links only. Current filter includes recent worldwide-eligible design contracts, not verified clients. Country, decision-maker, budget and creative gaps require separate research. Score is a provisional rule-based indicator, not an AI audit. No LinkedIn, Instagram, Facebook, email or posting API is called.

Owner-only RLS; authenticated owners can review status, notes and follow-up dates. No anonymous reads or public worker execution. Existing records, existing scheduler, public website and app frontend are unchanged.

The SQL snapshots here document the two already applied database migrations and should not be automatically replayed against the live database. For a new configured environment, review privileges and apply in order. To enable the schedule after a verified test:
```sql
select cron.schedule('gridline-cloud-discovery-hourly','15 * * * *','select gridline_cloud.refresh();');
```
Monitor `public.gridline_cloud_runs` and `cron.job_run_details`. Pause only this job with:
```sql
select cron.unschedule('gridline-cloud-discovery-hourly');
```
The authenticated Agency OS now includes a Cloud Discovery page with recorded run totals, source-linked candidates, provisional scores, review status, notes, follow-up dates and 30-second refresh while visible. The 10 PM LinkedIn task is configured to read discovery results as supplementary unverified signals. Next: verify production deployment, add more permitted public buying-signal feeds and deduplicate across social research. Never auto-send outreach.