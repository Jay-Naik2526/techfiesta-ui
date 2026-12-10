import { useMemo, useState } from "react";
import { STATIC_MODE } from "../lib/catalogue.js";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { signUp, signUpExternal, verifyOtp, resendOtp, logIn, logOut, validateProfile, validatePassword, safeNext, useSession } from "../lib/auth.js";
import { PasswordField, ProfileFields, OtpStep, Err, blankProfile } from "../components/AuthFields.jsx";
import { useFest } from "../data/fest.js";

const MAX_DOC = 5 * 1024 * 1024;   // the server's default limit; it enforces the configured one

export default function Signup() {
  const FEST = useFest();
  const { user, held, status } = useSession();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [kind, setKind] = useState("NMIMS");
  const [v, setV] = useState(blankProfile), [pw, setPw] = useState(""), [pw2, setPw2] = useState(""), [consent, setConsent] = useState(false), [file, setFile] = useState(null);
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [server, setServer] = useState({}), [top, setTop] = useState("");
  const [step, setStep] = useState("form"), [email, setEmail] = useState("");
  const next = safeNext(params, "/events");
  const q = params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : "";
  const errors = useMemo(() => ({
    ...validateProfile(v, kind),
    ...(validatePassword(pw) ? { pw: validatePassword(pw) } : {}), ...(pw2 !== pw ? { pw2: "The passwords don’t match." } : {}),
    ...(!consent ? { consent: "Please tick this box to continue." } : {}),
    ...(kind === "EXTERNAL" && !file ? { doc: "Attach your college ID (JPEG, PNG or PDF)." } : {}),
    ...server
  }), [v, pw, pw2, consent, file, kind, server]);
  if (STATIC_MODE) return <div className="page auth"><div className="auth__wrap"><p className="page-lead" role="status">Sign-in is not available in this preview.</p></div></div>;
  if (user && step === "form") return <Navigate to={next} replace />;

  const clear = () => { setServer({}); setTop(""); };
  const set = (k) => (e) => { setV((x) => ({ ...x, [k]: e.target.value })); clear(); };
  const pick = (e) => {
    const f = e.target.files?.[0] || null; clear();
    if (f && f.size > MAX_DOC) { setFile(null); setServer({ doc: "That file is too large (5 MB at most)." }); return; }
    setFile(f);
  };
  const submit = async (e) => {
    e.preventDefault(); setTried(true);
    if (Object.keys(errors).length) return;
    setBusy(true); setTop("");
    if (held) { const o = await logOut(); if (!o.ok) { setBusy(false); setTop(o.error); return; } }        // a leftover pending session would block every sign-up call
    const r = kind === "EXTERNAL" ? await signUpExternal(v, pw, consent, file) : await signUp(v, pw, consent);
    setBusy(false);
    if (r.ok) { setEmail(r.email); setStep("otp"); return; }
    const errs = r.errors || {}, map = { password: "pw", id_document: "doc" }, out = {};
    for (const [k, m] of Object.entries(errs)) out[map[k] || k] = Array.isArray(m) ? m[0] : m;
    setServer(out);
    if (!Object.keys(out).length) setTop(r.error);
  };

  /* after the code is accepted: NMIMS accounts are active at once (sign in with the password just typed); external ones wait for approval */
  const verified = async (r) => {
    if (r.state === "ACTIVE") {
      const s = await logIn(email, pw);
      setPw(""); setPw2("");
      if (s.ok && s.next === "DONE") { nav(next, { replace: true }); return; }
      nav(`/login${q}`, { replace: true }); return;
    }
    setPw(""); setPw2("");
    setStep("approval");
  };

  const head = (title, lead) => (
    <header className="auth__head">
      <p className="eyebrow">{FEST.name} ’{FEST.edition.slice(2)}</p>
      <h1 className="page-title">{title}</h1>
      <p className="page-lead">{lead}</p>
    </header>
  );

  if (step === "otp") return (
    <div className="page auth"><div className="auth__wrap">
      {head("Verify your email", "One quick step to finish creating your account.")}
      <OtpStep email={email} onVerify={(c) => verifyOtp(email, c)} onResend={() => resendOtp(email)} onVerified={verified} />
    </div></div>
  );
  if (step === "approval") return (
    <div className="page auth"><div className="auth__wrap">
      {head("Email verified", "Thanks. Your application is now waiting for the organisers to check your ID. We’ll email you when it’s approved.")}
      <div className="auth__card"><TLink to="/" className="btn btn--solid btn--block">Back to home</TLink></div>
    </div></div>
  );

  return (
    <div className="page auth">
      <div className="auth__wrap auth__wrap--wide">
        {head("Create your account", kind === "NMIMS" ? "One account to register for events once registration opens. Use the SAP ID on your college card." : "For students from other colleges. An organiser checks your ID before your account is approved.")}
        <form className="auth__card" onSubmit={submit} noValidate>
          <div className="prof__tabs" role="group" aria-label="Account type">
            {[["NMIMS", "NMIMS student"], ["EXTERNAL", "Other college"]].map(([k, t]) => <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? "is-on" : ""} onClick={() => { setKind(k); clear(); }}>{t}</button>)}
          </div>
          <div className="auth__grid">
            <ProfileFields v={v} set={set} errors={errors} tried={tried} kind={kind} />
            {kind === "EXTERNAL" && (
              <label className="field"><span>College ID (JPEG, PNG or PDF, up to 5 MB)</span><input type="file" accept="image/jpeg,image/png,application/pdf" onChange={pick} /><Err>{tried ? errors.doc : null}</Err></label>
            )}
            <PasswordField label="Password" value={pw} onChange={(e) => { setPw(e.target.value); clear(); }} error={tried ? errors.pw : null} autoComplete="new-password" hint="At least 8 characters." />
            <PasswordField label="Confirm password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={tried ? errors.pw2 : null} autoComplete="new-password" />
          </div>
          <label className="field"><span><input type="checkbox" checked={consent} onChange={(e) => { setConsent(e.target.checked); clear(); }} /> I agree to the privacy notice.</span><Err>{tried ? errors.consent : null}</Err></label>
          <Err>{top}</Err>
          <button className="btn btn--solid btn--block" type="submit" disabled={busy || status === "loading"}>{busy ? "Creating account…" : "Create account"}</button>
          <p className="auth__alt">Already have an account? <TLink to={`/login${q}`} className="link">Sign in</TLink></p>
        </form>
      </div>
    </div>
  );
}
