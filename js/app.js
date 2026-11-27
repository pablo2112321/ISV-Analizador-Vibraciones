import { getApps, initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getDatabase, onValue, ref } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-database.js";
import {
  firebaseConfig,
  HISTORY_PATH,
  SENSOR_PATH
} from "./firebase-config.js";

const elements = {
  connectionBadge: document.querySelector("#connection-badge"),
  connectionLabel: document.querySelector("#connection-label"),
  reconnectButton: document.querySelector("#reconnect-button"),
  exportButton: document.querySelector("#export-button"),
  updatedTime: document.querySelector("#updated-time"),
  zone: document.querySelector("#zone-value"),
  radial: document.querySelector("#radial-value"),
  validityIndicator: document.querySelector("#validity-indicator"),
  validityLabel: document.querySelector("#validity-label"),
  axis: document.querySelector("#axis-value"),
  vx: document.querySelector("#vx-value"),
  vy: document.querySelector("#vy-value"),
  vz: document.querySelector("#vz-value"),
  frequency: document.querySelector("#frequency-value"),
  frequencyAxis: document.querySelector("#frequency-axis"),
  sampleRate: document.querySelector("#sample-rate-value"),
  sampleCount: document.querySelector("#sample-count-value"),
  overflow: document.querySelector("#overflow-value"),
  historyBody: document.querySelector("#history-body"),
  historyCount: document.querySelector("#history-count"),
  sourceLabel: document.querySelector("#source-label"),
  toast: document.querySelector("#toast")
};

let latestMeasurement = null;
let historyMeasurements = [];
let unsubscribeLatest = null;
let unsubscribeHistory = null;
let toastTimer = null;
let velocityChart = null;
let frequencyChart = null;
let selectedRange = "30";
const visibleAxes = [true, true, true];
const firebaseListenerErrors = new Set();

function setConnection(state, label) {
  elements.connectionBadge.dataset.state = state;
  elements.connectionLabel.textContent = label;
}

function animateValue(element, value) {
  const text = String(value);
  if (element.textContent === text) return;
  element.textContent = text;
  element.classList.remove("value-updated");
  void element.offsetWidth;
  element.classList.add("value-updated");
}

function formatNumber(value, digits = 3) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return new Intl.NumberFormat("es-CL", {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits
  }).format(number);
}

function formatTimestamp(measurement) {
  if (measurement && typeof measurement.fecha === "string" && measurement.fecha.trim()) {
    return measurement.fecha.replace(" ", " · ");
  }
  if (measurement && Number.isFinite(Number(measurement.t))) {
    return new Intl.DateTimeFormat("es-CL", {
      dateStyle: "medium",
      timeStyle: "medium"
    }).format(new Date(Number(measurement.t)));
  }
  return "Sin datos";
}

function normalizeMeasurement(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    ...raw,
    t: Number(raw.t),
    n: Number(raw.n),
    fs_Hz: Number(raw.fs_Hz),
    desbordes: Number(raw.desbordes),
    vX: Number(raw.vX),
    vY: Number(raw.vY),
    vZ: Number(raw.vZ),
    v_radial: Number(raw.v_radial),
    fX: Number(raw.fX),
    fY: Number(raw.fY),
    fZ: Number(raw.fZ),
    valida: raw.valida === true
  };
}

function readHistory(value) {
  if (!value || typeof value !== "object") return [];
  return Object.values(value)
    .map(normalizeMeasurement)
    .filter(Boolean)
    .sort((left, right) => left.t - right.t);
}

function updateCharts(measurements) {
  const recent = selectedRange === "all"
    ? measurements
    : measurements.slice(-Number(selectedRange));
  const labels = recent.map((measurement) => {
    const time = String(measurement.fecha || "");
    return time.length >= 16 ? time.slice(11, 16) : String(measurement.n || "");
  });
  const velocityFields = ["vX", "vY", "vZ"];
  const frequencyFields = ["fX", "fY", "fZ"];

  if (!velocityChart || !frequencyChart) return;

  velocityChart.data.labels = labels;
  frequencyChart.data.labels = labels;
  velocityChart.data.datasets.forEach((dataset, index) => {
    dataset.data = recent.map((measurement) => measurement[velocityFields[index]]);
  });
  frequencyChart.data.datasets.forEach((dataset, index) => {
    dataset.data = recent.map((measurement) => measurement[frequencyFields[index]]);
  });
  velocityChart.update();
  frequencyChart.update();
}

