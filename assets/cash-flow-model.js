// Years 1..term generate credits. Issuance can run past the last operating year.
export function projectCashFlow(inputs) {
  const { price, volume, reserve, interval, delay, term, setup, operating, verification, rate } = inputs;
  const rows = [];
  let balance = 0;
  let funding = 0;
  let fundingYear = 0;
  let lastDeficit = -1;
  let discountedCosts = 0;
  let discountedCredits = 0;

  for (let year = 0; year <= term + delay; year++) {
    const operatingYear = year > 0 && year <= term;
    const vintageEnd = year - delay;
    const issuance = vintageEnd > 0 && (vintageEnd % interval === 0 || vintageEnd === term);
    // The last batch may be shorter than a full verification cycle.
    const batchYears = issuance ? (vintageEnd % interval || interval) : 0;
    const credits = Math.floor(batchYears * volume * (100 - reserve) / 100);
    const revenue = credits * price;
    const costs = (year === 0 ? setup : 0) + (operatingYear ? operating : 0)
      + (issuance ? verification : 0);
    const net = revenue - costs;
    const factor = (1 + rate / 100) ** -year;
    discountedCosts += costs * factor;
    discountedCredits += credits * factor;

    // Expenses have to be covered before sale proceeds arrive that year.
    if (costs - balance > funding) {
      funding = costs - balance;
      fundingYear = year;
    }
    balance += net;
    if (balance < -1e-7) lastDeficit = year;
    rows.push({ year, gross: operatingYear ? volume : 0, credits, revenue, costs, net, balance, pv: net * factor });
  }

  return {
    rows, funding, fundingYear,
    payback: lastDeficit === rows.length - 1 ? null : lastDeficit + 1,
    npv: discountedCredits * price - discountedCosts,
    breakEven: discountedCredits ? discountedCosts / discountedCredits : null,
  };
}
