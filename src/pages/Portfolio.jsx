import PortfolioPage from "./PortfolioPage";

// The user's real portfolio (route /portfolio).
// The page itself is PortfolioPage, which the simulator shares. type="real" means:
// you type the price and date of each transaction, and you can delete any of them.
//
// Portfolio and Simulator are separate components (instead of putting PortfolioPage
// straight into the routes) so that React treats them as different pages: moving from
// one to the other starts the page fresh instead of keeping the other one's data.
function Portfolio() {
  return <PortfolioPage type="real" />;
}

export default Portfolio;