function renderHistory(measurements) {
  elements.historyCount.textContent = `${measurements.length} ${measurements.length === 1 ? "registro" : "registros"}`;
  elements.historyBody.replaceChildren();

  const recent = measurements.slice(-7).reverse();
  if (recent.length === 0) {
    const row = document.createElement("tr");
    row.className = "empty-row";
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.textContent = "Esperando mediciones del analizador…";
    row.append(cell);
    elements.historyBody.append(row);
    return;
  }

  for (const measurement of recent) {
    const row = document.createElement("tr");
    const values = [
      formatTimestamp(measurement),
      formatNumber(measurement.v_radial),
      formatNumber(measurement.vX),
      formatNumber(measurement.vY),
      formatNumber(measurement.vZ)
    ];

    for (const value of values) {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    }

    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `table-status${measurement.valida ? "" : " invalid"}`;
    status.textContent = measurement.valida ? "Válida" : "No válida";
    statusCell.append(status);
    row.append(statusCell);
    elements.historyBody.append(row);
  }
}

function renderDashboard() {
  const measurement = latestMeasurement;
  if (!measurement) {
    elements.radial.textContent = "—";
    elements.vx.textContent = "—";
    elements.vy.textContent = "—";
    elements.vz.textContent = "—";
    elements.frequency.textContent = "—";
    elements.sampleRate.textContent = "—";
    elements.sampleCount.textContent = "—";
    elements.overflow.textContent = "—";
    elements.axis.textContent = "—";
    elements.frequencyAxis.textContent = "—";
    elements.zone.textContent = "—";
    elements.updatedTime.textContent = "Esperando datos";
    elements.validityLabel.textContent = "Sin lectura";
    delete elements.validityIndicator.dataset.valid;
    renderHistory(historyMeasurements);
    updateCharts(historyMeasurements);
    return;
  }

  animateValue(elements.radial, formatNumber(measurement.v_radial));
  animateValue(elements.vx, formatNumber(measurement.vX));
  animateValue(elements.vy, formatNumber(measurement.vY));
  animateValue(elements.vz, formatNumber(measurement.vZ));
  const axialFrequency = measurement[`f${measurement.eje_axial}`];
  animateValue(elements.frequency, formatNumber(axialFrequency));
  animateValue(elements.sampleRate, formatNumber(measurement.fs_Hz, 1));
  animateValue(elements.sampleCount, Number.isFinite(measurement.n) ? String(measurement.n) : "—");
  animateValue(elements.overflow, Number.isFinite(measurement.desbordes) ? String(measurement.desbordes) : "—");
  elements.axis.textContent = measurement.eje_axial || "—";
  elements.frequencyAxis.textContent = measurement.eje_axial || "—";
  elements.zone.textContent = measurement.zona || "—";
  elements.updatedTime.textContent = formatTimestamp(measurement);
  elements.validityLabel.textContent = measurement.valida ? "Medición válida" : "Medición no válida";
  elements.validityIndicator.dataset.valid = String(measurement.valida);

  renderHistory(historyMeasurements);
  updateCharts(historyMeasurements);
}

