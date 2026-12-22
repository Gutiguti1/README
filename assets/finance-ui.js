export const byId = id => document.getElementById(id);
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const compact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 2 });
export const money = n => dollars.format(Math.abs(n) < .5 ? 0 : n);

// Native popovers handle keyboard activation, Escape and outside taps.
export function addHelp(calculator) {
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
}

export function downloadCSV(filename, rows) {
  const csv = rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function chartModes(onChange) {
  const buttons = document.querySelectorAll(".cf-mode button");
  buttons.forEach(button => {
    button.onclick = () => {
      buttons.forEach(b => b.setAttribute("aria-pressed", b === button));
      onChange(button.dataset.mode);
    };
  });
}

export function showChart(chart, svg, { x, top, bottom, last, describe }) {
  const tooltip = byId("tooltip");
  tooltip.hidden = true;
  chart.innerHTML = svg + `<path id="cursor-line" stroke="var(--pine)" stroke-dasharray="2 3"/>`;
  const cursor = byId("cursor-line");
  chart.onpointermove = event => {
    const rect = chart.getBoundingClientRect();
    const index = Math.round((event.clientX - rect.left - x(0)) / (x(1) - x(0)));
    const point = Math.max(0, Math.min(last, index));
    cursor.setAttribute("d", `M${x(point)} ${top}V${bottom}`);
    tooltip.textContent = describe(point);
    tooltip.hidden = false;
    const offset = x(point) > rect.width / 2 ? -tooltip.offsetWidth - 8 : 8;
    tooltip.style.left = `${Math.max(0, Math.min(rect.width - tooltip.offsetWidth, x(point) + offset))}px`;
  };
  chart.onpointerleave = () => {
    tooltip.hidden = true;
    cursor.removeAttribute("d");
  };
}
