import Operations from "./Operations";
import CloudDiscovery from "./CloudDiscovery";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { createClient, type Session } from "@supabase/supabase-js";
import "./style.css";
const db = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    auth: { storage: sessionStorage, detectSessionInUrl: false },
  },
);
const discoveryId = "0db23e9b-dd65-4005-9206-7fb060593c05";
const schema: Record<string, string[][]> = {
  Leads: [
    [
      "Company",
      "City",
      "Category",
      "Owner",
      "Contact",
      "Phone",
      "Verification",
      "Checked",
      "Activity",
      "Signal date",
      "Offer",
      "Fit",
      "Evidence",
      "Source",
      "Owner source",
      "Activity source",
      "Social",
      "Follow-up",
      "Subject",
      "Draft",
    ],
    [
      "New",
      "Research",
      "Hold",
      "Researched",
      "Review",
      "Approved",
      "Contacted",
      "Qualified",
      "Closed",
      "Do not contact",
    ],
  ],
  "Sales CRM": [
    ["Opportunity", "Client", "Value BDT", "Follow-up"],
    ["Discovery", "Proposal", "Negotiation", "Won", "Lost"],
  ],
  Projects: [
    ["Deliverable", "Client", "Assigned to", "Deadline"],
    ["Brief", "In progress", "Review", "Complete"],
  ],
  Clients: [
    ["Client", "Contact", "Service"],
    ["Active", "On hold", "Former"],
  ],
  Calendar: [
    ["Event", "Start", "Location"],
    ["Scheduled", "Complete", "Cancelled"],
  ],
  Finance: [
    ["Transaction", "Amount BDT", "Date"],
    ["Receivable", "Payable", "Income", "Expense"],
  ],
  Automations: [
    ["Workflow", "Trigger", "Action"],
    ["Draft", "Review", "Approved", "Paused"],
  ],
};
const roles: Record<string, string> = {
  "Client Servicing":
    "Review reply context, flag opt-outs and propose meeting times in both time zones.",
  "Growth Advisor":
    "Assess agency performance and propose a measurable growth experiment.",
  "Research Analyst":
    "Evaluate the supplied evidence for recent activity, decision maker, business needs and service fit. Separate observations from hypotheses. List unknowns and recommend qualify, hold or reject. Do not invent facts or draft outreach.",
  "Agency Manager":
    "Rank priorities and propose a weekly plan with owners and risks.",
  "Lead Hunter":
    "Define prospect segments, lead sources and qualification criteria.",
  "Sales Executive":
    "Draft a personalized follow-up email and one meeting invitation.",
  "Creative Strategist":
    "Develop three art directions with headlines and production notes.",
  "Operations Executive":
    "Map the workflow into triggers, tasks, dependencies and approval gates.",
};
type Row = {
  id: string;
  module: string;
  title: string;
  status: string;
  notes: string;
  details: Record<string, string>;
};
function fresh(r: Row) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Dhaka",
  }).format(new Date());
  const age = (key: string) =>
    (Date.parse(today) - Date.parse(r.details[key])) / 86400000;
  return (
    r.details.Evidence === "Pass" &&
    age("Checked") >= 0 &&
    age("Checked") <= 14 &&
    age("Signal date") >= 0 &&
    age("Signal date") <= 60
  );
}
function Daily({ rows }: { rows: Row[] }) {
  const now = new Date();
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Dhaka",
  }).format(now);
  const businesses = new Map<string, Record<string, string>>();
  for (const r of rows) {
    if (r.module !== "Leads") continue;
    const key = [r.title, r.details.City || ""]
      .join("|")
      .toLowerCase()
      .replace(/[^a-z0-9|]/g, "");
    const first = businesses.get(key) || {};
    for (const stage of ["FirstResearched", "FirstContacted"]) {
      const date = r.details[stage];
      if (date && (!first[stage] || date < first[stage])) first[stage] = date;
    }
    businesses.set(key, first);
  }
  const count = (stage: string) =>
    Array.from(businesses.values()).filter((b) => b[stage] === today).length;
  const contacts = count("FirstContacted"),
    research = count("FirstResearched");
  const goal = 200;
  return (
    <article>
      <small>DAILY TARGET · DHAKA · {today}</small>
      <h2>
        {contacts} / {goal} first contacts logged
      </h2>
      <progress
        aria-label="Daily progress"
        value={Math.min(goal, contacts)}
        max={goal}
      />
      <p>
        {Math.max(0, goal - contacts)} remaining · {research} newly researched
      </p>
      <p>
        Counts the first move to Contacted by business name and city. Mark only
        after outreach. Drafts do not count. Refresh for the latest totals.
      </p>
    </article>
  );
}
function App() {
  const [setup, changeMode] = useState(false);
  const [session, set] = useState<Session | null | undefined>(),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!db) return;
    const { data } = db.auth.onAuthStateChange((_, s) => set(s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (!db)
    return (
      <main>
        Configure the project URL and publishable key before building.
      </main>
    );
  if (session === undefined) return <main>Opening Gridline…</main>;
  if (session) return <Workspace key={session.user.id} session={session} />;
  return (
    <main className="login">
      <small>GRIDLINE / AGENCY OS</small>
      <h1>{setup ? "Set up owner access" : "Welcome back"}</h1>
      <form
        key={String(setup)}
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          wait(true);
          fail("");
          try {
            const credentials = {
              email: String(f.get("email")).trim(),
              password: String(f.get("password")),
            };
            if (setup) {
              const { error } = await db.auth.signUp({
                ...credentials,
                options: { emailRedirectTo: window.location.origin },
              });
              if (error) {
                fail(
                  "Registration unavailable. Check the owner email or try signing in.",
                );
              } else {
                changeMode(false);
                fail(
                  "Check your email and confirm your account. Then return here to sign in.",
                );
              }
            } else {
              const { error } = await db.auth.signInWithPassword(credentials);
              if (error)
                fail("Unable to sign in. Check your details or try later.");
            }
          } catch {
            fail("Connection failed.");
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Email
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={setup ? 12 : 1}
            autoComplete={setup ? "new-password" : "current-password"}
            required
          />
        </label>
        {setup && (
          <small>
            Use a unique password of at least 12 characters. Only the registered
            owner email is eligible.
          </small>
        )}
        <button disabled={busy}>
          {setup ? "Send confirmation email" : "Sign in"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            changeMode(!setup);
            fail("");
          }}
        >
          {setup ? "Back to sign in" : "First time? Set up owner access"}
        </button>
      </form>
      <p role="alert">{error}</p>
    </main>
  );
}
const hunterModes = [
  ["Discovery", "Find new businesses in approved cities."],
  ["Opportunity", "Prioritize active requests, launches and upcoming events."],
  ["Intelligence", "Identify specific gaps and recommend tailored services."],
  ["All three", "Run all three modes in sequence."],
] as const;
const modeKey = "Lead Hunter mode";
const senderAddressKey = "Sender postal address";

function Workspace({ session }: { session: Session }) {
  const [page, go] = useState("Overview"),
    [rows, set] = useState<Row[]>([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(true),
    [role, choose] = useState(Object.keys(roles)[0]);
  const uid = session.user.id;
  const [context, briefLead] = useState("");
  const hunter = rows.find(r => r.id === discoveryId && r.module === "Automations");
  const currentMode = hunter?.details[modeKey] || "All three";
  const senderAddress = hunter?.details[senderAddressKey] || "";
  function saveProspectingSetting(
    key: typeof modeKey | typeof senderAddressKey,
    value: string,
  ) {
    if (!hunter || busy || (hunter.details[key] || "") === value) return;
    void run(async () => {
      const { data, error } = await db.from("records")
        .update({ details: { ...hunter.details, [key]: value } })
        .eq("owner_id", uid).eq("id", discoveryId)
        .eq("module", "Automations").eq("status", hunter.status)
        .eq("details", JSON.stringify(hunter.details))
        .select("*").maybeSingle();
      if (error) throw error;
      if (!data || data.details[key] !== value) {
        await load();
        fail("Setting could not be saved. Check the latest setting and try again.");
        return;
      }
      set(old => old.map(r => r.id === discoveryId ? data : r));
    });
  }
  function brief(r: Row, assistant: string) {
    briefLead(
      [
        r.title,
        r.details.City,
        r.details.Category,
        r.details.Owner,
        r.details.Activity,
        r.details["Signal date"],
        r.details["Activity source"],
        r.details.Offer,
        r.details.Fit,
        r.details.Concept,
        r.details.Verification,
        r.details.Source,
        r.notes,
        r.details.Subject,
        r.details.Draft,
      ]
        .filter(Boolean)
        .join("\n\n"),
    );
    choose(assistant);
    go("AI Command Center");
    window.scrollTo(0, 0);
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch {
      fail(
        "Request failed. Check your connection and refresh before retrying.",
      );
    } finally {
      wait(false);
    }
  }
  function load() {
    return run(async () => {
      const all: Row[] = [];
      for (;;) {
        const { data, error } = await db
          .from("records")
          .select("*")
          .eq("owner_id", uid)
          .order("created_at", { ascending: false })
          .order("id")
          .range(all.length, all.length + 499);
        if (error) throw error;
        all.push(...data);
        if (data.length < 500) break;
      }
      set(all);
    });
  }
  useEffect(() => {
    void load();
  }, []);
  const modules = Object.keys(schema);
  return (
    <div className="shell">
      <aside>
        <b>GRIDLINE</b>
        <small>AGENCY OS</small>
        <nav>
          {[
            "Overview",
            "Live Operations",
            "Cloud Discovery",
            ...modules,
            "AI Employees",
            "AI Command Center",
            "Settings",
          ].map((m) => (
            <button
              key={m}
              aria-current={page === m ? "page" : undefined}
              onClick={() => {
                if (page === "Live Operations" && m !== "Live Operations")
                  void load();
                go(m);
              }}
            >
              {m}
            </button>
          ))}
        </nav>
        <button
          onClick={() =>
            run(async () => {
              const { error } = await db.auth.signOut({ scope: "local" });
              if (error) throw error;
            })
          }
        >
          Sign out
        </button>
      </aside>
      <main>
        <header>
          <small>PRIVATE WORKSPACE</small>
          <button onClick={load} disabled={busy}>
            {busy ? "Syncing…" : "Refresh ↻"}
          </button>
        </header>
        <h1>{page}</h1>
        {page === "Overview" && !busy && !error && <Daily rows={rows} />}
        <p role="alert">{error}</p>
        {(page === "Live Operations" || page === "Automations") && hunter && (
          <article aria-label="Lead Hunter mode">
            <header>
              <h2 style={{ margin: 0 }}>Lead Hunter</h2>
              <small role="status">Saved mode · {currentMode}</small>
            </header>
            <div role="group" aria-label="Select operating mode"
              style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,185px),1fr))", gap: 6 }}>
              {hunterModes.map(([mode, description]) => (
                <button key={mode} disabled={busy} aria-pressed={mode === currentMode}
                  className={mode === currentMode ? "primary" : ""}
                  onClick={() => saveProspectingSetting(modeKey, mode)}>
                  <span style={{ display: "block", fontWeight: 700, marginBottom: 4 }}>
                    {mode === currentMode && "✓ "}{mode}
                  </span>
                  <span style={{ fontSize: 13 }}>{description}</span>
                </button>
              ))}
            </div>
            <p style={{ marginBottom: 0 }}>Select a mode to save it for the next eligible run. Verification and approval rules stay in place.</p>
            {hunter.status !== "Approved" && <p>US prospecting is inactive. Selecting a mode keeps it inactive.</p>}
          </article>
        )}
        {page === "Live Operations" ? (
          <Operations db={db} uid={uid} />
        ) : page === "Cloud Discovery" ? (
          <CloudDiscovery db={db} uid={uid} />
        ) : page === "Overview" ? (
          <>
            <section>
              {modules.map((m) => (
                <button
                  className="metric"
                  key={m}
                  onClick={() => {
                    go(m);
                  }}
                >
                  {m}
                  <strong>{rows.filter((r) => r.module === m).length}</strong>
                </button>
              ))}
            </section>
            <h2>Awaiting review</h2>
            {rows
              .filter((r) => r.status === "Review")
              .map((r) => (
                <button key={r.id} onClick={() => go(r.module)}>
                  {r.module} · {r.title}
                </button>
              ))}
            {!rows.some((r) => r.status === "Review") && (
              <p>Nothing waiting for review.</p>
            )}
          </>
        ) : page === "Settings" ? (
          <>
            <article>
              <h2>Account</h2>
              <p>{session.user.email}</p>
              <p>This session is stored in this browser tab. Sign out before leaving a shared device.</p>
            </article>
            {hunter && (
              <form key={senderAddress} onSubmit={event => {
                event.preventDefault();
                const value = new FormData(event.currentTarget).get("senderAddress");
                saveProspectingSetting(senderAddressKey, String(value ?? "").trim());
              }}>
                <h2>US outreach email</h2>
                <p role="status">
                  {senderAddress ? "Sender address saved" : "Sender address required for US drafts"}
                </p>
                <label>
                  Gridline Creative’s business postal address
                  <textarea name="senderAddress" autoComplete="street-address"
                    rows={3} maxLength={300} defaultValue={senderAddress}
                    aria-describedby="sender-address-help" disabled={busy} />
                </label>
                <p id="sender-address-help">
                  Sales Executive includes this address in Gmail drafts for approved US leads.
                  Clear the field and save to remove it.
                </p>
                <button type="submit" disabled={busy}>Save sender address</button>
              </form>
            )}
          </>
        ) : page === "AI Employees" ? (
          <section>
            {Object.entries(roles).map(([name, task]) => (
              <article key={name}>
                <h3>{name}</h3>
                <p>{task}</p>
                <button
                  onClick={() => {
                    briefLead("");
                    choose(name);
                    go("AI Command Center");
                  }}
                >
                  Open assistant →
                </button>
              </article>
            ))}
          </section>
        ) : page === "AI Command Center" ? (
          <Assistant initial={context} key={role} role={role} choose={choose} />
        ) : (
          <Module
            transition={(row, status) =>
              run(async () => {
                const { error } = await db
                  .from("records")
                  .update({ status })
                  .eq("owner_id", uid)
                  .eq("id", row.id)
                  .eq("status", row.status)
                  .select("id")
                  .single();
                if (error) {
                  fail(
                    error.code === "P0001"
                      ? error.message
                      : "Update failed. Refresh to check the latest status.",
                  );
                  return;
                }
                await load();
              })
            }
            brief={brief}
            key={page}
            page={page}
            rows={rows.filter((r) => r.module === page)}
            busy={busy}
            save={(values, id, done) =>
              run(async () => {
                const table = db.from("records");
                const q = values
                  ? id
                    ? table.update(values).eq("id", id)
                    : table.insert({ ...values, owner_id: uid })
                  : table.delete().eq("id", id);
                const { data, error } = await q.select().single();
                if (error) throw error;
                set((old) =>
                  values
                    ? [data, ...old.filter((r) => r.id !== id)]
                    : old.filter((r) => r.id !== id),
                );
                done();
                if (values && ["Qualified", "Won"].includes(values.status))
                  await load();
              })
            }
          />
        )}
      </main>
    </div>
  );
}
function Module({
  transition,
  brief,
  page,
  rows,
  busy,
  save,
}: {
  brief: (r: Row, assistant: string) => void;
  transition: (row: Row, status: string) => void;
  page: string;
  rows: Row[];
  busy: boolean;
  save: (v: Omit<Row, "id"> | null, id: string, done: () => void) => void;
}) {
  const [[title, ...fields], statuses] = schema[page];
  const [edit, open] = useState<Row | null>(),
    [search, find] = useState(""),
    [filter, limit] = useState("");
  const [city, selectCity] = useState("");
  const cities = [
    ...new Set(rows.map((r) => r.details.City).filter(Boolean)),
  ].sort();
  const visible = rows.filter(
    (r) =>
      (!city || r.details.City === city) &&
      (!filter || r.status === filter) &&
      (filter !== "Researched" || page !== "Leads" || fresh(r)) &&
      [r.title, r.notes, ...Object.values(r.details)]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  if (page === "Calendar")
    visible.sort((a, b) =>
      (a.details.Start || "").localeCompare(b.details.Start || ""),
    );
  const total = (s: string) =>
    rows
      .filter((r) => r.status === s)
      .reduce(
        (n, r) => n + Math.round(Number(r.details["Amount BDT"] || 0) * 100),
        0,
      );
  return (
    <>
      {page === "Leads" && (
        <article>
          <small>PROSPECT RESEARCH</small>
          <label>
            Market
            <select
              value={city}
              onChange={(e) => {
                selectCity(e.target.value);
                limit("");
                find("");
              }}
            >
              <option value="">All cities</option>
              {cities.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() => {
              find("");
              limit("Research");
            }}
          >
            Research queue
          </button>
          <p>
            Approval requires a named owner, published business contacts, a
            sourced signal from the last 60 days, a specific offer and a check
            within 14 days. Approval queues a draft only.
          </p>
          <button
            onClick={() => {
              find("");
              limit("Researched");
            }}
          >
            Ready for decision
          </button>
          <button
            onClick={() => {
              find("");
              limit("Hold");
            }}
          >
            On hold
          </button>
          <h3>
            {
              rows.filter(
                (r) =>
                  (!city || r.details.City === city) && r.status === "Review",
              ).length
            }{" "}
            ready for review
          </h3>
          <p>
            Review the saved copy below. Make final changes in Gmail. Changing
            the status here never sends a message.
          </p>
          <button
            onClick={() => {
              find("");
              limit("Review");
            }}
          >
            Review queue
          </button>
        </article>
      )}
      {page === "Sales CRM" && (
        <p>
          Mark a deal Won only after agreement. Gridline creates the client and
          kickoff brief automatically.
        </p>
      )}
      {page === "Finance" && (
        <h2>
          Net cash · ৳{" "}
          {((total("Income") - total("Expense")) / 100).toLocaleString()}
        </h2>
      )}
      {page === "Automations" && (
        <p>
          The US prospecting switch controls discovery only. Research, approved
          drafts and reply checks run separately through ChatGPT Tasks, at
          separate intervals shown in Live Operations. Other workflows are
          notes.
        </p>
      )}
      {page === "Calendar" && <p>Agenda in Dhaka time</p>}
      <header>
        <input
          aria-label="Search"
          placeholder="Search records"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="Filter"
          value={filter}
          onChange={(e) => limit(e.target.value)}
        >
          <option value="">All statuses</option>
          {[...new Set([...statuses, ...rows.map((r) => r.status)])].map(
            (s) => (
              <option key={s}>{s}</option>
            ),
          )}
        </select>
        <button className="primary" onClick={() => open(null)}>
          + New
        </button>
      </header>
      {edit !== undefined && (
        <form
          key={edit?.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              get = (k: string) => String(f.get(k)).trim();
            save(
              {
                title: get("title"),
                module: page,
                status: get("status"),
                notes: get("notes"),
                details: {
                  ...edit?.details,
                  ...Object.fromEntries(fields.map((k) => [k, get(k)])),
                },
              },
              edit?.id || "",
              () => {
                open(undefined);
                find("");
                limit("");
              },
            );
          }}
        >
          <label>
            {title}
            <input
              name="title"
              defaultValue={edit?.title}
              required
              pattern=".*[^ ].*"
              maxLength={200}
            />
          </label>
          {fields.map((k) => {
            if (k === "Evidence")
              return (
                <label key={k}>
                  Evidence
                  <select name={k} defaultValue={edit?.details[k] || "Hold"}>
                    <option>Hold</option>
                    <option>Pass</option>
                  </select>
                </label>
              );
            if (k === "Draft")
              return (
                <label key={k}>
                  Draft copy
                  <textarea rows={8} name={k} defaultValue={edit?.details[k]} />
                </label>
              );
            const type = k.includes("BDT")
              ? "number"
              : k === "Start"
                ? "datetime-local"
                : [
                      "Deadline",
                      "Date",
                      "Follow-up",
                      "Checked",
                      "Signal date",
                    ].includes(k)
                  ? "date"
                  : "text";
            return (
              <label key={k}>
                {k}
                <input
                  name={k}
                  type={type}
                  min={type === "number" ? 0.01 : undefined}
                  step={type === "number" ? 0.01 : undefined}
                  required={
                    type === "number" ||
                    k === "Start" ||
                    page === "Finance" ||
                    page === "Automations"
                  }
                  defaultValue={edit?.details[k]}
                />
              </label>
            );
          })}
          <label>
            Status
            <select name="status" defaultValue={edit?.status}>
              {[
                ...new Set([
                  ...statuses.filter(
                    (s) => page !== "Leads" || s !== "Approved",
                  ),
                  ...(edit ? [edit.status] : []),
                ]),
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Notes
            <textarea name="notes" defaultValue={edit?.notes} />
          </label>
          <button disabled={busy}>Save</button>
          <button type="button" onClick={() => open(undefined)}>
            Cancel
          </button>
        </form>
      )}
      <p>{visible.length} records</p>
      <section>
        {visible.map((r) => (
          <article key={r.id}>
            <small>{r.status}</small>
            <h3>{r.title}</h3>
            {fields.map(
              (k) =>
                !(
                  page === "Leads" &&
                  [
                    "Subject",
                    "Draft",
                    "Source",
                    "Owner source",
                    "Activity source",
                    "Social",
                  ].includes(k)
                ) &&
                r.details[k] && (
                  <div key={k}>
                    {k} · {r.details[k]}
                  </div>
                ),
            )}
            {page === "Leads" && r.status === "Researched" && !fresh(r) && (
              <p>Needs a fresh evidence check before approval.</p>
            )}
            {page === "Leads" && r.details.Concept && (
              <details>
                <summary>Creative concept</summary>
                <p>{r.details.Concept}</p>
              </details>
            )}
            <p>{r.notes}</p>
            {page === "Leads" && <LeadTools row={r} brief={brief} />}
            {r.id === discoveryId ? (
              <>
                <p>{r.details.City}</p>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() =>
                    transition(
                      r,
                      r.status === "Approved" ? "Paused" : "Approved",
                    )
                  }
                >
                  {r.status === "Approved"
                    ? "Pause discovery"
                    : "Start discovery"}
                </button>
              </>
            ) : (
              <>
                {page === "Leads" &&
                  r.status === "Researched" &&
                  fresh(r) &&
                  !r.details.Draft && (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => transition(r, "Approved")}
                    >
                      Approve for draft
                    </button>
                  )}
                {page === "Leads" &&
                  r.status === "Approved" &&
                  !r.details.Draft && (
                    <button
                      disabled={busy}
                      onClick={() => transition(r, "Researched")}
                    >
                      Withdraw approval
                    </button>
                  )}
                {page === "Leads" && r.status === "Contacted" && (
                  <button
                    disabled={busy}
                    onClick={() => transition(r, "Qualified")}
                  >
                    Qualify for CRM
                  </button>
                )}
                <button
                  onClick={() => {
                    open(r);
                    window.scrollTo(0, 0);
                  }}
                >
                  Edit
                </button>
                <button
                  disabled={busy}
                  onClick={() =>
                    confirm("Delete " + r.title + "?") &&
                    save(null, r.id, () => {
                      if (edit?.id === r.id) open(undefined);
                    })
                  }
                >
                  Delete
                </button>
              </>
            )}
          </article>
        ))}
      </section>
    </>
  );
}
function LeadTools({
  row,
  brief,
}: {
  row: Row;
  brief: (r: Row, assistant: string) => void;
}) {
  const { Contact = "", Source = "", Subject, Draft } = row.details;
  const [start, select] = useState("");
  const recipient = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(Contact)
    ? Contact
    : "";
  const instant = Date.parse(start + ":00+06:00");
  const stamp = (ms: number) =>
    new Date(ms).toISOString().replace(/[-:]/g, "").replace(".000", "");
  const future = Number.isFinite(instant) && instant > Date.now();
  const calendar = future
    ? "https://calendar.google.com/calendar/render?" +
      new URLSearchParams({
        action: "TEMPLATE",
        text: "Gridline discovery call · " + row.title,
        dates: stamp(instant) + "/" + stamp(instant + 1200000),
        ctz: "Asia/Dhaka",
        details: "Discuss objectives, audience, timeline and next steps.",
      })
    : "";
  return (
    <div className="lead">
      {Source &&
        (/^https:\/\//i.test(Source) ? (
          <a target="_blank" rel="noreferrer" href={Source}>
            View source ↗
          </a>
        ) : (
          <p>{Source}</p>
        ))}
      {["Owner source", "Activity source", "Social"].map((label) => {
        const url = row.details[label];
        return url && url !== Source && /^https:\/\//i.test(url) ? (
          <a key={label} href={url} target="_blank" rel="noreferrer">
            {label} ↗
          </a>
        ) : null;
      })}
      {row.details.City && (
        <a
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(row.title + " " + row.details.City)
          }
          target="_blank"
          rel="noreferrer"
        >
          Check Google Maps ↗
        </a>
      )}
      {row.status === "Do not contact" ? (
        <p>Outreach blocked</p>
      ) : (
        <>
          {Draft && (
            <details>
              <summary>Review draft</summary>
              <h4>{Subject}</h4>
              <p>{Draft}</p>
            </details>
          )}
          {recipient && Draft && (
            <a
              target="_blank"
              rel="noreferrer"
              href={
                "https://mail.google.com/mail/u/0/#search/" +
                encodeURIComponent("in:drafts to:" + recipient)
              }
            >
              Find draft in Gmail ↗
            </a>
          )}
          <details>
            <summary>Brief an assistant</summary>
            {Object.keys(roles).map((name) => (
              <button key={name} onClick={() => brief(row, name)}>
                {name}
              </button>
            ))}
          </details>
          <details>
            <summary>Plan a 20-minute call</summary>
            <label>
              Start in Dhaka time
              <input
                type="datetime-local"
                value={start}
                onChange={(e) => select(e.target.value)}
              />
            </label>
            <p>
              Check availability in Google Calendar before saving. No guests are
              added.
            </p>
            {future ? (
              <a target="_blank" rel="noreferrer" href={calendar}>
                Open Calendar proposal ↗
              </a>
            ) : (
              start && <p>Select a future time.</p>
            )}
          </details>
        </>
      )}
    </div>
  );
}
type LocalModel = {
  availability: () => Promise<string>;
  create: () => Promise<{
    prompt: (s: string) => Promise<string>;
    destroy: () => void;
  }>;
};
function Assistant({
  initial,
  role,
  choose,
}: {
  initial: string;
  role: string;
  choose: (s: string) => void;
}) {
  const [brief, write] = useState(initial),
    [draft, show] = useState(""),
    [busy, wait] = useState(false);
  const prompt =
    role +
    " for Gridline. " +
    roles[role] +
    " Draft only. Flag assumptions and require human review.\n" +
    brief;
  return (
    <article>
      <select
        aria-label="Assistant"
        disabled={busy}
        value={role}
        onChange={(e) => choose(e.target.value)}
      >
        {Object.keys(roles).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <h3>{roles[role]}</h3>
      <label>
        Brief
        <textarea
          disabled={busy}
          value={brief}
          onChange={(e) => {
            write(e.target.value);
            show("");
          }}
        />
      </label>
      <button
        className="primary"
        disabled={busy || !brief.trim()}
        onClick={async () => {
          wait(true);
          try {
            const model = (window as Window & { LanguageModel?: LocalModel })
              .LanguageModel;
            if (!model || (await model.availability()) !== "available")
              throw Error();
            const ai = await model.create();
            try {
              show(await ai.prompt(prompt));
            } finally {
              ai.destroy();
            }
          } catch {
            show(
              "Local AI unavailable. Copy this prompt for manual use.\n\n" +
                prompt,
            );
          } finally {
            wait(false);
          }
        }}
      >
        {busy ? "Drafting…" : "Draft on device"}
      </button>
      <p>
        Uses an installed browser model when available. Nothing is sent or
        published.
      </p>
      {draft && (
        <label>
          Review and edit
          <textarea
            rows={10}
            value={draft}
            onChange={(e) => show(e.target.value)}
          />
        </label>
      )}
    </article>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