function createLineChart(canvasId, unit) {
  const context = document.querySelector(`#${canvasId}`);
  const colors = ["#54f4e8", "#c5ff65", "#b879ff"];
  const axisLabels = ["X", "Y", "Z"];

  return new Chart(context, {
    type: "line",
    data: {
      labels: [],
      datasets: axisLabels.map((label, index) => ({
        label: `Eje ${label}`,
        data: [],
        borderColor: colors[index],
        backgroundColor: colors[index],
        borderWidth: 2,
        pointRadius: 2,
        pointHoverRadius: 5,
        pointBackgroundColor: colors[index],
        pointHoverBorderWidth: 3,
        pointBorderWidth: 0,
        tension: 0.32,
        spanGaps: true
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 620, easing: "easeOutQuart" },
      interaction: { intersect: false, mode: "index" },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#0d1822",
          borderColor: "#27515a",
          borderWidth: 1,
          titleColor: "#ecffff",
          bodyColor: "#c6d9dc",
          padding: 10,
          displayColors: true,
          callbacks: {
            label: (contextItem) => ` ${contextItem.dataset.label}: ${formatNumber(contextItem.parsed.y)} ${unit}`
          }
        }
      },
      scales: {
        x: {
          grid: { color: "rgba(100, 177, 183, 0.09)", drawTicks: false },
          border: { display: false },
          ticks: { color: "#8299a1", maxTicksLimit: 7, maxRotation: 0, font: { size: 9 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: "rgba(100, 177, 183, 0.1)", drawTicks: false },
          border: { display: false },
          ticks: { color: "#8299a1", maxTicksLimit: 5, padding: 8, font: { size: 9 } }
        }
      }
    }
  });
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("visible"), 3200);
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function exportCsv() {
  if (historyMeasurements.length === 0) {
    showToast("No hay mediciones para exportar.");
    return;
  }

  const fields = [
    ["fecha", "fecha"],
    ["t", "t"],
    ["n", "n"],
    ["zona", "zona"],
    ["eje_axial", "eje_axial"],
    ["v_radial", "v_radial"],
    ["vX", "vX"],
    ["vY", "vY"],
    ["vZ", "vZ"],
    ["fX", "fX"],
    ["fY", "fY"],
    ["fZ", "fZ"],
    ["fs_Hz", "fs_Hz"],
    ["desbordes", "desbordes"],
    ["valida", "valida"]
  ];
  const rows = [
    fields.map(([header]) => csvCell(header)).join(","),
    ...historyMeasurements.map((measurement) =>
      fields.map(([, key]) => csvCell(measurement[key])).join(",")
    )
  ];
  const blob = new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "torno-skand-mediciones.csv";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(`${historyMeasurements.length} mediciones exportadas.`);
}

function updateFirebaseConnection() {
  if (firebaseListenerErrors.size > 0) {
    setConnection("error", "Error de conexión");
  } else {
    setConnection("connected", "En línea");
  }
}

function stopConnections() {
  if (unsubscribeLatest) unsubscribeLatest();
  if (unsubscribeHistory) unsubscribeHistory();
  unsubscribeLatest = null;
  unsubscribeHistory = null;
}

function startFirebase() {
  stopConnections();
  firebaseListenerErrors.clear();
  setConnection("connecting", "Conectando");
  elements.sourceLabel.textContent = "Fuente: Firebase Realtime Database";
  latestMeasurement = null;
  historyMeasurements = [];
  renderDashboard();

  try {
    const app = getApps().find((candidate) => candidate.name === "[DEFAULT]") || initializeApp(firebaseConfig);
    const database = getDatabase(app);

    unsubscribeLatest = onValue(
      ref(database, SENSOR_PATH),
      (snapshot) => {
        const incoming = normalizeMeasurement(snapshot.val());
        latestMeasurement = incoming;
        if (incoming && historyMeasurements.length === 0) historyMeasurements = [incoming];
        firebaseListenerErrors.delete("ultima");
        updateFirebaseConnection();
        renderDashboard();
      },
      (error) => {
        firebaseListenerErrors.add("ultima");
        updateFirebaseConnection();
        showToast(`Firebase: ${error.message}`);
      }
    );

    unsubscribeHistory = onValue(
      ref(database, HISTORY_PATH),
      (snapshot) => {
        const incomingHistory = readHistory(snapshot.val());
        historyMeasurements = incomingHistory.length
          ? incomingHistory
          : latestMeasurement ? [latestMeasurement] : [];
        if (!latestMeasurement && incomingHistory.length) {
          latestMeasurement = incomingHistory[incomingHistory.length - 1];
        }
        firebaseListenerErrors.delete("mediciones");
        updateFirebaseConnection();
        renderDashboard();
      },
      (error) => {
        firebaseListenerErrors.add("mediciones");
        updateFirebaseConnection();
        showToast(`Firebase: ${error.message}`);
      }
    );
  } catch (error) {
    setConnection("error", "Error de conexión");
    showToast(`No se pudo iniciar Firebase: ${error.message}`);
  }
}

function initializeChartControls() {
  document.querySelectorAll(".range-button").forEach((button) => {
    button.addEventListener("click", () => {
      selectedRange = button.dataset.range;
      document.querySelectorAll(".range-button").forEach((control) => {
        const active = control === button;
        control.classList.toggle("is-active", active);
        control.setAttribute("aria-pressed", String(active));
      });
      updateCharts(historyMeasurements);
    });
  });

  document.querySelectorAll(".legend-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      const axis = Number(button.dataset.axis);
      visibleAxes[axis] = !visibleAxes[axis];
      document.querySelectorAll(`.legend-toggle[data-axis="${axis}"]`).forEach((control) => {
        control.classList.toggle("is-visible", visibleAxes[axis]);
        control.setAttribute("aria-pressed", String(visibleAxes[axis]));
      });
      for (const chart of [velocityChart, frequencyChart]) {
        if (chart) {
          chart.setDatasetVisibility(axis, visibleAxes[axis]);
          chart.update();
        }
      }
    });
  });
}

function initializeRevealAnimations() {
  const elementsToReveal = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    elementsToReveal.forEach((element) => element.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries, currentObserver) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        currentObserver.unobserve(entry.target);
      }
    }
  }, { threshold: 0.08 });

  elementsToReveal.forEach((element, index) => {
    element.style.setProperty("--reveal-delay", `${Math.min(index * 70, 350)}ms`);
    observer.observe(element);
  });
}

function initializeDashboard() {
  if (window.lucide) window.lucide.createIcons();
  if (typeof Chart !== "undefined") {
    velocityChart = createLineChart("velocity-chart", "mm/s");
    frequencyChart = createLineChart("frequency-chart", "Hz");
  } else {
    showToast("No se pudo cargar Chart.js desde el CDN.");
  }

  elements.reconnectButton.addEventListener("click", startFirebase);
  elements.exportButton.addEventListener("click", exportCsv);
  initializeChartControls();
  initializeRevealAnimations();
  startFirebase();
}

initializeDashboard();
