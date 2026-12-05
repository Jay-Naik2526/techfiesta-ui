import { useMemo, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { useAuth, logOut, updateProfile, changePassword, validateProfile, validatePassword, getPasses, campusOf } from "../lib/auth.js";
import { useMyList, toggleSaved } from "../lib/mylist.js";
import { EVENTS, fmtSlot } from "../data/events.js";
import { ProfileFields, PasswordField, Err } from "../components/AuthFields.jsx";
import { pad2 } from "../components/misc.jsx";

const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const evOf = (s) => EVENTS.find((e) => e.slug === s);

export default function Profile() {
  const user = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return <ProfileBody user={user} />;
}

function ProfileBody({ user }) {
  const saved = useMyList();
  const passes = useMemo(() => getPasses(user.id), [user.id]);
  const [v, setV] = useState({ name: user.name, email: user.email, phone: user.phone, sap: user.sap, campus: user.campus, campusOther: user.campusOther || "", program: user.program || "", year: user.year });
  const [tried, setTried] = useState(false), [note, setNote] = useState(""), [server, setServer] = useState({});
  const errors = { ...validateProfile(v), ...server };
  const set = (k) => (e) => { setV((x) => ({ ...x, [k]: e.target.value })); setNote(""); setServer({}); };
  const dirty = ["name", "email", "phone", "campus", "campusOther", "program", "year"].some((k) => (v[k] || "") !== (user[k] || ""));

  const save = async (e) => {
    e.preventDefault(); setTried(true);
    if (Object.keys(errors).length) return;
    const r = await updateProfile(v);
    if (r.ok) { setNote("Saved."); setTried(false); } else setServer({ [r.field || "email"]: r.error });
  };

  const [pw, setPw] = useState({ cur: "", next: "" }), [pwErr, setPwErr] = useState({}), [pwNote, setPwNote] = useState("");
  const savePw = async (e) => {
    e.preventDefault();
    const n = validatePassword(pw.next); if (n) { setPwErr({ next: n }); return; }
    const r = await changePassword(pw.cur, pw.next);
    if (r.ok) { setPw({ cur: "", next: "" }); setPwErr({}); setPwNote("Password changed."); } else { setPwErr({ [r.field]: r.error }); setPwNote(""); }
  };

  const mine = saved.map(evOf).filter(Boolean);
  const since = new Date(user.createdAt).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

  return (
    <div className="page prof">
      <header className="prof__head">
        <span className="prof__avatar" aria-hidden="true">{initials(user.name)}</span>
        <div>
          <p className="eyebrow">Your profile</p>
          <h1 className="page-title">{user.name}</h1>
          <p className="prof__meta">SAP ID {user.sap} · {campusOf(user)} · {user.year}{user.program ? ` · ${user.program}` : ""}</p>
        </div>
        <button className="btn btn--ghost prof__out" onClick={logOut}>Sign out</button>
      </header>

      <div className="prof__grid">
        <div className="prof__col">
          <section className="prof__panel" aria-labelledby="p-reg">
            <h2 id="p-reg">My registrations</h2>
            {passes.length ? (
              <ul className="prof__passes">
                {passes.map((p) => (
                  <li key={p.id}>
                    <b>{p.id}</b>
                    <span>{p.events.map((s) => evOf(s)?.short || evOf(s)?.title).join(", ")}</span>
                    <small>{p.team ? `Team ${p.team}` : "Solo"} · {new Date(p.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="prof__empty">You haven’t registered for anything yet.</p>
            )}
            <TLink to="/register" className="btn btn--solid btn--sm">Register for events</TLink>
          </section>

          <section className="prof__panel" aria-labelledby="p-saved">
            <h2 id="p-saved">Saved events <span>{mine.length}</span></h2>
            {mine.length ? (
              <ul className="prof__saved">
                {mine.map((e) => (
                  <li key={e.slug}>
                    <a href={`/events/${e.slug}`} target="_blank" rel="noopener"><b>{e.short || e.title}</b><span>Day {pad2(e.slots[0].day)} · {fmtSlot(e.slots[0])}</span></a>
                    <button aria-label={`Remove ${e.title}`} onClick={() => toggleSaved(e.slug)}>×</button>
                  </li>
                ))}
              </ul>
            ) : <p className="prof__empty">Star events on the events page to keep them here.</p>}
            <TLink to="/events" className="link">Browse events →</TLink>
          </section>
        </div>

        <div className="prof__col">
          <form className="auth__card prof__card" onSubmit={save} noValidate>
            <h2>Your details</h2>
            <div className="auth__grid"><ProfileFields v={v} set={set} errors={errors} tried={tried} lockSap /></div>
            <p className="field__hint">SAP ID can’t be changed here. Write to us if it’s wrong.</p>
            <div className="prof__actions">
              <button className="btn btn--solid" type="submit" disabled={!dirty}>Save changes</button>
              {note && <span className="prof__ok" role="status">{note}</span>}
            </div>
          </form>

          <form className="auth__card prof__card" onSubmit={savePw} noValidate>
            <h2>Change password</h2>
            <div className="auth__grid">
              <PasswordField label="Current password" value={pw.cur} onChange={(e) => { setPw({ ...pw, cur: e.target.value }); setPwNote(""); }} error={pwErr.current} />
              <PasswordField label="New password" value={pw.next} onChange={(e) => { setPw({ ...pw, next: e.target.value }); setPwNote(""); }} error={pwErr.next} autoComplete="new-password" hint="At least 8 characters." />
            </div>
            <div className="prof__actions">
              <button className="btn btn--ghost" type="submit" disabled={!pw.cur || !pw.next}>Update password</button>
              {pwNote && <span className="prof__ok" role="status">{pwNote}</span>}
            </div>
          </form>
          <p className="prof__since">Member since {since}</p>
        </div>
      </div>
    </div>
  );
}
