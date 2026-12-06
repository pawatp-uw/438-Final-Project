import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "../firebase";

function Profile() {
  // The logged-in user, or null if nobody is logged in (or we don't know yet)
  const [user, setUser] = useState(null);
  const navigate = useNavigate();

  // Keep track of who is logged in. Logged-out visitors go to /login.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setUser(user);
      } else {
        setUser(null);
        navigate("/login");
      }
    });
    // Stop listening when this page disappears from the screen
    return unsubscribe;
  }, []);

  function logOutUser() {
    // No navigate() needed: onAuthStateChanged fires after log out and sends us to /login
    signOut(auth).catch((error) => console.error("Error logging out", error));
  }

  if (user === null) {
    return <p className="status">Checking your account...</p>;
  }

  return (
    <main>
      <h1>Profile</h1>
      <div className="panel">
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Member since:</strong>{" "}
          {new Date(user.metadata.creationTime).toLocaleDateString()}</p>
        <button onClick={logOutUser}>Log out</button>
      </div>
    </main>
  );
}

export default Profile;
