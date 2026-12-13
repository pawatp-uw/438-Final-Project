import PortfolioPage from "./PortfolioPage";

// The practice simulator (route /simulator).
// It's the same page as My Portfolio (PortfolioPage), with type="sim": trades use the
// live price and today's date, you can't spend more cash than you have, and Reset
// replaces deleting. See PortfolioPage.jsx for the full list of differences.
function Simulator() {
  return <PortfolioPage type="sim" />;
}

export default Simulator;
