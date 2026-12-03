import { Link } from "react-router-dom";

function NotFound() {
  return (
    <main>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Back to TrueGain</Link>
      </p>
    </main>
  );
}

export default NotFound;
