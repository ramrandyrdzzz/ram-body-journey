import { MIN_MOVEMENT_MINUTES, RETURN_ZONE_MAX_DAYS } from './constants.js';

export function isDiaMinimoViable(row) {
  return row.peso_kg != null && row.proteina_ok === true
    && row.minutos_movimiento != null && row.minutos_movimiento >= MIN_MOVEMENT_MINUTES;
}

function daysBetween(fromISO, toISO) {
  const from = new Date(`${fromISO}T00:00:00Z`);
  const to = new Date(`${toISO}T00:00:00Z`);
  return Math.round((to - from) / 86_400_000);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * rows: historial completo ordenado o no, cada uno con { fecha, ...campos crudos }.
 * Calcula todo desde los campos crudos, nunca confía en snapshots guardados.
 */
export function computeStreak(rows) {
  const sorted = [...rows]
    .filter((r) => r.fecha)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

  const viableByDate = new Map(
    sorted.map((r) => [r.fecha, isDiaMinimoViable(r)])
  );

  let mejorRacha = 0;
  let rachaActual = 0;
  let totalDiasVivos = 0;
  let ultimaFechaViva = null;

  for (const r of sorted) {
    const viable = viableByDate.get(r.fecha);
    if (viable) {
      rachaActual += 1;
      totalDiasVivos += 1;
      ultimaFechaViva = r.fecha;
      if (rachaActual > mejorRacha) mejorRacha = rachaActual;
    } else {
      rachaActual = 0;
    }
  }

  const today = todayISO();
  const diasDesdeUltimoDiaVivo = ultimaFechaViva != null
    ? daysBetween(ultimaFechaViva, today)
    : null;

  let estado;
  if (diasDesdeUltimoDiaVivo === null) {
    estado = 'sin_datos';
  } else if (diasDesdeUltimoDiaVivo <= 0) {
    estado = 'activo';
  } else if (diasDesdeUltimoDiaVivo <= RETURN_ZONE_MAX_DAYS) {
    estado = 'zona_de_regreso';
  } else {
    estado = 'recalibrar';
  }

  return {
    racha_actual: rachaActual,
    mejor_racha: mejorRacha,
    total_dias_vivos_historico: totalDiasVivos,
    dias_desde_ultimo_dia_vivo: diasDesdeUltimoDiaVivo,
    estado,
  };
}
