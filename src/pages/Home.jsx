import { Link } from "react-router-dom";

function Home() {
  return (
    <main className="home">
      <h1>See your whole investing story.</h1>
      <p>
        TrueGain brings your realized gains, unrealized gains, and cash
        movements into one dashboard, across every platform you use. Then
        practice new ideas with $10,000 in virtual money.
      </p>
      <div className="button-row">
        <Link to="/signup" className="button">
          Get started
        </Link>
        <Link to="/login" className="button secondary">
          Log in
        </Link>
      </div>
    </main>
  );
}

export default Home;
