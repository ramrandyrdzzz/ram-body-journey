import { COL, HEADERS } from './constants.js';

function toBool(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.trim().toUpperCase() === 'TRUE';
  return false;
}

function toNumOrNull(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

function toIntOrNull(v) {
  const n = toNumOrNull(v);
  return n == null ? null : Math.round(n);
}

/** Convierte una fila cruda del Sheet (array de strings) a un objeto tipado. */
export function rowArrayToObject(arr) {
  return {
    fecha: arr[COL.fecha] || '',
    peso_kg: toNumOrNull(arr[COL.peso_kg]),
    proteina_ok: toBool(arr[COL.proteina_ok]),
    dolor_rodilla: toIntOrNull(arr[COL.dolor_rodilla]) ?? 0,
    bandera_roja_rodilla: toBool(arr[COL.bandera_roja_rodilla]),
    minutos_movimiento: toIntOrNull(arr[COL.minutos_movimiento]) ?? 0,
    pasos: toIntOrNull(arr[COL.pasos]),
    hora_dormir: arr[COL.hora_dormir] || null,
    durmio_antes_medianoche: toBool(arr[COL.durmio_antes_medianoche]),
    dia_minimo_viable: toBool(arr[COL.dia_minimo_viable]),
    racha_actual: toIntOrNull(arr[COL.racha_actual]) ?? 0,
    mejor_racha: toIntOrNull(arr[COL.mejor_racha]) ?? 0,
    notas: arr[COL.notas] || '',
    actualizado_en: arr[COL.actualizado_en] || '',
  };
}

/** Convierte un objeto tipado a la fila cruda (array) en el orden de HEADERS. */
export function objectToRowArray(obj) {
  return HEADERS.map((key) => {
    const v = obj[key];
    if (v == null) return '';
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
    return v;
  });
}

export function durmioAntesMedianoche(horaDormir) {
  if (!horaDormir) return false;
  const [h] = horaDormir.split(':').map(Number);
  return !(h >= 0 && h < 5);
}
