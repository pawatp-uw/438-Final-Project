import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../AuthContext";

function Signup() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState(null);
  const navigate = useNavigate();

  async function signUpUser(e) {
    e.preventDefault();
    setErrorMessage(null);
    try {
      // Firebase logs the new user in automatically
      await createUserWithEmailAndPassword(auth, email, password);
      navigate("/portfolio");
    } catch (error) {
      console.error(error.code, error.message);
      setErrorMessage(error.message);
    }
  }

  if (user) {
    return <Navigate to="/portfolio" replace />;
  }

  return (
    <main className="auth-page">
      <h1>Sign up</h1>
      <form onSubmit={signUpUser} className="auth-form">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={email} required
          onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password (6+ characters)</label>
        <input id="password" type="password" value={password} required minLength={6}
          onChange={(e) => setPassword(e.target.value)} />
        <button type="submit">Create account</button>
      </form>
      {errorMessage && <p className="error">{errorMessage}</p>}
      <p>
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </main>
  );
}

export default Signup;
