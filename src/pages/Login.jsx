import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { TLink } from "../lib/app.jsx";
import { logIn, safeNext, useAuth } from "../lib/auth.js";
import { PasswordField, Err } from "../components/AuthFields.jsx";

export default function Login() {
  const user = useAuth();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [id, setId] = useState(""), [pw, setPw] = useState("");
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const next = safeNext(params, "/profile");
  const q = params.get("next") ? `?next=${encodeURIComponent(params.get("next"))}` : "";
  if (user) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    if (!id.trim() || !pw) { setError("Enter your email or SAP ID, and your password."); return; }
    setBusy(true);
    const r = await logIn(id, pw);
    setBusy(false);
    if (r.ok) nav(next, { replace: true }); else setError(r.error);
  };

  return (
    <div className="page auth">
      <div className="auth__wrap">
        <header className="auth__head">
          <p className="eyebrow">Techfiesta ’26</p>
          <h1 className="page-title">Welcome back</h1>
          <p className="page-lead">{params.get("next")?.startsWith("/register") ? "Sign in to register for events." : "Sign in to register and see your events."}</p>
        </header>
        <form className="auth__card" onSubmit={submit} noValidate>
          <label className="field"><span>Email or SAP ID</span><input value={id} onChange={(e) => { setId(e.target.value); setError(""); }} autoComplete="username" autoFocus /></label>
          <PasswordField value={pw} onChange={(e) => { setPw(e.target.value); setError(""); }} />
          <Err>{error}</Err>
          <button className="btn btn--solid btn--block" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="auth__alt">New here? <TLink to={`/signup${q}`} className="link">Create an account</TLink></p>
        </form>
      </div>
    </div>
  );
}
