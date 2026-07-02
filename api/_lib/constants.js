export const SHEET_TAB_NAME = process.env.SHEET_TAB_NAME || 'DailyCheckin';

export const DATA_RANGE = `${SHEET_TAB_NAME}!A2:N`;
export const HEADER_RANGE = `${SHEET_TAB_NAME}!A1:N1`;

export const HEADERS = [
  'fecha',
  'peso_kg',
  'proteina_ok',
  'dolor_rodilla',
  'bandera_roja_rodilla',
  'minutos_movimiento',
  'pasos',
  'hora_dormir',
  'durmio_antes_medianoche',
  'dia_minimo_viable',
  'racha_actual',
  'mejor_racha',
  'notas',
  'actualizado_en',
];

export const COL = HEADERS.reduce((acc, name, i) => {
  acc[name] = i;
  return acc;
}, {});

export const MIN_MOVEMENT_MINUTES = 10;
export const KNEE_PAIN_WARNING_THRESHOLD = 5;
export const RETURN_ZONE_MAX_DAYS = 5;

export const READ_CACHE_TTL_MS = 20_000;
