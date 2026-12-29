import { forecastRunway, horizon } from "./runway-model.js";
import { addHelp, byId, chartModes, compact, downloadCSV, money, showChart } from "./finance-ui.js";

const form = byId("assumptions");
const chart = byId("chart");
const today = new Date();
const dates = Array.from({ length: horizon + 1 }, (_, i) =>
  new Date(today.getFullYear(), today.getMonth() + i, 1)
    .toLocaleDateString("en-US", { month: "short", year: "numeric" }));
byId("dates").textContent = `${dates[1]} – ${dates[horizon]}`;
form.querySelectorAll("select[data-month]").forEach(select => {
  for (let i = 1; i <= horizon; i++) {
    const selected = i === Number(select.dataset.month);
    select.add(new Option(dates[i], i, selected, selected));
  }
});
addHelp(document.querySelector(".runway"));

let mode = "balance";
let current;
const short = value => compact.format(value);
const startDate = month => month === null ? "Not flagged" : month <= 1 ? "Now" : dates[month];
const runwayText = months => {
  if (months === null) return `${horizon}+ mo`;
  if (months > 0 && months < .1) return "<0.1 mo";
  return `${Number(months.toFixed(1))} mo`;
};

function renderSummary(plan, result) {
  const { rows, runway, startRaise, reserveMonth, bridge } = result;
  const first = rows[0];
  byId("runway").textContent = runwayText(runway);
  byId("until").textContent = runway === null ? `Through ${dates[horizon]}` : `Cash out: ${dates[Math.max(1, Math.ceil(runway))]}`;
  byId("burn").textContent = short(first.burn);
  byId("gross").textContent = `${short(first.gross)} gross · ${dates[1]}`;
  byId("raise").textContent = startDate(startRaise);
  byId("lead-label").textContent = reserveMonth ? `Reserve alert: ${dates[reserveMonth]}` : "Within 36 months";
  byId("hire-note").textContent = plan.hires ? `+${plan.hires} · ${dates[plan.hireMonth]}` : "No hires";
  byId("spend-note").textContent = plan.spend ? short(plan.spend) : "None";
  byId("lead-note").textContent = `${plan.lead} mo · ${short(plan.reserve)}`;

  const sentences = [];
  if (bridge > 0) {
    sentences.push(`The ${dates[plan.close]} round arrives too late. You need <strong>${money(bridge)}</strong> before it closes to cover the shortfall.`);
  } else if (plan.round && runway !== null && runway <= plan.close - 1) {
    sentences.push(`Cash reaches zero just before the ${dates[plan.close]} round. There is no cushion for a delay.`);
  } else if (runway === null) {
    sentences.push("Cash lasts through the 36-month forecast.");
  } else {
    const basis = plan.round ? `With the ${short(plan.round)} round in ${dates[plan.close]}` : "At this spending pace";
    sentences.push(`${basis}, cash runs out in <strong>${dates[Math.max(1, Math.ceil(runway))]}</strong>.`);
  }
  if (reserveMonth !== null) {
    const limit = plan.reserve ? `below the ${short(plan.reserve)} reserve` : "to zero";
    if (reserveMonth <= plan.lead) {
      sentences.push(`Cash falls ${limit} in ${dates[reserveMonth]}. A ${plan.lead}-month raise starting now may be too late.`);
    } else {
      const timing = startRaise <= 1 ? "now" : `by ${dates[startRaise]}`;
      sentences.push(`Start fundraising <strong>${timing}</strong> to allow ${plan.lead} months before cash falls ${limit} in ${dates[reserveMonth]}.`);
    }
  } else {
    const lowest = Math.min(...rows.map(row => row.balance));
    sentences.push(`Your lowest month-end balance is <strong>${money(lowest)}</strong>, covering your ${money(plan.reserve)} reserve.`);
  }
  const readout = byId("readout");
  readout.innerHTML = sentences.join(" ");
  readout.classList.toggle("negative", (startRaise !== null && startRaise <= 1) || bridge > 0);
}

function renderMonthly(plan, result) {
  byId("monthly").innerHTML = result.rows.map(row => `<tr>
    <th scope="row">${dates[row.month]}</th><td>${money(row.opening)}</td><td>${money(row.funding)}</td>
    <td>${money(row.receipts)}</td><td>${row.headcount}</td><td>${money(row.payroll)}</td>
    <td>${money(plan.overhead)}</td><td>${money(row.oneOff)}</td><td>${money(row.gross)}</td>
    <td>${money(row.burn)}</td><td class="${row.balance < 0 ? "negative" : ""}">${money(row.balance)}</td></tr>`).join("");
}

