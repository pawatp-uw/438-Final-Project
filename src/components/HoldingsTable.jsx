import {
  formatGain,
  formatMoney,
  formatPercent,
  formatShares,
  gainClass,
} from "../lib/format";

// One row per stock the user still owns (the holdings list from computePortfolio()).
function HoldingsTable({ holdings }) {
  if (holdings.length === 0) {
    return <p className="muted">You don't own any stocks right now. Add a buy to see it here.</p>;
  }

  // Are any prices just the last price the user traded at (no live price yet)?
  const lastTradeHoldings = holdings.filter((holding) => holding.priceSource === "last-trade");
  const usesLastTrade = lastTradeHoldings.length > 0;

  return (
    <>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Stock</th>
              <th scope="col" className="number">Shares</th>
              <th scope="col" className="number">Avg cost</th>
              <th scope="col" className="number">Price</th>
              <th scope="col" className="number">Value</th>
              <th scope="col" className="number">Unrealized gain</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((holding) => (
              <tr key={holding.symbol}>
                <th scope="row">{holding.symbol}</th>
                <td className="number">{formatShares(holding.shares)}</td>
                <td className="number">{formatMoney(holding.averageCost)}</td>
                <td className="number">
                  {formatMoney(holding.price)}
                  {holding.priceSource === "last-trade" ? "*" : ""}
                </td>
                <td className="number">{formatMoney(holding.marketValue)}</td>
                <td className={"number " + gainClass(holding.unrealizedGain)}>
                  {formatGain(holding.unrealizedGain)}
                  <br />
                  <span className="small">{formatPercent(holding.unrealizedPercent)}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {usesLastTrade ? (
        <p className="small muted">* No live price, so this is the last price you traded at.</p>
      ) : null}
    </>
  );
}

export default HoldingsTable;
