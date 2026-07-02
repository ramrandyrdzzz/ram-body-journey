import { getSheets, getSheetId } from './_lib/sheets-client.js';
import { DATA_RANGE, SHEET_TAB_NAME, COL, READ_CACHE_TTL_MS, KNEE_PAIN_WARNING_THRESHOLD } from './_lib/constants.js';
import { validateCheckinPayload, ValidationError } from './_lib/validate.js';
import { rowArrayToObject, objectToRowArray, durmioAntesMedianoche } from './_lib/rows.js';
import { computeStreak, isDiaMinimoViable } from './_lib/streak.js';

let readCache = { data: null, ts: 0 };

async function fetchAllRows() {
  const now = Date.now();
  if (readCache.data && now - readCache.ts < READ_CACHE_TTL_MS) {
    return readCache.data;
  }
  const sheets = getSheets();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: getSheetId(),
    range: DATA_RANGE,
  });
  const rows = (res.data.values || []).map(rowArrayToObject).filter((r) => r.fecha);
  readCache = { data: rows, ts: now };
  return rows;
}

function invalidateCache() {
  readCache = { data: null, ts: 0 };
}

function rangeToDays(range) {
  switch (range) {
    case '7d': return 7;
    case '90d': return 90;
    case 'all': return Infinity;
    case '30d':
    default: return 30;
  }
}

function resumen7d(rows) {
  const sorted = [...rows].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const last7 = sorted.slice(0, 7);
  const pesos = last7.map((r) => r.peso_kg).filter((v) => v != null);
  const pasos = last7.map((r) => r.pasos).filter((v) => v != null);
  const dolores = last7.map((r) => r.dolor_rodilla).filter((v) => v != null);
  return {
    peso_promedio: pesos.length ? round1(pesos.reduce((a, b) => a + b, 0) / pesos.length) : null,
    pasos_promedio: pasos.length ? Math.round(pasos.reduce((a, b) => a + b, 0) / pasos.length) : null,
    dolor_max: dolores.length ? Math.max(...dolores) : null,
  };
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function computeAlertas(row) {
  if (!row) return { dolor_alto: false, bandera_roja: false };
  return {
    dolor_alto: row.dolor_rodilla >= KNEE_PAIN_WARNING_THRESHOLD,
    bandera_roja: row.bandera_roja_rodilla === true,
  };
}

async function handlePost(req, res) {
  let payload;
  try {
    payload = validateCheckinPayload(req.body);
  } catch (err) {
    if (err instanceof ValidationError) {
      return res.status(400).json({ ok: false, error: err.message });
    }
    throw err;
  }

  const sheets = getSheets();
  const spreadsheetId = getSheetId();

  const getRes = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: DATA_RANGE,
  });
  const rawRows = getRes.data.values || [];
  const rows = rawRows.map(rowArrayToObject).filter((r) => r.fecha);

  const nowISO = new Date().toISOString();
  const newRawEntry = {
    fecha: payload.fecha,
    peso_kg: payload.peso_kg,
    proteina_ok: payload.proteina_ok,
    dolor_rodilla: payload.dolor_rodilla,
    bandera_roja_rodilla: payload.bandera_roja_rodilla,
    minutos_movimiento: payload.minutos_movimiento,
    pasos: payload.pasos,
    hora_dormir: payload.hora_dormir,
    notas: payload.notas,
  };
  newRawEntry.durmio_antes_medianoche = durmioAntesMedianoche(payload.hora_dormir);
  newRawEntry.dia_minimo_viable = isDiaMinimoViable(newRawEntry);

  const mergedRows = [
    ...rows.filter((r) => r.fecha !== payload.fecha),
    newRawEntry,
  ];
  const streak = computeStreak(mergedRows);

  const fullEntry = {
    ...newRawEntry,
    racha_actual: streak.racha_actual,
    mejor_racha: streak.mejor_racha,
    actualizado_en: nowISO,
  };
  const rowArray = objectToRowArray(fullEntry);

  const existingIndex = rawRows.findIndex((r) => r[COL.fecha] === payload.fecha);
  if (existingIndex >= 0) {
    const rowNumber = existingIndex + 2; // +1 header, +1 1-indexed
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `${SHEET_TAB_NAME}!A${rowNumber}:N${rowNumber}`,
      valueInputOption: 'USER_ENTERED',
      requestBody: { values: [rowArray] },
    });
  } else {
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: DATA_RANGE,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      requestBody: { values: [rowArray] },
    });
  }

  invalidateCache();

  return res.status(200).json({
    ok: true,
    fecha: payload.fecha,
    dia_minimo_viable: newRawEntry.dia_minimo_viable,
    racha_actual: streak.racha_actual,
    mejor_racha: streak.mejor_racha,
    alertas: computeAlertas(newRawEntry),
  });
}

async function handleGet(req, res) {
  const rows = await fetchAllRows();
  const streak = computeStreak(rows);

  const days = rangeToDays(req.query.range);
  const sorted = [...rows].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  const limitedRows = Number.isFinite(days)
    ? sorted.filter((r) => {
        const d = new Date(`${r.fecha}T00:00:00Z`);
        const cutoff = new Date();
        cutoff.setUTCDate(cutoff.getUTCDate() - days);
        return d >= cutoff;
      })
    : sorted;

  const latest = sorted[sorted.length - 1] || null;

  return res.status(200).json({
    rows: limitedRows,
    streak,
    resumen_7d: resumen7d(rows),
    alertas: computeAlertas(latest),
    ultimo_registro: latest,
  });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      return await handlePost(req, res);
    }
    if (req.method === 'GET') {
      return await handleGet(req, res);
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  } catch (err) {
    console.error('checkin handler error', err);
    return res.status(500).json({ ok: false, error: 'Error interno del servidor' });
  }
}
