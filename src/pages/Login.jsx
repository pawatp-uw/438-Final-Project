import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { friendlyAuthError } from "../lib/authErrors";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState(null);
  // true while waiting for Firebase, so the button can't be clicked twice
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function loginUser(e) {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/portfolio");
    } catch (error) {
      console.error(error.code, error.message);
      setErrorMessage(friendlyAuthError(error));
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <p className="auth-brand">TrueGain</p>
        <h1>Welcome back</h1>
        <p className="muted auth-subtitle">Log in to see your portfolio.</p>
        <form onSubmit={loginUser} className="auth-form">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} required autoComplete="email"
            onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="password">Password</label>
          <input id="password" type="password" value={password} required
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" disabled={submitting}>
            {submitting ? "Logging in..." : "Log in"}
          </button>
        </form>
        {/* role="alert" makes screen readers read the error out as soon as it appears */}
        {errorMessage && <p className="error" role="alert">{errorMessage}</p>}
        <p className="auth-switch">
          New to TrueGain? <Link to="/signup">Sign up</Link>
        </p>
      </div>
    </main>
  );
}

export default Login;
