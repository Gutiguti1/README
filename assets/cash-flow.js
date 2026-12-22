import { projectCashFlow } from "./cash-flow-model.js";

const byId = id => document.getElementById(id);
const form = byId("assumptions");
const slider = byId("price-range");
const chart = byId("chart");
const tooltip = byId("tooltip");
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const unitPrice = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const compact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
const count = n => n.toLocaleString("en-US");
const money = n => dollars.format(Math.abs(n) < .5 ? 0 : n);
const paybackText = year => year === null ? "No payback" : year === 0 ? "Upfront" : `Year ${year}`;
const sign = n => Math.round(n) < 0 ? "negative" : Math.round(n) > 0 ? "positive" : "";
let mode = "balance";
let current;

// Native popovers handle keyboard activation, Escape and outside taps.
const calculator = document.querySelector(".cf");
calculator.querySelectorAll("[data-help]").forEach((label, index) => {
  const title = label.textContent;
  const help = document.createElement("aside");
  help.id = `cf-help-${index}`;
  help.className = "cf-help";
  help.popover = "auto";
  const heading = document.createElement("strong");
  heading.textContent = title;
  help.append(heading, label.dataset.help);
  calculator.append(help);

  const button = document.createElement("button");
  button.type = "button";
  button.className = "cf-info";
  button.textContent = "i";
  button.setAttribute("aria-label", `About ${title}`);
  button.setAttribute("aria-describedby", help.id);
  button.setAttribute("popovertarget", help.id);
  if (label.control) {
    label.control.setAttribute("aria-describedby", help.id);
    label.after(button);
  } else {
    label.append(button);
  }
});

function readout(inputs, result) {
  const { funding, fundingYear, payback, npv, rows } = result;
  const sales = rows.reduce((sum, row) => sum + row.credits, 0);
  const timing = fundingYear ? `in year ${fundingYear}` : "at setup";
  const fundingText = funding > 0
    ? `Funding needs peak at <strong>${money(funding)}</strong> ${timing}.`
    : "No upfront funding is needed.";
  let outcome = payback === null
    ? `The project ends year ${rows.length - 1} <strong>${money(-rows.at(-1).balance)}</strong> short of payback.`
    : payback === 0 ? "No year ends in deficit."
      : `The project recovers its costs in <strong>year ${payback}</strong>.`;
  if (!sales) outcome = `No credits are available to sell. ${outcome}`;
  else if (npv < -.005 && payback !== null) outcome += ` It falls short of the ${inputs.rate}% return target.`;
  else if (npv >= -.005) outcome += ` It ${npv > .005 ? "exceeds" : "meets"} the ${inputs.rate}% return target.`;
  byId("readout").classList.toggle("negative", npv < -.005);
  byId("readout").innerHTML = `${fundingText} ${outcome}`;
}

function renderTables(inputs, result) {
  const scenarios = [
    ["Current case", result],
    ["Price −20%", projectCashFlow({ ...inputs, price: inputs.price * .8 })],
    ["Price +20%", projectCashFlow({ ...inputs, price: inputs.price * 1.2 })],
    ["Issuance 1 year later", projectCashFlow({ ...inputs, delay: inputs.delay + 1 })],
    ["Gross credits −20%", projectCashFlow({ ...inputs, volume: inputs.volume * .8 })],
    ["Operating cost +20%", projectCashFlow({ ...inputs, operating: inputs.operating * 1.2 })],
  ];
  byId("scenarios").innerHTML = scenarios.map(([label, scenario], index) => {
    const delta = scenario.npv - result.npv;
    const change = (delta >= .5 ? "+" : "") + money(delta);
    return `<tr><th scope="row">${label}</th><td>${paybackText(scenario.payback)}</td>
      <td>${money(scenario.funding)}</td><td class="${sign(scenario.npv)}">${money(scenario.npv)}</td>
      <td class="${sign(delta)}">${index ? change : "—"}</td></tr>`;
  }).join("");
  byId("annual").innerHTML = result.rows.map(r => `<tr><th scope="row">${r.year}</th>
    <td>${count(r.gross)}</td><td>${count(r.credits)}</td><td>${money(r.revenue)}</td>
    <td>${money(r.costs)}</td><td class="${sign(r.net)}">${money(r.net)}</td>
    <td class="${sign(r.balance)}">${money(r.balance)}</td><td>${money(r.pv)}</td></tr>`).join("");
}

