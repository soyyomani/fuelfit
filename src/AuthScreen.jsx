import { useState } from "react";
import { Activity, CircleHelp } from "lucide-react";

function AuthScreen({ onAuthenticate, onRetry, unavailableMessage, notice }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const registering = mode === "register";

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onAuthenticate(mode, username.trim(), password);
    } catch (requestError) {
      setError(requestError.message || "Unable to sign in right now.");
    } finally {
      setBusy(false);
    }
  };

  return <main className="auth-page">
    <section className="auth-card">
      <div className="brand auth-brand"><div className="brand-mark"><Activity size={22}/></div><div><b>fuel<span>fit</span></b><small>YOUR DAILY NUTRITION</small></div></div>
      <span className="eyebrow">YOUR PRIVATE NUTRITION TRACKER</span>
      <h1>{registering ? "Create your account" : "Welcome back"}</h1>
      <p className="auth-intro">{registering ? "Create an account to save your profile and diary in your private cloud account." : "Sign in to sync your meals and progress across devices."}</p>

      {notice && <p className="auth-notice" role="status">{notice}</p>}
      {unavailableMessage && <div className="auth-warning"><CircleHelp size={17}/><span>{unavailableMessage}</span><button type="button" onClick={onRetry}>Retry</button></div>}
      {error && <p className="auth-error" role="alert">{error}</p>}

      <form className="auth-form" onSubmit={submit}>
        <label>Username<input autoComplete="username" minLength={3} maxLength={32} placeholder="Mani" required value={username} onChange={event=>setUsername(event.target.value)}/></label>
        <label>Password<input autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 10 : 1} maxLength={128} type="password" placeholder={registering ? "At least 10 characters" : "Your password"} required value={password} onChange={event=>setPassword(event.target.value)}/></label>
        <button className="primary-btn full-btn" type="submit" disabled={busy}>{busy ? "Please wait…" : registering ? "Create account" : "Sign in"}</button>
      </form>

      <p className="auth-switch">{registering ? "Already registered?" : "New to FuelFit?"} <button type="button" onClick={()=>{setMode(registering ? "login" : "register");setError("");}}>{registering ? "Sign in" : "Create account"}</button></p>
      <p className="auth-note">Choose your own password when you create the “Mani” account. Passwords are never stored in the browser or source code.</p>
    </section>
  </main>;
}

export default AuthScreen;
