const authNoticePanel = document.getElementById("authNoticePanel");
const dashboardPanel = document.getElementById("dashboardPanel");
const dashboardMessage = document.getElementById("dashboardMessage");
const filterState = document.getElementById("filterState");
const filterStatus = document.getElementById("filterStatus");
const filterCategory = document.getElementById("filterCategory");

let mapInstance = null;
let markerLayer = null;
let stateChart = null;
let statusChart = null;
let categoryChart = null;

document.getElementById("logoutButton").addEventListener("click", logout);
document.getElementById("applyFiltersButton").addEventListener("click", loadDashboard);
document.getElementById("resetFiltersButton").addEventListener("click", resetFilters);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString("en-IN");
}

function showAuthNotice() {
  dashboardPanel.classList.add("hidden");
  authNoticePanel.classList.remove("hidden");
}

function showDashboard() {
  authNoticePanel.classList.add("hidden");
  dashboardPanel.classList.remove("hidden");
}

function logout() {
  clearToken();
  showAuthNotice();
}

function resetFilters() {
  filterState.value = "";
  filterStatus.value = "";
  filterCategory.value = "";
  loadDashboard();
}

function buildFilterQuery() {
  const params = new URLSearchParams();
  if (filterState.value) params.set("state", filterState.value);
  if (filterStatus.value) params.set("status", filterStatus.value);
  if (filterCategory.value) params.set("category", filterCategory.value);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function populateSelect(selectEl, items, defaultLabel) {
  const previous = selectEl.value;
  selectEl.innerHTML = `<option value="">${escapeHtml(defaultLabel)}</option>` +
    items.map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("");
  if (items.includes(previous)) selectEl.value = previous;
}

function renderKpis(overview) {
  document.getElementById("kpiTotalPolicies").textContent = formatNumber(overview.totalPolicies);
  document.getElementById("kpiMappablePolicies").textContent = `${formatNumber(overview.mappablePolicies)} mapped on GIS`;
  document.getElementById("kpiTotalDisputes").textContent = formatNumber(overview.totalActiveDisputes);
  document.getElementById("kpiTotalHectares").textContent = formatNumber(overview.totalAffectedHectares);
  document.getElementById("kpiAvgClimateRisk").textContent = overview.avgClimateRiskScore ?? 0;
}

function getDisputeColor(activeDisputes) {
  if (activeDisputes >= 300) return "#c0392b";
  if (activeDisputes >= 150) return "#d97706";
  return "#246b5a";
}

function getMarkerRadius(affectedHectares) {
  const scaled = Math.sqrt(Number(affectedHectares || 0)) / 14;
  return Math.max(7, Math.min(18, Math.round(scaled)));
}

function initMapIfNeeded() {
  if (mapInstance || typeof L === "undefined") return;
  mapInstance = L.map("map").setView([20.5937, 78.9629], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(mapInstance);
  markerLayer = L.layerGroup().addTo(mapInstance);
}

function renderMap(featureCollection) {
  if (typeof L === "undefined") {
    dashboardMessage.textContent = "Leaflet library could not be loaded. Check your internet connection.";
    return;
  }

  initMapIfNeeded();
  mapInstance.invalidateSize();
  markerLayer.clearLayers();

  const features = featureCollection.features || [];
  const bounds = [];

  for (const feature of features) {
    const coords = feature.geometry && feature.geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2) continue;

    const [lng, lat] = coords;
    const props = feature.properties || {};
    const color = getDisputeColor(props.activeDisputes);

    const marker = L.circleMarker([lat, lng], {
      radius: getMarkerRadius(props.affectedHectares),
      color,
      fillColor: color,
      fillOpacity: 0.72,
      weight: 2
    });

    marker.bindPopup(`
      <strong>${escapeHtml(props.title)}</strong><br>
      <span>${escapeHtml(props.district)}, ${escapeHtml(props.state)}</span><br>
      <span>Category: ${escapeHtml(props.category)} · ${escapeHtml(props.status)}</span><br>
      <span>Affected Hectares: <b>${formatNumber(props.affectedHectares)}</b></span><br>
      <span>Active Disputes: <b>${formatNumber(props.activeDisputes)}</b></span><br>
      <span>Climate Risk Score: <b>${escapeHtml(props.climateRiskScore)}</b>/100</span>
    `);

    marker.addTo(markerLayer);
    bounds.push([lat, lng]);
  }

  if (bounds.length > 0) {
    mapInstance.fitBounds(bounds, { padding: [32, 32], maxZoom: 7 });
  } else {
    mapInstance.setView([20.5937, 78.9629], 5);
  }
}

function destroyChart(chart) {
  if (chart) chart.destroy();
  return null;
}

function renderCharts(analytics) {
  if (typeof Chart === "undefined") {
    dashboardMessage.textContent = "Chart.js library could not be loaded. Check your internet connection.";
    return;
  }

  const byState = analytics.byState || [];
  stateChart = destroyChart(stateChart);
  stateChart = new Chart(document.getElementById("stateDisputesChart"), {
    type: "bar",
    data: {
      labels: byState.map(row => row.state),
      datasets: [
        {
          label: "Active Disputes",
          data: byState.map(row => row.activeDisputes),
          backgroundColor: "#c0392b",
          yAxisID: "yDisputes"
        },
        {
          label: "Affected Hectares",
          data: byState.map(row => row.affectedHectares),
          backgroundColor: "#246b5a",
          yAxisID: "yHectares"
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        yDisputes: { type: "linear", position: "left", beginAtZero: true, title: { display: true, text: "Active Disputes" } },
        yHectares: { type: "linear", position: "right", beginAtZero: true, grid: { drawOnChartArea: false }, title: { display: true, text: "Hectares" } }
      }
    }
  });

  const byStatus = analytics.byStatus || [];
  const statusColors = {
    "Draft": "#94a3b8",
    "Under Review": "#d97706",
    "Published": "#246b5a"
  };

  statusChart = destroyChart(statusChart);
  statusChart = new Chart(document.getElementById("statusDoughnutChart"), {
    type: "doughnut",
    data: {
      labels: byStatus.map(row => row.status),
      datasets: [{
        data: byStatus.map(row => row.count),
        backgroundColor: byStatus.map(row => statusColors[row.status] || "#46566a")
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom" } }
    }
  });

  const byCategory = analytics.byCategory || [];
  categoryChart = destroyChart(categoryChart);
  categoryChart = new Chart(document.getElementById("categoryChart"), {
    type: "bar",
    data: {
      labels: byCategory.map(row => row.category),
      datasets: [
        {
          label: "Policies",
          data: byCategory.map(row => row.policyCount),
          backgroundColor: "#246b5a"
        },
        {
          label: "Active Disputes",
          data: byCategory.map(row => row.activeDisputes),
          backgroundColor: "#d97706"
        }
      ]
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      scales: { x: { beginAtZero: true } }
    }
  });
}

async function loadDashboard() {
  if (!getToken()) {
    showAuthNotice();
    return;
  }

  showDashboard();
  dashboardMessage.textContent = "Loading GIS map and analytics...";

  try {
    const query = buildFilterQuery();
    const [analytics, geojson] = await Promise.all([
      apiRequest(`/analytics${query}`),
      apiRequest(`/analytics/geojson${query}`)
    ]);

    if (analytics.filters) {
      populateSelect(filterState, analytics.filters.states || [], "All States");
      populateSelect(filterCategory, analytics.filters.categories || [], "All Categories");
    }

    renderKpis(analytics.overview || {});
    renderMap(geojson);
    renderCharts(analytics);

    const mappedCount = (geojson.features || []).length;
    dashboardMessage.textContent = `Loaded ${analytics.overview?.totalPolicies || 0} policy record(s) (${mappedCount} plotted on map).`;
  } catch (error) {
    if (/token|authentication|expired|401/i.test(error.message)) {
      clearToken();
      showAuthNotice();
      return;
    }
    dashboardMessage.textContent = error.message;
  }
}

if (getToken()) {
  loadDashboard();
} else {
  showAuthNotice();
}
