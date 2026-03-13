const SUPPLIERS_API_URL = "https://supplier-risk-app.onrender.com/api/suppliers";
const SUPPLIERS_UPLOAD_URL = "https://supplier-risk-app.onrender.com/api/suppliers/upload";

const fileInput = document.getElementById("file-input");
const updateBtn = document.getElementById("update-btn");
const errorEl = document.getElementById("error");
const loadingEl = document.getElementById("loading");
const resultsSection = document.getElementById("results");
const resultsTable = document.getElementById("results-table").querySelector("tbody");

let riskChart = null;

document.addEventListener("DOMContentLoaded", () => {
  fetchSuppliers();
});

if (updateBtn && fileInput) {
  updateBtn.addEventListener("click", () => {
    fileInput.click();
  });

  fileInput.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    await runFileAnalysis(file);
  });
}

async function fetchSuppliers() {
  hideError();
  showLoading(true);
  try {
    const res = await fetch(SUPPLIERS_API_URL);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Failed to load suppliers");
    }
    const data = await res.json();
    const suppliers = data.suppliers || [];
    renderTable(suppliers);
    renderChart(suppliers);
    resultsSection.hidden = false;
  } catch (err) {
    showError(err.message);
  } finally {
    showLoading(false);
  }
}

async function runFileAnalysis(file) {
  hideError();
  showLoading(true, "Analyzing uploaded Excel...");
  const formData = new FormData();
  formData.append("file", file);

  try {
    const res = await fetch(SUPPLIERS_UPLOAD_URL, {
      method: "POST",
      body: formData,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Analysis failed");
    }

    const data = await res.json();
    const suppliers = data.suppliers || [];
    renderTable(suppliers);
    renderChart(suppliers);
    resultsSection.hidden = false;
  } catch (err) {
    showError(err.message);
  } finally {
    showLoading(false);
    if (fileInput) {
      fileInput.value = "";
    }
  }
}

function showLoading(isLoading, message) {
  if (!loadingEl) return;
  if (typeof message === "string") {
    const span = loadingEl.querySelector("span");
    if (span) span.textContent = message;
  }
  loadingEl.hidden = !isLoading;
}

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
