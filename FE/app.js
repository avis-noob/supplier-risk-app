const API_URL = "http://localhost:8000/api/analyze";

const fileInput = document.getElementById("file-input");
const fileName = document.getElementById("file-name");
const analyzeBtn = document.getElementById("analyze-btn");
const errorEl = document.getElementById("error");
const resultsSection = document.getElementById("results");
const resultsTable = document.getElementById("results-table").querySelector("tbody");

let riskChart = null;

fileInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) {
    fileName.textContent = file.name;
    analyzeBtn.disabled = false;
  } else {
    fileName.textContent = "";
    analyzeBtn.disabled = true;
  }
  hideError();
});

analyzeBtn.addEventListener("click", async () => {
  const file = fileInput.files[0];
  if (!file) return;

  hideError();
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = "Analyzing...";

  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Analysis failed");
    }

    const data = await res.json();
    renderTable(data.suppliers);
    renderChart(data.suppliers);
    resultsSection.hidden = false;
  } catch (err) {
    showError(err.message);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = "Analyze";
  }
});

function hideError() {
  errorEl.hidden = true;
  errorEl.textContent = "";
}

function showError(msg) {
  errorEl.textContent = msg;
  errorEl.hidden = false;
}

function renderTable(suppliers) {
  resultsTable.innerHTML = "";

  suppliers.forEach((s) => {
    const tr = document.createElement("tr");
    tr.className = `risk-${s.risk_level.toLowerCase()}`;
    tr.innerHTML = `
      <td>${escapeHtml(s.supplier_name)}</td>
      <td>${s.on_time_delivery_pct}</td>
      <td>${s.defect_rate_pct}</td>
      <td>${s.lead_time_days}</td>
      <td>${s.risk_score}</td>
      <td>${s.risk_level}</td>
    `;
    resultsTable.appendChild(tr);
  });
}

function renderChart(suppliers) {
  if (riskChart) riskChart.destroy();

  const ctx = document.getElementById("risk-chart").getContext("2d");

  const colors = suppliers.map((s) => {
    if (s.risk_level === "Red") return "#ef4444";
    if (s.risk_level === "Amber") return "#f59e0b";
    return "#22c55e";
  });

  riskChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels: suppliers.map((s) => s.supplier_name),
      datasets: [
        {
          label: "Risk Score",
          data: suppliers.map((s) => s.risk_score),
          backgroundColor: colors,
          borderColor: colors,
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: "rgba(255,255,255,0.06)" },
          ticks: { color: "#8b8b96" },
        },
        x: {
          grid: { display: false },
          ticks: { color: "#8b8b96", maxRotation: 45 },
        },
      },
    },
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}
