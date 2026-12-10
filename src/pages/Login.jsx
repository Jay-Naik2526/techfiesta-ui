import { useState } from "react";
import { STATIC_MODE } from "../lib/catalogue.js";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { logIn, logOut, verifyOtp, resendOtp, changePassword, requestReset, verifyReset, completeReset, validatePassword, safeNext, takeFlash, useSession } from "../lib/auth.js";
import { PasswordField, OtpStep, Err } from "../components/AuthFields.jsx";
import { useFest } from "../data/fest.js";

/* what each account state that cannot use the site yet should tell the visitor */
const NOTICE = {
  PENDING_APPROVAL: ["Waiting for approval", "Your email is verified and your ID is with the organisers. We’ll email you as soon as your account is approved."],
  REJECTED: ["Application not approved", "The organisers couldn’t approve this application. To apply again, create an account with the same email and your current password and attach a clear ID."],
  STAFF: ["Staff account", "Staff accounts sign in through the Admin Portal, not on the public website."],
  RESET_PASSWORD: ["Password reset required", "An organiser asked you to reset your password. Use “Forgot password” below; we’ll email you a code."]
};

export default function Login() {
  const FEST = useFest();
  const { user, held, status, flash } = useSession();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [id, setId] = useState(""), [pw, setPw] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  const [mode, setMode] = useState(null), [email, setEmail] = useState("");
  const next = safeNext(params, "/profile");
  const q = params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : "";
  const m = mode || (held?.security_state === "MUST_CHANGE_PASSWORD" ? "change" : held ? "held" : "signin");
  if (STATIC_MODE) return <div className="page auth"><div className="auth__wrap"><p className="page-lead" role="status">Sign-in is not available in this preview.</p></div></div>;
  if (user && m !== "change") return <Navigate to={next} replace />;
  if (status === "loading") return <div className="page auth"><div className="auth__wrap"><p className="page-lead" role="status">Checking your session…</p></div></div>;

  const shell = (title, lead, body) => (
    <div className="page auth">
      <div className="auth__wrap">
        <header className="auth__head">
          <p className="eyebrow">{FEST.name} ’{FEST.edition.slice(2)}</p>
          <h1 className="page-title">{title}</h1>
          {lead && <p className="page-lead">{lead}</p>}
        </header>
        {body}
      </div>
    </div>
  );
  const reset = () => { setPw(""); setMode("signin"); setError(""); setNote(""); };
  const afterLogin = (r) => {
    if (r.next === "DONE") { nav(next, { replace: true }); return; }
    setEmail(r.email || "");
    if (r.next === "OTP") setMode("otp");
    else if (r.next === "CHANGE_PASSWORD") setMode("change");
    else setMode(r.next);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!id.trim() || !pw) { setError("Enter your email, SAP ID or Unique User ID, and your password."); return; }
    takeFlash(); setBusy(true); setError("");
    const r = await logIn(id, pw);
    setBusy(false);
    if (!(r.ok && r.next === "OTP")) setPw("");      // kept only for the automatic sign-in after the email code
    if (r.ok) afterLogin(r); else setError(r.error);
  };

  if (m === "otp") return shell("Verify your email", "Your account needs its email verified before you can sign in.",
    <OtpStep email={email} onVerify={(c) => verifyOtp(email, c)} onResend={() => resendOtp(email)} onVerified={async (r) => {
      if (r.state !== "ACTIVE") { setPw(""); setMode("PENDING_APPROVAL"); return; }
      const s = await logIn(email, pw);
      setPw("");
      if (s.ok && s.next === "DONE") nav(next, { replace: true }); else reset();
    }} />);

  if (m === "change") return shell("Choose a new password", "You’re using a temporary password. Set your own to continue; you’ll then sign in again.", <ChangeForm onDone={reset} onCancel={async () => { const o = await logOut(); if (!o.ok) { setError(o.error); return; } reset(); }} />);
  if (m === "forgot") return shell("Reset your password", null, <ForgotFlow initial={id} onDone={(msg) => { setNote(msg); setMode("signin"); }} onBack={reset} />);
  if (NOTICE[m]) return shell(NOTICE[m][0], NOTICE[m][1],
    <div className="auth__card">
      {m === "RESET_PASSWORD" && <button className="btn btn--solid btn--block" onClick={() => setMode("forgot")}>Reset my password</button>}
      <button className="btn btn--ghost btn--block" onClick={reset}>Back to sign in</button>
    </div>);
  if (m === "held") return shell("You’re signed in, but not ready yet", "This account can’t use the site until it is verified or approved.",
    <div className="auth__card"><button className="btn btn--ghost btn--block" onClick={async () => { const o = await logOut(); if (o.ok) reset(); else setError(o.error); }}>Sign out</button>{error && <p className="field__hint" role="alert">{error}</p>}</div>);

  return shell("Welcome back", params.get("next")?.startsWith("/register") ? "Sign in to register for events." : "Sign in to register and see your events.",
    <form className="auth__card" onSubmit={submit} noValidate>
      {(flash || note) && <p className="field__hint" role="status">{note || flash}</p>}
      <label className="field"><span>Email, SAP ID or Unique User ID</span><input value={id} onChange={(e) => { setId(e.target.value); setError(""); }} autoComplete="username" autoFocus /></label>
      <PasswordField value={pw} onChange={(e) => { setPw(e.target.value); setError(""); }} />
      <Err>{error}</Err>
      <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <p className="auth__alt"><button type="button" className="link" onClick={() => setMode("forgot")}>Forgot password?</button></p>
      <p className="auth__alt">New here? <TLink to={`/signup${q}`} className="link">Create an account</TLink></p>
    </form>);
}

