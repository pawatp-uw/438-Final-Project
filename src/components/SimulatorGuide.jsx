// "How the simulator works": why it's designed the way it is, and what you can and
// can't do. Shown on the start screen, and in a fold-out box on the simulator page.
//   showTitle   false inside the fold-out box, whose label already says the title
function SimulatorGuide({ showTitle = true }) {
  return (
    <div className="guide">
      {showTitle ? <h2>How the simulator works</h2> : null}
      <p>
        Practice investing with virtual money at real, live market prices. It works like My
        Portfolio, but nothing here is real or affects your real portfolio.
      </p>

      <h3>Why it works this way</h3>
      <p>
        Practice is only useful if it's realistic. If you could type any price or date, you could
        "buy" a stock at a price it never had and see a gain you could never really make. So
        trades here work the way they would at a real broker today: at the current price, with the
        cash you have, and with no undo.
      </p>

      <div className="guide-lists">
        <div>
          <h3>You can</h3>
          <ul className="can-list">
            <li>Start with any amount of virtual cash, and add or withdraw cash at any time</li>
            <li>Buy and sell U.S. stocks at their live price</li>
            <li>
              See your value, gains, allocation and history, worked out the same way as My
              Portfolio
            </li>
            <li>Reset the simulator to start over</li>
          </ul>
        </div>
        <div>
          <h3>You can't</h3>
          <ul className="cant-list">
            <li>Choose your own price: trades use the live price, looked up in the last 5 minutes</li>
            <li>Back-date a trade: every trade is dated today</li>
            <li>Spend more cash than you have, or sell shares you don't own</li>
            <li>Delete a single trade: like real trading, there's no undo (Reset starts over)</li>
            <li>Log dividends or fees: virtual stocks don't pay them</li>
          </ul>
        </div>
      </div>

      <p className="small muted">
        Outside market hours, the live price is the last price the stock traded at.
      </p>
    </div>
  );
}

export default SimulatorGuide;
