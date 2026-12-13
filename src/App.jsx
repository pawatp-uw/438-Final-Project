import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import NavBar from "./components/NavBar";
import Home from "./pages/Home";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import Portfolio from "./pages/Portfolio";
import Simulator from "./pages/Simulator";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";

// Portfolio, Simulator and Profile each check who is logged in
// and send logged-out visitors to /login (same pattern as Lounge.jsx in class).
function App() {
  return (
    <Router>
      <NavBar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/portfolio" element={<Portfolio />} />
        <Route path="/simulator" element={<Simulator />} />
        <Route path="/profile" element={<Profile />} />
        {/* Catch-all 404 route */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      <footer className="site-footer">
        <p>
          TrueGain · HCDE 438 final project · Prices from{" "}
          <a href="https://twelvedata.com" target="_blank" rel="noreferrer">
            Twelve Data
          </a>{" "}
          · Not financial advice
        </p>
      </footer>
    </Router>
  );
}

export default App;