function drawChart() {
  const { plan, result: { rows } } = current;
  const cash = mode === "balance";
  const width = chart.clientWidth;
  if (!width) return;
  const left = 68, right = width - 16, top = 32, bottom = chart.clientHeight - 32;
  const values = rows.map(r => r[mode]);
  const beforeRound = rows[plan.close - 1].opening;
  const limits = cash ? [plan.cash, beforeRound + plan.round, plan.reserve, ...values] : values;
  const min = Math.min(0, ...limits);
  const max = Math.max(0, ...limits);
  const rough = (max - min || 100) / 5;
  const scale = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].find(n => n * scale >= rough) * scale;
  const lo = Math.floor(min / step) * step;
  const hi = max === min ? 100 : Math.ceil(max / step) * step;
  const dx = (right - left) / horizon;
  const x = i => left + dx * i;
  const y = v => top + (hi - v) * (bottom - top) / (hi - lo);
  const zero = y(0);
  const stride = width < 480 ? 12 : 6;
  let svg = "";
  for (let v = lo; v <= hi; v += step) {
    svg += `<path d="M${left} ${y(v)}H${right}" class="${v ? "cf-gridline" : "cf-zero"}"/>
      <text x="${left - 8}" y="${y(v) + 5}" text-anchor="end">${short(v)}</text>`;
  }
  for (let i = 0; i <= horizon; i += stride) {
    svg += `<text x="${x(i)}" y="${bottom + 24}" text-anchor="${i === horizon ? "end" : "middle"}">${i ? `Mo ${i}` : "Start"}</text>`;
  }

  if (cash) {
    const split = (zero - top) / (bottom - top);
    let path = `M${x(0)} ${y(plan.cash)}`;
    for (const row of rows) {
      if (row.funding) path += `V${y(row.opening + row.funding)}`;
      path += `L${x(row.month)} ${y(row.balance)}`;
    }
    svg += `<defs><linearGradient id="cash-color" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bottom}">
      <stop offset="${split}" stop-color="var(--gain)"/><stop offset="${split}" stop-color="var(--loss)"/>
      </linearGradient></defs>
      <path d="${path} V${zero}H${left}Z" fill="url(#cash-color)" opacity=".10"/>
      <path d="${path}" fill="none" stroke="url(#cash-color)" stroke-width="2.8" stroke-linejoin="round"/>`;
    if (plan.reserve) svg += `<path d="M${left} ${y(plan.reserve)}H${right}" stroke="var(--reserve)" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    if (plan.round) {
      const at = x(plan.close - 1);
      const peak = y(beforeRound + plan.round);
      const labelX = Math.max(left + 34, Math.min(right - 80, at));
      svg += `<path d="M${at} ${peak}V24" stroke="var(--gain)" stroke-dasharray="3 4"/>
        <circle cx="${at}" cy="${peak}" r="4.5" fill="white" stroke="var(--gain)" stroke-width="2"/>
        <text class="cf-pay-label" x="${labelX}" y="17" text-anchor="middle">+${short(plan.round)} · ${dates[plan.close]}</text>`;
    }
  } else {
    rows.forEach(row => {
      svg += `<rect x="${x(row.month - .85)}" y="${Math.min(zero, y(row.burn))}" width="${dx * .7}"
        height="${Math.abs(zero - y(row.burn))}" fill="${row.burn > 0 ? "var(--loss)" : "var(--gain)"}" rx="1.5"/>`;
    });
  }
  byId("chart-title").textContent = cash ? "Cash balance" : "Monthly net burn";
  byId("legend").innerHTML = cash
    ? `<span>Cash on hand</span>${plan.reserve ? `<span class="reserve">${short(plan.reserve)} reserve</span>` : ""}${min < 0 ? "<span class='out'>Funding shortfall</span>" : ""}`
    : `<span class="out">Cash spent above collections</span><span>Cash generated</span>`;
  showChart(chart, svg, {
    x: i => x(cash ? i : i + .5), top, bottom, last: cash ? horizon : horizon - 1,
    describe: i => {
      if (cash && i === 0) return `Starting cash · ${money(plan.cash)}`;
      const row = rows[cash ? i - 1 : i];
      return `${dates[row.month]} · ${money(row[mode])}`;
    },
  });
}

function update() {
  const invalid = form.querySelector(":invalid");
  byId("export").disabled = Boolean(invalid);
  byId("error").hidden = !invalid;
  if (invalid) {
    byId("error").textContent = `${invalid.labels[0].textContent}: ${invalid.validationMessage} Showing the last valid plan.`;
    return;
  }
  const plan = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, Number(value)]));
  const result = forecastRunway(plan);
  current = { plan, result };
  renderSummary(plan, result);
  renderMonthly(plan, result);
  drawChart();
}

byId("export").onclick = () => {
  const { plan, result } = current;
  downloadCSV("startup-cash-runway.csv", [
    ["Assumption", "Value (USD unless noted)"],
    ...Object.entries(plan).map(([key, value]) => [byId(key).labels[0].textContent, byId(key).tagName === "SELECT" ? dates[value] : value]),
    [], ["Runway", runwayText(result.runway)], ["Start fundraising", startDate(result.startRaise)],
    ["Pre-close gap", plan.round ? result.bridge : "N/A"], ["24-month gap", result.extraFor24], [],
    ["Month", "Opening cash", "Funding", "Customer payments", "Team size", "Payroll", "Other spending", "One-time", "Gross burn", "Net burn", "Closing cash"],
    ...result.rows.map(r => [dates[r.month], r.opening, r.funding, r.receipts, r.headcount, r.payroll,
      plan.overhead, r.oneOff, r.gross, r.burn, r.balance]),
  ]);
};
chartModes(next => {
  mode = next;
  drawChart();
});
form.oninput = update;
// The reset event fires before the browser restores the default values.
form.onreset = () => requestAnimationFrame(update);
form.onsubmit = event => event.preventDefault();
update();
new ResizeObserver(drawChart).observe(chart);
