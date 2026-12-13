# Live Operations

Eight roles share five ChatGPT task schedules. Manager and Client Servicing check hourly. Lead Hunter and Research Analyst check every two hours. Creative Strategist joins Research at 10:30 and 16:30 Dhaka. Sales and Operations check every three hours. Growth Advisor checks at 19:00. Schedules are external to the repository and must have access to Supabase. The advisor and worker checks use the connected account's available capacity.

The dashboard loads owner-scoped job updates from Supabase Realtime, with a 30-second visible-tab fallback. It shows the last 250 changed jobs. A paused role skips new claims. A pause cannot revoke actions already in progress. Pause a schedule in ChatGPT to stop the shared trigger itself. Discovery also has a separate switch under Automations.

Workers claim one queued assignment or perform their role check using gridline_start. A temporary failure gets one retry. Running jobs without updates for 45 minutes are flagged and become Blocked on the next claim. Inspect results before resubmitting. If the scheduler cannot connect to the database it cannot record the failure here. Check task history in ChatGPT.

The browser can enqueue, cancel queued work and pause roles. It cannot set a completed result. Outbound sends, payments, publication, quotes and final commitments remain under owner control. No service credentials belong in the client.

The staff migration expects one confirmed owner. Run test-staff.sql only in an isolated test project with idle queues. It rolls back.