/* MUST_CHANGE_PASSWORD: the restricted session may only change its password (then every session ends) */
function ChangeForm({ onDone, onCancel }) {
  const [cur, setCur] = useState(""), [nw, setNw] = useState(""), [err, setErr] = useState({}), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const n = validatePassword(nw); if (n) { setErr({ next: n }); return; }
    if (!cur) { setErr({ current: "Enter your temporary password." }); return; }
    setBusy(true);
    const r = await changePassword(cur, nw);
    setBusy(false);
    if (r.ok) onDone(); else setErr({ [r.field || "top"]: r.errors?.[r.field] || r.error });
  };
  return (
    <form className="auth__card" onSubmit={submit} noValidate>
      <PasswordField label="Temporary password" value={cur} onChange={(e) => { setCur(e.target.value); setErr({}); }} error={err.current} />
      <PasswordField label="New password" value={nw} onChange={(e) => { setNw(e.target.value); setErr({}); }} error={err.next} autoComplete="new-password" hint="At least 8 characters." />
      <Err>{err.top}</Err>
      <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Saving…" : "Set new password"}</button>
      <p className="auth__alt"><button type="button" className="link" onClick={onCancel}>Sign out instead</button></p>
    </form>
  );
}

/* forgotten password: identifier, then the emailed code, then the new password. The reset token lives in memory only. */
function ForgotFlow({ initial, onDone, onBack }) {
  const [step, setStep] = useState(1), [id, setId] = useState(initial), [token, setToken] = useState("");
  const [p1, setP1] = useState(""), [p2, setP2] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!id.trim()) { setErr("Enter your email, SAP ID or Unique User ID."); return; }
    setBusy(true); setErr("");
    const r = await requestReset(id);
    setBusy(false);
    if (r.ok) setStep(2); else setErr(r.error);
  };
  const finish = async (e) => {
    e.preventDefault();
    const n = validatePassword(p1); if (n) { setErr(n); return; }
    if (p1 !== p2) { setErr("The passwords don’t match."); return; }
    setBusy(true); setErr("");
    const r = await completeReset(token, p1, p2);
    setBusy(false);
    if (r.ok) onDone("Password updated. Sign in with your new password."); else setErr(r.errors?.reset_token || r.errors?.new_password || r.error);
  };
  if (step === 2) return <OtpStep email="your registered email address" intro="If an account matches, we emailed a 6-digit code to" onVerify={(c) => verifyReset(id, c)} onResend={() => requestReset(id)} onVerified={(r) => { setToken(r.token); setStep(3); }} />;
  if (step === 3) return (
    <form className="auth__card" onSubmit={finish} noValidate>
      <PasswordField label="New password" value={p1} onChange={(e) => { setP1(e.target.value); setErr(""); }} autoComplete="new-password" hint="At least 8 characters." />
      <PasswordField label="Confirm new password" value={p2} onChange={(e) => { setP2(e.target.value); setErr(""); }} autoComplete="new-password" />
      <Err>{err}</Err>
      <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Saving…" : "Set new password"}</button>
    </form>
  );
  return (
    <form className="auth__card" onSubmit={send} noValidate>
      <label className="field"><span>Email, SAP ID or Unique User ID</span><input value={id} onChange={(e) => { setId(e.target.value); setErr(""); }} autoFocus /></label>
      <Err>{err}</Err>
      <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
      <p className="auth__alt"><button type="button" className="link" onClick={onBack}>Back to sign in</button></p>
    </form>
  );
}
