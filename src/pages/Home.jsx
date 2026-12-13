import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase";
import StatCard from "../components/StatCard";

// The three things TrueGain does, shown as cards under the headline
const FEATURES = [
  {
    icon: "📒",
    title: "Track every trade",
    text: "Log buys, sells, deposits, dividends, and fees from any app you invest with.",
  },
  {
    icon: "📈",
    title: "See your true gain",
    text: "Split what you've already locked in from what's still riding on today's prices.",
  },
  {
    icon: "🧪",
    title: "Practice risk-free",
    text: "Try ideas in the simulator with virtual money at real, live prices.",
  },
];

function Home() {
  // The logged-in user, or null. Logged-in users get links to their pages instead of "Get started".
  const [user, setUser] = useState(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setUser(user);
    });
    return unsubscribe;
  }, []);

  return (
    <main className="home">
      <section className="home-hero">
        <div>
          <h1>See your whole investing story.</h1>
          <p className="home-intro">
            TrueGain brings your realized gains, unrealized gains, and cash movements into
            one dashboard, across every platform you use. Then practice new ideas with as
            much virtual money as you like.
          </p>
          {user ? (
            <div className="button-row">
              <Link to="/portfolio" className="button">
                Go to my portfolio
              </Link>
              <Link to="/simulator" className="button secondary">
                Open the simulator
              </Link>
            </div>
          ) : (
            <div className="button-row">
              <Link to="/signup" className="button">
                Get started
              </Link>
              <Link to="/login" className="button secondary">
                Log in
              </Link>
            </div>
          )}
        </div>

        {/* A made-up example of the dashboard, so visitors can see what they'll get */}
        <div className="panel home-preview" aria-label="Example dashboard">
          <p className="preview-label">Example</p>
          <StatCard hero label="Value" value="$24,580.00" detail="$3,210.00 cash" />
          <div className="preview-row">
            <StatCard label="Realized gain" value="+$842.10" valueClass="gain" />
            <StatCard label="Unrealized gain" value="+$2,278.30" valueClass="gain" />
          </div>
        </div>
      </section>

      <section className="features" aria-label="Features">
        {FEATURES.map((feature) => (
          <div className="panel feature" key={feature.title}>
            <span className="feature-icon" aria-hidden="true">
              {feature.icon}
            </span>
            <h2>{feature.title}</h2>
            <p>{feature.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

export default Home;
