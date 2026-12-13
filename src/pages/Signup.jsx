import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { friendlyAuthError } from "../lib/authErrors";

function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState(null);
  // true while waiting for Firebase, so the button can't be clicked twice
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function signUpUser(e) {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      // Firebase logs the new user in automatically
      await createUserWithEmailAndPassword(auth, email, password);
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
        <h1>Create your account</h1>
        <p className="muted auth-subtitle">Track your real gains and practice with virtual money.</p>
        <form onSubmit={signUpUser} className="auth-form">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} required autoComplete="email"
            onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="password">Password (6+ characters)</label>
          <input id="password" type="password" value={password} required minLength={6}
            autoComplete="new-password"
            onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" disabled={submitting}>
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>
        {/* role="alert" makes screen readers read the error out as soon as it appears */}
        {errorMessage && <p className="error" role="alert">{errorMessage}</p>}
        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </main>
  );
}

export default Signup;
