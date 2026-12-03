import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../AuthContext";

function Login() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState(null);
  const navigate = useNavigate();

  async function loginUser(e) {
    e.preventDefault();
    setErrorMessage(null);
    try {
      await signInWithEmailAndPassword(auth, email, password);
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
      <h1>Log in</h1>
      <form onSubmit={loginUser} className="auth-form">
        <label htmlFor="email">Email</label>
        <input id="email" type="email" value={email} required
          onChange={(e) => setEmail(e.target.value)} />
        <label htmlFor="password">Password</label>
        <input id="password" type="password" value={password} required
          onChange={(e) => setPassword(e.target.value)} />
        <button type="submit">Log in</button>
      </form>
      {errorMessage && <p className="error">{errorMessage}</p>}
      <p>
        New to TrueGain? <Link to="/signup">Sign up</Link>
      </p>
    </main>
  );
}

export default Login;
