import { useState, useEffect } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Employee = { role_name: string; paused: boolean; cadence: string };
type Job = {
  id: string;
  role_name: string;
  state: string;
  task: string;
  result: string;
  updated_at: string;
  attempts: number;
};
const time = (s: string) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: "Asia/Dhaka",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
function state(j: Job) {
  if (j.state === "Running" && Date.now() - Date.parse(j.updated_at) > 2700000)
    return "No recent update";
  return j.state === "Failed" && j.attempts < 2 ? "Retry pending" : j.state;
}
export default function Operations({
  db,
  uid,
}: {
  db: SupabaseClient;
  uid: string;
}) {
  const [team, setTeam] = useState<Employee[]>([]),
    [jobs, setJobs] = useState<Job[]>([]),
    [connected, online] = useState(false),
    [last, sync] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [filter, choose] = useState(""),
    [version, refresh] = useState(0),
    [offline, setOffline] = useState(false);
  useEffect(() => {
    let live = true,
      seq = 0;
    async function load() {
      const check = ++seq;
      const [a, b, pending] = await Promise.all([
        db
          .from("gridline_staff")
          .select("*")
          .eq("owner_id", uid)
          .order("role_name"),
        db
          .from("gridline_jobs")
          .select("*")
          .eq("owner_id", uid)
          .order("updated_at", { ascending: false })
          .limit(250),
        db
          .from("gridline_jobs")
          .select("*")
          .eq("owner_id", uid)
          .or("state.in.(Queued,Running),and(state.eq.Failed,attempts.lt.2)")
          .order("created_at"),
      ]);
      if (!live || check !== seq) return;
      setOffline(Boolean(a.error || b.error || pending.error));
      if (a.error || b.error || pending.error) return;
      setTeam(a.data);
      const combined = new Map<string, Job>();
      for (const item of [...pending.data, ...b.data]) {
        combined.set(item.id, item);
      }
      setJobs(
        [...combined.values()].sort(
          (x, y) => Date.parse(y.updated_at) - Date.parse(x.updated_at),
        ),
      );
      sync(new Date().toISOString());
    }
    const channel = db.channel("ops-" + uid);
    for (const table of ["gridline_jobs", "gridline_staff"])
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: "owner_id=eq." + uid },
        () => void load(),
      );
    channel.subscribe((s) => {
      if (live) {
        online(s === "SUBSCRIBED");
        if (s === "SUBSCRIBED") void load();
      }
    });
    void load();
    const tick = () => {
      if (!document.hidden) void load();
    };
    const timer = setInterval(tick, 30000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      void db.removeChannel(channel);
    };
  }, [db, uid, version]);
  async function mutate(
    action: () => PromiseLike<{ error: unknown }>,
    done?: () => void,
  ) {
    wait(true);
    fail("");
    try {
      const r = await action();
      if (r.error) throw Error();
      done?.();
      refresh((n) => n + 1);
    } catch {
      fail("Change not confirmed. Refresh to check the queue.");
    } finally {
      wait(false);
    }
  }
  function pause(paused: boolean, name?: string) {
    void mutate(() => {
      const q = db
        .from("gridline_staff")
        .update({ paused })
        .eq("owner_id", uid);
      return name ? q.eq("role_name", name).select().single() : q.select();
    });
  }
  const list = jobs.filter((j) => !filter || j.role_name === filter);
  return (
    <div className="ops">
      <header>
        <small>
          {offline
            ? "SYNC FAILED"
            : connected
              ? "LIVE UPDATES"
              : "30 SECOND REFRESH"}{" "}
          · DHAKA {last && time(last)}
        </small>
        <button onClick={() => refresh((n) => n + 1)}>Sync activity</button>
      </header>
      <p>
        Eight queues share five schedules. Pausing prevents new jobs from
        starting. A running task may finish. Activity appears only when a worker
        reports to Gridline.
      </p>
      <button disabled={busy || !team.length} onClick={() => pause(true)}>
        Pause all roles
      </button>{" "}
      <button disabled={busy || !team.length} onClick={() => pause(false)}>
        Resume all roles
      </button>
      {offline && (
        <p role="alert">Activity may be stale. Check your connection.</p>
      )}
      <p role="alert">{error}</p>
      <section>
        {team.map((e) => {
          const own = jobs.filter((j) => j.role_name === e.role_name),
            active = own.find((j) => j.state === "Running"),
            recent = active || own.find((j) => j.attempts > 0),
            pending = own.filter((j) => j.state === "Queued");
          return (
            <article key={e.role_name}>
              <small>
                {e.paused
                  ? "PAUSED"
                  : recent
                    ? state(recent).toUpperCase()
                    : "NO RUN LOGGED"}{" "}
                · {pending.length} QUEUED
              </small>
              <h3>{e.role_name}</h3>
              <p>{e.cadence}</p>
              {recent && (
                <>
                  <strong>
                    {state(recent)} · {time(recent.updated_at)}
                  </strong>
                  <p>{recent.result.slice(0, 210)}</p>
                </>
              )}
              {pending.length > 0 && (
                <p>Next · {pending[pending.length - 1].task}</p>
              )}
              <button
                disabled={busy}
                onClick={() => pause(!e.paused, e.role_name)}
              >
                {e.paused ? "Resume" : "Pause"}
              </button>
              <button
                onClick={() => {
                  choose(e.role_name);
                  document.getElementById("jobs")?.scrollIntoView();
                }}
              >
                View queue
              </button>
            </article>
          );
        })}
      </section>
      <h2 id="jobs">Assignment desk</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget,
            task = String(new FormData(f).get("task")).trim();
          if (!filter || !task) return;
          void mutate(
            () =>
              db
                .from("gridline_jobs")
                .insert({ role_name: filter, task })
                .select()
                .single(),
            () => {
              const entry = f.elements.namedItem("task");
              if (entry instanceof HTMLTextAreaElement) entry.value = "";
            },
          );
        }}
      >
        <label>
          Role
          <select
            value={filter}
            required
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">All activity</option>
            {team.map((e) => (
              <option key={e.role_name}>{e.role_name}</option>
            ))}
          </select>
        </label>
        <label>
          Internal task
          <textarea
            name="task"
            required
            maxLength={600}
            placeholder="Example: Check overdue proposals and list next steps. Leave out passwords and private client details."
          />
        </label>
        <button disabled={busy || !filter}>Queue for next scheduled run</button>
      </form>
      <h2>Activity history</h2>
      <p>
        Showing open work and the latest 250 updates across all roles. Failed
        tasks get one retry. Blocked tasks need review.
      </p>
      {!list.length && <p>No matching activity recorded.</p>}
      {list.map((j) => (
        <article key={j.id}>
          <small>
            {j.role_name} · {state(j)} · {time(j.updated_at)} · Attempts{" "}
            {j.attempts}
          </small>
          <h3>{j.task}</h3>
          <p>{j.result}</p>
          {j.state === "Queued" && (
            <button
              disabled={busy}
              onClick={() =>
                mutate(() =>
                  db
                    .from("gridline_jobs")
                    .update({ state: "Cancelled" })
                    .eq("id", j.id)
                    .eq("state", "Queued")
                    .select()
                    .single(),
                )
              }
            >
              Cancel queued task
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
