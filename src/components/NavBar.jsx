import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";

function NavBar() {
  // The logged-in user, or null. Decides which links to show.
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return unsubscribe;
  }, []);

  return (
    <header className="navbar">
      <Link to="/" className="logo">
        TrueGain
      </Link>
      <nav>
        {user ? (
          <>
            <NavLink to="/portfolio">My Portfolio</NavLink>
            {/* sim-link makes this tab purple when it's active, to match the simulator page */}
            <NavLink to="/simulator" className="sim-link">
              Simulator
            </NavLink>
            <NavLink to="/profile">Profile</NavLink>
          </>
        ) : (
          <>
            <NavLink to="/login">Log in</NavLink>
            <NavLink to="/signup">Sign up</NavLink>
          </>
        )}
      </nav>
    </header>
  );
}

export default NavBar;
