import { Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

// Wrap a page in <RequireAuth> to send logged-out visitors to /login.
function RequireAuth({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <p className="status">Checking your account...</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export default RequireAuth;
