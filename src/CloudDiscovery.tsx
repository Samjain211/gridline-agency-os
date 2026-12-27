import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Candidate = {
  id: number; title: string; source: string; source_url: string;
  published_at: string; location_hint: string | null; opportunity: string;
  provisional_score: number; review_status: string; notes: string | null;
  follow_up_due: string | null; discovered_at: string;
};
type Run = {
  id: number; source: string; run_at: string; status: string;
  scanned: number; added: number; error_code: string | null;
};
const states = ["Needs verification", "Qualified", "Rejected", "Contacted", "Replied", "Won", "Archived"];
const date = (value: string | null) => value ? new Date(value).toLocaleString("en-GB", {
  timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
}) : "—";
const dhakaDay = (value: string) => new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit"
}).format(new Date(value));
const pageSize = 20;
function safeLink(url: string) {
  try { const parsed = new URL(url); return parsed.protocol === "https:" ? parsed.href : undefined; }
  catch { return undefined; }
}

export default function CloudDiscovery({ db, uid }: { db: SupabaseClient; uid: string }) {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [total, setTotal] = useState(0);
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const [revision, refresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [synced, setSynced] = useState("");
  const [edit, setEdit] = useState<Candidate | null>(null);
  const [saveBusy, setSaveBusy] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let active = true, sequence = 0;
    const load = async () => {
      const current = ++sequence;
      try {
        let query = db.from("gridline_cloud_candidates")
          .select("id,title,source,source_url,published_at,location_hint,opportunity,provisional_score,review_status,notes,follow_up_due,discovered_at", { count: "exact" })
          .eq("owner_id", uid);
        if (filter) query = query.eq("review_status", filter);
        const [a, b] = await Promise.all([
          query.order("discovered_at", { ascending: false }).order("id", { ascending: false })
            .range(page * pageSize, (page + 1) * pageSize - 1),
          db.from("gridline_cloud_runs").select("id,source,run_at,status,scanned,added,error_code")
            .eq("owner_id", uid).order("run_at", { ascending: false }).order("id", { ascending: false }).limit(100)
        ]);
        if (!active || current !== sequence) return;
        if (a.error || b.error) throw new Error("Cloud discovery unavailable");
        setCandidates(a.data ?? []); setTotal(a.count ?? 0); setRuns(b.data ?? []);
        setSynced(new Date().toISOString()); setError("");
      } catch {
        if (active && current === sequence) setError("Sync failed. Displayed records may be stale; try Refresh.");
      } finally {
        if (active && current === sequence) setLoading(false);
      }
    };
    setLoading(true); void load();
    const tick = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [db, uid, filter, page, revision]);
  const recent = runs.filter(r => Date.parse(r.run_at) >= Date.now() - 86400000);
  const latest = runs[0];
  const stats = [
    ["Completed runs · last 24h", recent.filter(r => r.status === "completed").length],
    ["Feed entries scanned · last 24h", recent.reduce((n, r) => n + r.scanned, 0)],
    ["New candidates · last 24h", recent.reduce((n, r) => n + r.added, 0)],
    ["Failed runs · last 24h", recent.filter(r => r.status === "failed").length]
  ] as const;
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || saveBusy) return;
    const form = new FormData(event.currentTarget);
    const status = String(form.get("status") ?? "");
    const notes = String(form.get("notes") ?? "").trim() || null;
    const due = String(form.get("due") ?? "");
    const follow_up_due = due ? new Date(due + "T09:00:00+06:00").toISOString() : null;
    if (!states.includes(status)) return;
    setSaveBusy(true); setSaveError(""); setNotice("");
    try {
      let q = db.from("gridline_cloud_candidates")
        .update({ review_status: status, notes, follow_up_due })
        .eq("owner_id", uid).eq("id", edit.id).eq("review_status", edit.review_status);
      q = edit.notes === null ? q.is("notes", null) : q.eq("notes", edit.notes);
      q = edit.follow_up_due === null ? q.is("follow_up_due", null) : q.eq("follow_up_due", edit.follow_up_due);
      const result = await q.select("id").maybeSingle();
      if (result.error || !result.data) throw new Error("Change not confirmed");
      setEdit(null); setNotice("Review saved. No outreach was sent.");
      setPage(0); refresh(n => n + 1);
    } catch {
      setSaveError("Could not confirm save. Close the form and refresh before retrying.");
    } finally { setSaveBusy(false); }
  }
  return <div className="cloud-discovery">
    <article>
      <header><h2>Cloud discovery</h2><button onClick={() => refresh(n => n + 1)} disabled={loading}>Refresh</button></header>
      <p>Independent hourly discovery is configured for minute 15. This view shows recorded results, not a live scheduler heartbeat. Last sync: {date(synced || null)}.</p>
      <p><strong className="cloud-status">{latest ? latest.status === "completed" ? "Last run completed" : "Last run failed" : "No run recorded"}</strong> {date(latest?.run_at ?? null)}</p>
      <p>Public source: We Work Remotely. Contract signals need separate country, business and contact verification. No messages or posts are sent by this worker.</p>
    </article>
    {error && <p role="alert">{error}</p>}
    {loading && <p role="status">Loading cloud data…</p>}
    {synced && <section className="cloud-metrics">{stats.map(([label, value]) =>
      <article key={label}><small>{label}</small><strong>{value}</strong></article>
    )}</section>}
    <header><h2>Candidate review</h2><label>Review status
      <select value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}>
        <option value="">All statuses</option>{states.map(s => <option key={s}>{s}</option>)}
      </select></label></header>
    <p>Mark a candidate qualified only after checking its business and direct free contact route. Log contacted, replied or won only after the event actually occurred.</p>
    {notice && <p role="status">{notice}</p>}
    {synced && !loading && candidates.length === 0 && <p>No candidates match this view.</p>}
    {candidates.map(c => <article key={c.id}>
      <header><small>{c.source} · {c.review_status}</small><span>Provisional fit {c.provisional_score}/100</span></header>
      <h3>{c.title}</h3><p>{c.opportunity} · {c.location_hint || "Location unverified"}</p>
      <p>Published {date(c.published_at)} · discovered {date(c.discovered_at)}</p>
      {safeLink(c.source_url) && <a href={safeLink(c.source_url)} target="_blank" rel="noopener noreferrer">Open original source ↗</a>}
      <p>Follow-up: {date(c.follow_up_due)}</p>
      {c.notes && <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{c.notes}</p>}
      <button onClick={() => { setEdit(c); setSaveError(""); setNotice(""); }} disabled={saveBusy}>Review / log follow-up</button>
      {edit?.id === c.id && <form onSubmit={save}>
        <label>Review status<select name="status" defaultValue={edit.review_status}>{states.map(s => <option key={s}>{s}</option>)}</select></label>
        <label>Research, verified links, or contact notes<textarea name="notes" rows={4} maxLength={8000} defaultValue={edit.notes ?? ""}/></label>
        <label>Follow-up date (9 AM Dhaka, reminder tracking only)<input name="due" type="date" defaultValue={edit.follow_up_due ? dhakaDay(edit.follow_up_due) : ""}/></label>
        {saveError && <p role="alert">{saveError}</p>}
        <button type="submit" disabled={saveBusy}>{saveBusy ? "Saving…" : "Save review"}</button>
        <button type="button" disabled={saveBusy} onClick={() => setEdit(null)}>Cancel</button>
      </form>}
    </article>)}
    <header><button disabled={page === 0 || loading} onClick={() => { setEdit(null); setPage(p => p - 1); }}>Previous</button>
      <span>{total ? Math.min(page * pageSize + 1, total) : 0}–{Math.min((page + 1) * pageSize, total)} of {total}</span>
      <button disabled={(page + 1) * pageSize >= total || loading} onClick={() => { setEdit(null); setPage(p => p + 1); }}>Next</button></header>
    <h2>Run history</h2>
    <p>Latest 20 recorded runs · Dhaka time</p>
    {runs.slice(0, 20).map(r => <article key={r.id}>
      <header><small>{r.status}</small><span>{date(r.run_at)}</span></header>
      <p>{r.source} · {r.scanned} scanned · {r.added} new{r.error_code ? " · Error " + r.error_code : ""}</p>
    </article>)}
    {synced && runs.length === 0 && <p>No run history available.</p>}
  </div>;
}
