export const horizon = 36;

// Month 1 is the first full forecast month. The round is a cash inflow, never revenue.
export function forecastRunway(plan) {
  const rows = [];
  let balance = plan.cash;
  let runway = null;
  let reserveMonth = null;
  let bridge = 0;
  let extraFor24 = 0;

  for (let month = 1; month <= horizon; month++) {
    const opening = balance;
    const funding = month === plan.close ? plan.round : 0;
    const headcount = plan.team + (month >= plan.hireMonth ? plan.hires : 0);
    const payroll = headcount * plan.cost;
    const oneOff = month === plan.spendMonth ? plan.spend : 0;
    const gross = payroll + plan.overhead + oneOff;
    const receipts = Math.round(plan.receipts * (1 + plan.growth / 100) ** (month - 1));
    const burn = gross - receipts;
    balance = opening + funding - burn;
    // A later sale or funding round cannot undo an earlier cash shortfall.
    if (runway === null && burn > 0 && balance <= 0) {
      runway = month - 1 + (opening + funding) / burn;
    }
    if (reserveMonth === null && (balance < plan.reserve || runway !== null)) reserveMonth = month;
    if (month < plan.close && plan.round > 0) bridge = Math.max(bridge, -balance);
    if (month <= 24) extraFor24 = Math.max(extraFor24, plan.reserve - balance);
    rows.push({ month, opening, funding, headcount, payroll, oneOff, gross, receipts, burn, balance });
  }

  return {
    rows, runway, reserveMonth, bridge, extraFor24,
    startRaise: reserveMonth === null ? null : Math.max(0, reserveMonth - plan.lead),
  };
}
