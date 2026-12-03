import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { useAuth } from "../AuthContext";

function Profile() {
  const { user } = useAuth();

  function logOutUser() {
    // RequireAuth sends the user to /login once Firebase reports the log out
    signOut(auth).catch((error) => console.error("Error logging out", error));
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
