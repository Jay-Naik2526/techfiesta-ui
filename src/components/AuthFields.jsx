import { useEffect, useState } from "react";
import { get } from "../lib/api.js";
import { YEARS } from "../lib/auth.js";

export { YEARS };
export const blankProfile = { name: "", email: "", phone: "", sap: "", campus: "", campusOther: "", program: "", year: "", institution: "", city: "" };

export function Err({ children }) { return children ? <span className="field__err" role="alert">{children}</span> : null; }

/* The campus list is maintained by an Admin and served by the backend (GET /api/fest, public). Fetched once per page load. */
let campusP = null;
const loadCampuses = () => (campusP ||= get("/fest").then((r) => { if (!r.ok) { campusP = null; return null; } return (r.data?.fest?.campuses || []).map((c) => c.name); }));
export function useCampuses() {
  const [list, setList] = useState(null), [failed, setFailed] = useState(false), [n, setN] = useState(0);
  useEffect(() => { let on = true; loadCampuses().then((l) => { if (!on) return; if (l) { setList(l); setFailed(false); } else setFailed(true); }); return () => { on = false; }; }, [n]);
  return { campuses: list, failed, retry: () => setN((x) => x + 1) };
}

/* password with a show/hide toggle */
export function PasswordField({ label = "Password", value, onChange, error, autoComplete = "current-password", hint }) {
  const [show, setShow] = useState(false);
  return (
    <label className="field">
      <span>{label}</span>
      <span className="pw">
        <input type={show ? "text" : "password"} value={value} onChange={onChange} autoComplete={autoComplete} />
        <button type="button" onClick={() => setShow((s) => !s)} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
      </span>
      {hint && !error && <small className="field__hint">{hint}</small>}
      <Err>{error}</Err>
    </label>
  );
}

/* the details shared by sign up and the profile page. `tried` turns error messages on.
   kind "EXTERNAL" swaps SAP ID and campus for institution and city. lockSap / lockEmail: shown but not editable. */
export function ProfileFields({ v, set, errors, tried, lockSap, lockEmail, kind = "NMIMS", lockOrg }) {
  const e = (k) => (tried ? errors[k] : null);
  const { campuses, failed, retry } = useCampuses();
  const options = campuses ? (v.campus && !campuses.includes(v.campus) ? [...campuses, v.campus] : campuses) : (v.campus ? [v.campus] : []);
  return (
    <>
      <label className="field"><span>Full name</span><input value={v.name} onChange={set("name")} autoComplete="name" /><Err>{e("name")}</Err></label>
      {kind === "NMIMS" && <label className="field"><span>SAP ID</span><input value={v.sap} onChange={set("sap")} inputMode="numeric" autoComplete="off" disabled={lockSap} placeholder="e.g. 70012345678" /><Err>{e("sap")}</Err></label>}
      <label className="field"><span>Email</span><input type="email" value={v.email} onChange={set("email")} autoComplete="email" disabled={lockEmail} /><Err>{e("email")}</Err></label>
      <label className="field"><span>Mobile</span><input type="tel" inputMode="numeric" value={v.phone} onChange={set("phone")} autoComplete="tel" placeholder="98xxxxxxxx" /><Err>{e("phone")}</Err></label>
      {kind === "NMIMS" ? (
        <label className="field"><span>NMIMS campus</span>
          <select value={v.campus} onChange={set("campus")}><option value="">{campuses && !campuses.length && !v.campus ? "Campus list not available yet" : campuses || v.campus ? "Choose…" : failed ? "Couldn’t load campuses" : "Loading…"}</option>{options.map((c) => <option key={c}>{c}</option>)}</select>
          {failed && !campuses && <small className="field__hint">The campus list didn’t load. <button type="button" className="link" onClick={retry}>Try again</button></small>}
          <Err>{e("campus")}</Err>
        </label>
      ) : (
        <>
          <label className="field"><span>College or institution</span><input value={v.institution} onChange={set("institution")} autoComplete="organization" disabled={lockOrg} /><Err>{e("institution")}</Err></label>
          <label className="field"><span>City</span><input value={v.city} onChange={set("city")} autoComplete="address-level2" disabled={lockOrg} /><Err>{e("city")}</Err></label>
        </>
      )}
      {kind === "NMIMS" && v.campus === "Other" && (
        <label className="field"><span>Which campus or college?</span><input value={v.campusOther} onChange={set("campusOther")} autoComplete="organization" placeholder="Name of your campus or college" /><Err>{e("campusOther")}</Err></label>
      )}
      <label className="field"><span>Programme <i>(optional)</i></span><input value={v.program} onChange={set("program")} placeholder="B.Tech CSE, MBA Tech…" /><Err>{e("program")}</Err></label>
      <label className="field"><span>Year</span>
        <select value={v.year} onChange={set("year")}><option value="">Choose…</option>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
        <Err>{e("year")}</Err>
      </label>
    </>
  );
}

/* 6-digit email code. `onVerify(code)` and `onResend()` return the auth result shape { ok, error, ... }. */
export function OtpStep({ email, onVerify, onResend, onVerified, intro }) {
  const [code, setCode] = useState(""), [err, setErr] = useState(""), [note, setNote] = useState(""), [busy, setBusy] = useState(false), [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait((w) => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) { setErr("Enter the 6-digit code from your email."); return; }
    setBusy(true); setErr(""); setNote("");
    const r = await onVerify(code);
    setBusy(false);
    if (r.ok) onVerified(r); else setErr(r.errors?.otp || r.error);
  };
  const resend = async () => {
    setErr(""); setNote(""); setBusy(true);
    const r = await onResend();
    setBusy(false);
    if (r.ok) { setNote("If that address has an account waiting, a new code is on its way."); setWait(30); } else setErr(r.error);
  };
  return (
    <form className="auth__card" onSubmit={submit} noValidate>
      <p className="page-lead">{intro || "We emailed a 6-digit code to"} <b>{email}</b>. It expires soon.</p>
      <label className="field"><span>Verification code</span><input value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setErr(""); }} inputMode="numeric" autoComplete="one-time-code" autoFocus /></label>
      <Err>{err}</Err>
      {note && <p className="field__hint" role="status">{note}</p>}
      <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Checking…" : "Verify email"}</button>
      <p className="auth__alt">Didn’t get it? <button type="button" className="link" onClick={resend} disabled={busy || wait > 0}>{wait > 0 ? `Resend in ${wait}s` : "Send a new code"}</button></p>
    </form>
  );
}
