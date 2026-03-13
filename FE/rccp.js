const RCCP_API_URL = "https://supplier-risk-app.onrender.com/api/rccp";
const RCCP_UPLOAD_API_URL = "https://supplier-risk-app.onrender.com/api/rccp/upload";

const fileInput = document.getElementById("rccp-file-input");
const updateBtn = document.getElementById("rccp-update-btn");
const errorEl = document.getElementById("rccp-error");
const loadingEl = document.getElementById("rccp-loading");
const resultsSection = document.getElementById("rccp-results");
const tableBody = document.getElementById("rccp-table").querySelector("tbody");

const sumTotal = document.getElementById("sum-total");
const sumOver = document.getElementById("sum-over");
const sumRisk = document.getElementById("sum-risk");
const sumHealthy = document.getElementById("sum-healthy");

let rccpChart = null;

document.addEventListener("DOMContentLoaded", () => {
  fetchRccpData();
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

async function fetchRccpData() {
  hideError();
  showLoading(true);
  try {
    const res = await fetch(RCCP_API_URL);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "Failed to load RCCP data");
    }
    const data = await res.json();
    const resources = data.resources || [];
    renderSummary(resources);
    renderTable(resources);
    renderChart(resources);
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
    const res = await fetch(RCCP_UPLOAD_API_URL, { method: "POST", body: formData });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new Error(err.detail || "RCCP analysis failed");
    }

    const data = await res.json();
    const resources = data.resources || [];
    renderSummary(resources);
    renderTable(resources);
    renderChart(resources);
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

function statusToRowClass(status) {
  if (status === "Over-capacity") return "risk-red";
  if (status === "At-risk") return "risk-amber";
  return "risk-green";
}

function renderSummary(resources) {
  const over = resources.filter((r) => r.status === "Over-capacity").length;
  const risk = resources.filter((r) => r.status === "At-risk").length;
  const healthy = resources.filter((r) => r.status === "Healthy").length;

  sumTotal.textContent = String(resources.length);
  sumOver.textContent = String(over);
  sumRisk.textContent = String(risk);
  sumHealthy.textContent = String(healthy);
}

function renderTable(resources) {
  tableBody.innerHTML = "";
  resources.forEach((r) => {
    const tr = document.createElement("tr");
    tr.className = statusToRowClass(r.status);
    tr.innerHTML = `
      <td>${escapeHtml(r.resource_name)}</td>
      <td>${r.available_hours}</td>
      <td>${r.required_hours}</td>
      <td>${r.utilization_pct}</td>
      <td>${r.status}</td>
      <td>${escapeHtml(r.period)}</td>
    `;
    tableBody.appendChild(tr);
  });
}

function renderChart(resources) {
  if (rccpChart) rccpChart.destroy();
  const ctx = document.getElementById("rccp-chart").getContext("2d");

  const labels = resources.map((r) => r.resource_name);
  const data = resources.map((r) => r.utilization_pct);
  const colors = resources.map((r) => {
    if (r.status === "Over-capacity") return "#ef4444";
    if (r.status === "At-risk") return "#f59e0b";
    return "#22c55e";
  });

  rccpChart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Utilization %",
          data,
          backgroundColor: colors,
          borderColor: colors,
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: "y",
      plugins: { legend: { display: false } },
      scales: {
        x: {
          beginAtZero: true,
          max: 150,
          grid: { color: "rgba(255,255,255,0.06)" },
          ticks: { color: "#a5a7b2" },
        },
        y: {
          grid: { display: false },
          ticks: { color: "#a5a7b2" },
        },
      },
    },
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML;
}

