import { getCheckin } from './shared/api-client.js';
import { formatFechaCorta, formatNumero } from './shared/format.js';

const POLL_INTERVAL_MS = 60_000;

const bannerSlot = document.getElementById('banner-slot');
const statRacha = document.getElementById('stat-racha');
const statMejorRacha = document.getElementById('stat-mejor-racha');
const statDiasVivos = document.getElementById('stat-dias-vivos');
const latestGrid = document.getElementById('latest-grid');

let charts = { peso: null, pasos: null, dolor: null };
let pollTimer = null;

function cssVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function makeBanner(kind, icon, text) {
  const div = document.createElement('div');
  div.className = `banner ${kind}`;
  div.innerHTML = `<span class="icon">${icon}</span><span>${text}</span>`;
  return div;
}

function renderBanners({ alertas, streak }) {
  bannerSlot.innerHTML = '';

  if (alertas?.bandera_roja) {
    bannerSlot.appendChild(makeBanner('critical', '⚠️', 'Síntomas de alerta reportados en la rodilla. Considera escalar a fisioterapeuta o traumatólogo.'));
  } else if (alertas?.dolor_alto) {
    bannerSlot.appendChild(makeBanner('warning', '⚠', 'Dolor de rodilla alto. Reduce carga en el entrenamiento.'));
  }

  if (streak?.estado === 'zona_de_regreso') {
    bannerSlot.appendChild(makeBanner('info', '↺', 'No compensar. No castigarse. No reiniciar desde cero. Regresa al protocolo mínimo hoy.'));
  } else if (streak?.estado === 'recalibrar') {
    bannerSlot.appendChild(makeBanner('info', '↺', 'Llevas varios días sin check-in. Regresa al protocolo mínimo cuando puedas — la evidencia acumulada no se borra.'));
  }
}

function renderStats(streak) {
  statRacha.textContent = streak?.racha_actual ?? '—';
  statMejorRacha.textContent = streak?.mejor_racha ?? '—';
  statDiasVivos.textContent = streak?.total_dias_vivos_historico ?? '—';
}

function renderLatest(row) {
  if (!row) {
    latestGrid.innerHTML = '<div class="empty-state">Sin registros todavía.</div>';
    return;
  }
  const items = [
    ['Fecha', formatFechaCorta(row.fecha)],
    ['Peso', row.peso_kg != null ? `${formatNumero(row.peso_kg)} kg` : '—'],
    ['Dolor rodilla', `${row.dolor_rodilla ?? '—'}/10`],
    ['Pasos', row.pasos ?? '—'],
    ['Movimiento', row.minutos_movimiento != null ? `${row.minutos_movimiento} min` : '—'],
    ['Hora dormir', row.hora_dormir || '—'],
  ];
  latestGrid.innerHTML = items
    .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`)
    .join('');
}

function baseChartOptions() {
  const gridColor = cssVar('--border');
  const tickColor = cssVar('--ink-muted');
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        mode: 'index',
        intersect: false,
      },
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: tickColor, maxRotation: 0, autoSkip: true },
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: tickColor },
      },
    },
    interaction: { mode: 'index', intersect: false },
  };
}

function renderPesoChart(rows) {
  const ctx = document.getElementById('chart-peso');
  const labels = rows.map((r) => formatFechaCorta(r.fecha));
  const data = rows.map((r) => r.peso_kg);

  if (charts.peso) charts.peso.destroy();
  charts.peso = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data,
        borderColor: cssVar('--series-1'),
        backgroundColor: cssVar('--series-1'),
        borderWidth: 2,
        pointRadius: 2,
        tension: 0.2,
        spanGaps: true,
      }],
    },
    options: baseChartOptions(),
  });
}

function renderPasosChart(rows) {
  const ctx = document.getElementById('chart-pasos');
  const labels = rows.map((r) => formatFechaCorta(r.fecha));
  const data = rows.map((r) => r.pasos);

  if (charts.pasos) charts.pasos.destroy();
  charts.pasos = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: cssVar('--series-2'),
        maxBarThickness: 20,
      }],
    },
    options: baseChartOptions(),
  });
}

function renderDolorChart(rows) {
  const ctx = document.getElementById('chart-dolor');
  const labels = rows.map((r) => formatFechaCorta(r.fecha));
  const data = rows.map((r) => r.dolor_rodilla);
  const warningColor = cssVar('--status-warning');
  const criticalColor = cssVar('--status-critical');
  const seriesColor = cssVar('--series-3');

  const pointColors = rows.map((r) => (r.bandera_roja_rodilla ? criticalColor : seriesColor));
  const pointRadii = rows.map((r) => (r.bandera_roja_rodilla ? 5 : 2));

  if (charts.dolor) charts.dolor.destroy();
  charts.dolor = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Dolor de rodilla',
          data,
          borderColor: seriesColor,
          backgroundColor: seriesColor,
          borderWidth: 2,
          pointBackgroundColor: pointColors,
          pointRadius: pointRadii,
          tension: 0.2,
          spanGaps: true,
        },
        {
          label: 'Umbral de alerta',
          data: rows.map(() => 5),
          borderColor: warningColor,
          borderDash: [6, 4],
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      ...baseChartOptions(),
      scales: {
        ...baseChartOptions().scales,
        y: { ...baseChartOptions().scales.y, min: 0, max: 10 },
      },
    },
  });
}

async function loadAndRender() {
  try {
    const data = await getCheckin('30d');
    renderBanners({ alertas: data.alertas, streak: data.streak });
    renderStats(data.streak);
    renderLatest(data.ultimo_registro);
    renderPesoChart(data.rows);
    renderPasosChart(data.rows);
    renderDolorChart(data.rows);
  } catch (err) {
    console.error('Error cargando dashboard', err);
  }
}

function startPolling() {
  stopPolling();
  pollTimer = setInterval(loadAndRender, POLL_INTERVAL_MS);
}

function stopPolling() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = null;
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    loadAndRender();
    startPolling();
  } else {
    stopPolling();
  }
});

loadAndRender();
startPolling();
