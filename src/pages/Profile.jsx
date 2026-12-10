import { useMemo, useState } from "react";
import { Navigate, useLocation, useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { useSession, logOut, updateProfile, updateAvatar, changePassword, validateProfile, validatePassword, campusOf } from "../lib/auth.js";
import { useSaved, toggleSaved } from "../lib/mylist.js";
import { fmtSlot, TBA } from "../data/events.js";
import { useCatalogue } from "../lib/catalogue.js";
import { ProfileFields, PasswordField, Err } from "../components/AuthFields.jsx";
import { pad2 } from "../components/misc.jsx";
import Avatar from "../components/Avatar.jsx";
import AvatarEditor from "../components/AvatarEditor.jsx";
import { avatarFor, PALETTE } from "../lib/avatar.js";

const TABS = [["overview", "Overview"], ["avatar", "Avatar"], ["details", "Details"], ["security", "Security"]];

export default function Profile() {
  const { user, status } = useSession();
  const loc = useLocation();
  if (status === "loading") return <div className="page prof"><p className="page-lead" role="status">Loading your profile…</p></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search + loc.hash)}`} replace />;
  return <ProfileBody user={user} />;
}

function ProfileBody({ user }) {
  const [outErr, setOutErr] = useState("");
  const saved = useSaved();
  const { events } = useCatalogue();
  const evOf = (s) => events.find((e) => e.slug === s);
  const [v, setV] = useState({ name: user.name, email: user.email, phone: user.phone, sap: user.sap, campus: user.campus, campusOther: "", institution: user.institution, city: user.city, program: user.program || "", year: user.year });
  const kind = user.type === "EXTERNAL" ? "EXTERNAL" : "NMIMS";
  const [tried, setTried] = useState(false), [note, setNote] = useState(""), [server, setServer] = useState({}), [saving, setSaving] = useState(false), [top, setTop] = useState("");
  const errors = { ...validateProfile(v, kind), ...server };
  const set = (k) => (e) => { setV((x) => ({ ...x, [k]: e.target.value })); setNote(""); setServer({}); setTop(""); };
  const dirty = ["name", "phone", "campus", "program", "year"].some((k) => (v[k] || "") !== (user[k] || ""));

  const save = async (e) => {
    e.preventDefault(); setTried(true);
    if (Object.keys(errors).length) return;
    setSaving(true); setTop("");
    const r = await updateProfile(v);
    setSaving(false);
    if (r.ok) { setNote("Saved."); setTried(false); return; }
    const out = {}; for (const [k, m] of Object.entries(r.errors || {})) out[k] = Array.isArray(m) ? m[0] : m;
    setServer(out); if (!Object.keys(out).length) setTop(r.error);
  };

  const [pw, setPw] = useState({ cur: "", next: "" }), [pwErr, setPwErr] = useState({}), [pwNote, setPwNote] = useState(""), [pwBusy, setPwBusy] = useState(false);
  const savePw = async (e) => {
    e.preventDefault();
    const n = validatePassword(pw.next); if (n) { setPwErr({ next: n }); return; }
    setPwBusy(true);
    const r = await changePassword(pw.cur, pw.next);      // success ends every session: this page then sends you to sign in again
    setPwBusy(false);
    if (!r.ok) { setPwErr({ [r.field || "top"]: r.errors?.[r.field] || r.error }); setPwNote(""); }
  };

  const mine = saved.map(evOf).filter(Boolean);
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some(([k]) => k === sp.get("tab")) ? sp.get("tab") : "overview";
  const go = (k) => setSp(k === "overview" ? {} : { tab: k }, { replace: true });
  const av = avatarFor(user), bg = PALETTE.bg[av.bg];

  return (
    <div className="page prof">
      <header className="prof__hero" style={{ "--tint": bg }}>
        <button type="button" className="prof__pic" onClick={() => go("avatar")} aria-label="Edit your avatar">
          <Avatar a={av} size={132} title={`${user.name}’s avatar`} />
          <span className="prof__edit">Edit</span>
        </button>
        <div className="prof__who">
          <p className="eyebrow">Your profile</p>
          <h1 className="page-title">{user.name}</h1>
          <ul className="prof__chips">
            {user.sap && <li>SAP {user.sap}</li>}<li>{campusOf(user)}</li><li>{user.year}</li>{user.program && <li>{user.program}</li>}
          </ul>
        </div>
        <button className="btn btn--ghost prof__out" onClick={async () => { const r = await logOut(); if (!r.ok) setOutErr(r.error); }}>Sign out</button>
        {outErr && <p className="field__hint" role="alert">{outErr}</p>}
        <dl className="prof__stats">
          <div><dt>Saved</dt><dd>{mine.length}</dd></div>
          <div><dt>Unique ID</dt><dd className="prof__dd-sm">{user.id}</dd></div>
        </dl>
      </header>

      <div className="prof__tabs" role="tablist" aria-label="Profile sections">
        {TABS.map(([k, t]) => <button key={k} role="tab" type="button" aria-selected={tab === k} className={tab === k ? "is-on" : ""} onClick={() => go(k)}>{t}</button>)}
      </div>

      {tab === "overview" && (
        <div className="prof__grid">
          <section className="prof__panel" aria-labelledby="p-reg">
            <h2 id="p-reg">Registration</h2>
            <p className="prof__empty">Registration is not open yet.</p>
            <TLink to="/events" className="btn btn--solid btn--sm">Browse events</TLink>
          </section>

          <section className="prof__panel" aria-labelledby="p-saved">
            <h2 id="p-saved">Saved events <span>{mine.length}</span></h2>
            {mine.length ? (
              <ul className="prof__saved">
                {mine.map((e) => (
                  <li key={e.slug}>
                    <a href={`/events/${e.slug}`} target="_blank" rel="noopener"><b>{e.title}</b><span>{e.slots?.[0] ? `Day ${pad2(e.slots[0].day)} · ${fmtSlot(e.slots[0])}` : TBA}</span></a>
                    <button aria-label={`Remove ${e.title}`} onClick={() => toggleSaved(e.slug)}>×</button>
                  </li>
                ))}
              </ul>
            ) : <p className="prof__empty">Star events on the events page to keep them here.</p>}
            <TLink to="/events" className="link">Browse events →</TLink>
          </section>
        </div>
      )}

      {tab === "avatar" && (
        <section className="prof__panel prof__panel--wide" aria-label="Avatar editor">
          <AvatarEditor saved={av} onSave={updateAvatar} name={user.name} />
        </section>
      )}

      {tab === "details" && (
        <form className="auth__card prof__card prof__narrow" onSubmit={save} noValidate>
          <h2>Your details</h2>
          <div className="auth__grid"><ProfileFields v={v} set={set} errors={errors} tried={tried} kind={kind} lockSap lockEmail lockOrg /></div>
          <p className="field__hint">Email{kind === "NMIMS" ? ", SAP ID" : ""}{kind === "EXTERNAL" ? ", college and city" : ""} can’t be changed here. Write to us if something is wrong.</p>
          <Err>{top}</Err>
          <div className="prof__actions">
            <button className="btn btn--solid" type="submit" disabled={!dirty || saving}>{saving ? "Saving…" : "Save changes"}</button>
            {note && <span className="prof__ok" role="status">{note}</span>}
          </div>
        </form>
      )}

      {tab === "security" && (
        <form className="auth__card prof__card prof__narrow" onSubmit={savePw} noValidate>
          <h2>Change password</h2>
          <p className="field__hint">You’ll be signed out everywhere and asked to sign in again.</p>
          <div className="auth__grid">
            <PasswordField label="Current password" value={pw.cur} onChange={(e) => { setPw({ ...pw, cur: e.target.value }); setPwNote(""); }} error={pwErr.current} autoComplete="current-password" />
            <PasswordField label="New password" value={pw.next} onChange={(e) => { setPw({ ...pw, next: e.target.value }); setPwNote(""); }} error={pwErr.next} autoComplete="new-password" hint="At least 8 characters." />
          </div>
          <div className="prof__actions">
            <Err>{pwErr.top}</Err>
            <button className="btn btn--ghost" type="submit" disabled={!pw.cur || !pw.next || pwBusy}>{pwBusy ? "Updating…" : "Update password"}</button>
            {pwNote && <span className="prof__ok" role="status">{pwNote}</span>}
          </div>
        </form>
      )}
    </div>
  );
}