function update(event) {
  const invalid = form.querySelector(":invalid");
  byId("error").hidden = !invalid;
  byId("export").disabled = Boolean(invalid);
  if (invalid) {
    byId("error").textContent = `${invalid.validationMessage} Showing the last valid results.`;
    return;
  }
  const inputs = Object.fromEntries([...new FormData(form)].map(([key, value]) => [key, Number(value)]));
  const result = projectCashFlow(inputs);
  current = { inputs, result };
  if (event?.target !== slider) {
    slider.max = Math.max(100, Math.ceil(inputs.price / 100) * 100);
    slider.value = inputs.price;
    slider.setAttribute("aria-label", `Adjust price per credit from $0 to $${slider.max}`);
  }
  const first = inputs.interval + inputs.delay;
  const batch = result.rows[first].credits;
  byId("schedule").textContent = `${count(batch)} sellable credits in year ${first} after the ${inputs.reserve}% buffer.`;
  byId("payback").textContent = paybackText(result.payback);
  byId("npv").className = sign(result.npv);
  byId("rate-label").textContent = `At ${inputs.rate}% over ${result.rows.length - 1} years`;
  byId("threshold").textContent = result.breakEven === null ? "N/A"
    : result.breakEven >= 10000 ? compact.format(result.breakEven) : unitPrice.format(result.breakEven);
  readout(inputs, result);
  renderTables(inputs, result);
  drawChart();
}

function drawChart() {
  tooltip.hidden = true;
  const { rows, payback, npv } = current.result;
  const { clientWidth: width, clientHeight: height } = chart;
  byId("npv").textContent = Math.abs(npv) >= 1e6 || width < 490
    ? compact.format(Math.abs(npv) < .005 ? 0 : npv) : money(npv);
  const cumulative = mode === "balance";
  const values = rows.map(row => row[mode]);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const roughStep = (high - low || 100) / 5;
  const scale = 10 ** Math.floor(Math.log10(roughStep));
  const step = [1, 2, 2.5, 5, 10].find(n => n * scale >= roughStep) * scale;
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step || (low === 0 ? 100 : 0);
  const left = 68, bottom = height - 32, top = 30;
  const spacing = (width - left - 14) / (rows.length - Number(cumulative));
  const x = year => left + (year + (cumulative ? 0 : .5)) * spacing;
  const y = value => bottom - (value - min) / (max - min) * (bottom - top);
  const zero = y(0);
  const color = value => value < 0 ? "var(--clay)" : "var(--gain)";
  let svg = "";
  for (let i = 0; i <= Math.round((max - min) / step); i++) {
    const tick = min + step * i;
    const axis = Math.abs(tick) < step / 100;
    svg += `<path d="M${left} ${y(tick)}H${width - 14}" stroke="${axis ? "#948c81" : "#e8e4dd"}"/>
      <text x="${left - 9}" y="${y(tick) + 5}" text-anchor="end">${compact.format(axis ? 0 : tick)}</text>`;
  }
  const stride = Math.ceil(36 / spacing);
  const last = rows.length - 1;
  for (let year = 0; year <= last; year++) {
    if (year !== last && (year % stride || last - year < stride)) continue;
    svg += `<text x="${x(year)}" y="${height - 7}" text-anchor="middle">${year ? year : "Year 0"}</text>`;
  }
  if (cumulative) {
    const line = values.map((value, year) => `${year ? "L" : "M"}${x(year)} ${y(value)}`).join(" ");
    const split = (zero - top) / (bottom - top);
    svg += `<defs><linearGradient id="balance-color" gradientUnits="userSpaceOnUse" x1="0" y1="${top}" x2="0" y2="${bottom}">
        <stop offset="${split}" stop-color="var(--gain)"/><stop offset="${split}" stop-color="var(--clay)"/>
      </linearGradient></defs>
      <path d="${line} V${zero} H${x(0)}Z" fill="url(#balance-color)" opacity=".10"/>
      <path d="${line}" fill="none" stroke="url(#balance-color)" stroke-linejoin="round" stroke-width="2.7"/>`;
    values.forEach((value, year) => {
      svg += `<circle cx="${x(year)}" cy="${y(value)}" r="3.5" fill="${color(value)}" stroke="white" stroke-width="1.3"/>`;
    });
    if (payback > 0) {
      const labelX = Math.max(left + 55, Math.min(width - 65, x(payback)));
      svg += `<path d="M${x(payback)} 25V${y(values[payback])}" stroke="var(--gain)" stroke-dasharray="3 4"/>
        <circle cx="${x(payback)}" cy="${y(values[payback])}" r="5" fill="white" stroke="var(--gain)" stroke-width="2.5"/>
        <text class="cf-pay-label" x="${labelX}" y="17" text-anchor="middle">Payback · Yr ${payback}</text>`;
    }
  } else {
    const bar = Math.min(42, spacing * .66);
    values.forEach((value, year) => {
      svg += `<rect x="${x(year) - bar / 2}" y="${Math.min(zero, y(value))}" width="${bar}" height="${Math.abs(zero - y(value))}" fill="${color(value)}" rx="2"/>`;
    });
  }
  chart.innerHTML = svg + `<path id="cursor-line" stroke="var(--pine)" stroke-dasharray="2 3"/>`;
  chart.onpointermove = event => {
    const index = Math.round((event.clientX - chart.getBoundingClientRect().left - x(0)) / spacing);
    const year = Math.max(0, Math.min(last, index));
    byId("cursor-line").setAttribute("d", `M${x(year)} ${top}V${bottom}`);
    tooltip.textContent = `Year ${year} · ${money(values[year])}`;
    tooltip.hidden = false;
    const offset = x(year) > width / 2 ? -tooltip.offsetWidth - 8 : 8;
    tooltip.style.left = `${Math.max(0, Math.min(width - tooltip.offsetWidth, x(year) + offset))}px`;
  };
}

