import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";

// One place that tracks who is logged in, so every page doesn't
// need its own onAuthStateChanged listener (like Lounge.jsx did in class).
const AuthContext = createContext({ user: null, loading: true });

export function AuthProvider({ children }) {
  // The logged-in Firebase user, or null
  const [user, setUser] = useState(null);
  // True until Firebase has told us whether someone is logged in
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

// Use inside any component: const { user, loading } = useAuth();
export function useAuth() {
  return useContext(AuthContext);
}
