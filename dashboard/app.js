const fmtUsd = (n) =>
  (n || 0).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const fmtInt = (n) => (n || 0).toLocaleString("en-US");
const fmtPct = (n) => (n >= 0 ? "+" : "") + n.toFixed(1) + "%";

async function loadDigests() {
  const res = await fetch("/api/digests");
  if (!res.ok) return [];
  return await res.json();
}

function fillKpis(rows) {
  if (!rows.length) return;
  const latest = rows[rows.length - 1];
  const prior = rows.length > 1 ? rows[rows.length - 2] : null;
  const setKpi = (id, value, delta) => {
    const el = document.getElementById(id);
    el.querySelector(".kpi-value").textContent = value;
    const d = el.querySelector(".kpi-delta");
    if (delta == null) { d.textContent = ""; return; }
    d.textContent = fmtPct(delta) + " vs prior week";
    d.classList.toggle("up", delta > 0);
    d.classList.toggle("down", delta < 0);
  };
  const pct = (a, b) => (b ? ((a - b) / b) * 100 : 0);
  setKpi("kpi-revenue", fmtUsd(latest.revenue_net), prior ? pct(latest.revenue_net, prior.revenue_net) : null);
  setKpi("kpi-bookings", fmtInt(latest.bookings_attended), prior ? pct(latest.bookings_attended, prior.bookings_attended) : null);
  setKpi("kpi-reach", fmtInt(latest.reach_total), prior ? pct(latest.reach_total, prior.reach_total) : null);
  const flags = Array.isArray(latest.flags) ? latest.flags.length : 0;
  setKpi("kpi-flags", String(flags), null);
}

function drawChart(canvasId, labels, data, color, valueFmt) {
  const ctx = document.getElementById(canvasId).getContext("2d");
  new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          data,
          borderColor: color,
          backgroundColor: color + "33",
          fill: true,
          tension: 0.3,
          pointRadius: 3,
          pointBackgroundColor: color,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: "#8a90a0" }, grid: { color: "#2a2f3a" } },
        y: {
          ticks: {
            color: "#8a90a0",
            callback: (v) => (valueFmt === "usd" ? "$" + Math.round(v) : v.toLocaleString()),
          },
          grid: { color: "#2a2f3a" },
        },
      },
    },
  });
}

function fillCharts(rows) {
  const labels = rows.map((r) => r.week.replace("-W", "·"));
  drawChart("chart-revenue", labels, rows.map((r) => Number(r.revenue_net)), "#7cc4ff", "usd");
  drawChart("chart-bookings", labels, rows.map((r) => Number(r.bookings_attended)), "#2dd4a7", "int");
  drawChart("chart-reach", labels, rows.map((r) => Number(r.reach_total)), "#ffc66b", "int");
}

function fillRecent(rows) {
  const ul = document.getElementById("digest-list");
  ul.innerHTML = "";
  [...rows].reverse().slice(0, 12).forEach((r) => {
    const li = document.createElement("li");
    li.dataset.week = r.week;
    li.dataset.path = r.digest_path;
    const flags = Array.isArray(r.flags) ? r.flags : [];
    li.innerHTML = `
      <div>
        <div class="week">${r.week}</div>
        <div class="muted">${r.range_start} to ${r.range_end} · ${fmtUsd(r.revenue_net)} · ${fmtInt(r.bookings_attended)} calls</div>
      </div>
      <div class="flags">${flags.length ? flags.length + " flag" + (flags.length === 1 ? "" : "s") : ""}</div>
    `;
    li.addEventListener("click", () => openDigest(r));
    ul.appendChild(li);
  });
}

async function openDigest(row) {
  const viewer = document.getElementById("viewer");
  const article = document.getElementById("viewer-content");
  viewer.classList.remove("hidden");
  article.innerHTML = `<p class="muted">Loading ${row.week}…</p>`;
  const fileName = row.digest_path?.split(/[\\/]/).pop() || `digest-${row.week.replace("-W", "-")}.md`;
  try {
    const res = await fetch(`/outputs/${fileName}`);
    if (!res.ok) throw new Error("not found");
    const md = await res.text();
    article.innerHTML = marked.parse(md);
  } catch {
    article.innerHTML = `
      <h1>${row.week}</h1>
      <p class="muted">Digest file not found locally. Summary from Supabase:</p>
      <ul>
        <li>Net revenue: ${fmtUsd(row.revenue_net)}</li>
        <li>Calls attended: ${fmtInt(row.bookings_attended)}</li>
        <li>Reach: ${fmtInt(row.reach_total)}</li>
        <li>Flags: ${(row.flags || []).join(", ") || "none"}</li>
      </ul>`;
  }
}

document.getElementById("close-viewer").addEventListener("click", () => {
  document.getElementById("viewer").classList.add("hidden");
});

(async function init() {
  const rows = await loadDigests();
  if (!rows.length) {
    document.querySelector(".kpis").innerHTML =
      '<div class="kpi"><div class="kpi-label">No data</div><div class="kpi-value">—</div><div class="kpi-delta">Run <code>bun run digest</code> first.</div></div>';
    return;
  }
  fillKpis(rows);
  fillCharts(rows);
  fillRecent(rows);
})();
