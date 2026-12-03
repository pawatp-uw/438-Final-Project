import { Link, NavLink } from "react-router-dom";
import { useAuth } from "../AuthContext";

function NavBar() {
  const { user } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="logo">
        TrueGain
      </Link>
      <nav>
        {user ? (
          <>
            <NavLink to="/portfolio">My Portfolio</NavLink>
            <NavLink to="/simulator">Simulator</NavLink>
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
