import { useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { signUp, validateProfile, validatePassword, safeNext, useAuth } from "../lib/auth.js";
import { PasswordField, ProfileFields, Err, blankProfile } from "../components/AuthFields.jsx";

export default function Signup() {
  const user = useAuth();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [v, setV] = useState(blankProfile), [pw, setPw] = useState(""), [pw2, setPw2] = useState("");
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [server, setServer] = useState({});
  const next = safeNext(params, "/events");
  const q = params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : "";
  const errors = useMemo(() => ({ ...validateProfile(v), ...(validatePassword(pw) ? { pw: validatePassword(pw) } : {}), ...(pw2 !== pw ? { pw2: "The passwords don’t match." } : {}), ...server }), [v, pw, pw2, server]);
  if (user) return <Navigate to={next} replace />;

  const set = (k) => (e) => { setV((x) => ({ ...x, [k]: e.target.value })); setServer({}); };
  const submit = async (e) => {
    e.preventDefault(); setTried(true);
    if (Object.keys(errors).length) return;
    setBusy(true);
    const r = await signUp(v, pw);
    setBusy(false);
    if (r.ok) nav(next, { replace: true }); else setServer({ [r.field]: r.error });
  };

  return (
    <div className="page auth">
      <div className="auth__wrap auth__wrap--wide">
        <header className="auth__head">
          <p className="eyebrow">Techfiesta ’26</p>
          <h1 className="page-title">Create your account</h1>
          <p className="page-lead">One account to register for events and keep your passes. Use the SAP ID on your college card.</p>
        </header>
        <form className="auth__card" onSubmit={submit} noValidate>
          <div className="auth__grid">
            <ProfileFields v={v} set={set} errors={errors} tried={tried} />
            <PasswordField label="Password" value={pw} onChange={(e) => setPw(e.target.value)} error={tried ? errors.pw : null} autoComplete="new-password" hint="At least 8 characters." />
            <PasswordField label="Confirm password" value={pw2} onChange={(e) => setPw2(e.target.value)} error={tried ? errors.pw2 : null} autoComplete="new-password" />
          </div>
          <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
          <p className="auth__alt">Already have an account? <TLink to={`/login${q}`} className="link">Sign in</TLink></p>
          <p className="auth__note">Preview build: your account is stored in this browser only until the real sign-in goes live.</p>
        </form>
      </div>
    </div>
  );
}