chart.onpointerleave = () => {
  tooltip.hidden = true;
  byId("cursor-line").removeAttribute("d");
};
document.querySelectorAll(".cf-mode button").forEach(button => {
  button.onclick = () => {
    mode = button.dataset.mode;
    document.querySelectorAll(".cf-mode button").forEach(b => b.setAttribute("aria-pressed", b === button));
    drawChart();
  };
});
slider.oninput = () => { form.elements.price.value = slider.value; };
form.oninput = update;
form.onreset = () => queueMicrotask(update);
form.onsubmit = event => event.preventDefault();
byId("export").onclick = () => {
  const { inputs, result } = current;
  const csv = [
    ["Assumption", "Value"],
    ["USD per credit", inputs.price], ["Gross annual credits", inputs.volume], ["Years between verifications", inputs.interval],
    ["Delay years", inputs.delay], ["Setup USD", inputs.setup], ["Annual operating USD", inputs.operating],
    ["Fee per verification USD", inputs.verification], ["Buffer %", inputs.reserve], ["Term years", inputs.term],
    ["Discount rate %", inputs.rate], [], ["Payback", paybackText(result.payback)],
    ["NPV USD", result.npv.toFixed(2)], ["Peak funding USD", result.funding.toFixed(2)],
    ["Break-even USD per credit", result.breakEven?.toFixed(2) ?? "N/A"], [],
    ["Year", "Gross credits", "Sold", "Revenue USD", "Costs USD", "Net USD", "Cumulative USD", "PV USD"],
    ...result.rows.map(r => [r.year, r.gross, r.credits, ...[r.revenue, r.costs, r.net, r.balance, r.pv].map(n => n.toFixed(2))]),
  ].map(row => row.join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = "carbon-project-cash-flow.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};

update();
new ResizeObserver(drawChart).observe(chart);
