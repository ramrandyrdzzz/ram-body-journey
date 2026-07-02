const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export class ValidationError extends Error {}

export function validateCheckinPayload(body) {
  if (!body || typeof body !== 'object') {
    throw new ValidationError('Body inválido');
  }

  const { fecha, peso_kg, proteina_ok, dolor_rodilla, bandera_roja_rodilla,
    minutos_movimiento, pasos, hora_dormir, notas } = body;

  if (!DATE_RE.test(fecha)) {
    throw new ValidationError('fecha debe tener formato YYYY-MM-DD');
  }
  if (peso_kg != null && !(typeof peso_kg === 'number' && peso_kg > 0 && peso_kg < 300)) {
    throw new ValidationError('peso_kg debe ser un número entre 0 y 300');
  }
  if (typeof proteina_ok !== 'boolean') {
    throw new ValidationError('proteina_ok debe ser booleano');
  }
  if (!(Number.isInteger(dolor_rodilla) && dolor_rodilla >= 0 && dolor_rodilla <= 10)) {
    throw new ValidationError('dolor_rodilla debe ser un entero entre 0 y 10');
  }
  if (bandera_roja_rodilla != null && typeof bandera_roja_rodilla !== 'boolean') {
    throw new ValidationError('bandera_roja_rodilla debe ser booleano');
  }
  if (!(Number.isInteger(minutos_movimiento) && minutos_movimiento >= 0)) {
    throw new ValidationError('minutos_movimiento debe ser un entero >= 0');
  }
  if (pasos != null && !(Number.isInteger(pasos) && pasos >= 0)) {
    throw new ValidationError('pasos debe ser un entero >= 0');
  }
  if (hora_dormir != null && hora_dormir !== '' && !TIME_RE.test(hora_dormir)) {
    throw new ValidationError('hora_dormir debe tener formato HH:mm (24h)');
  }
  if (notas != null && typeof notas !== 'string') {
    throw new ValidationError('notas debe ser texto');
  }

  return {
    fecha,
    peso_kg: peso_kg ?? null,
    proteina_ok,
    dolor_rodilla,
    bandera_roja_rodilla: bandera_roja_rodilla ?? false,
    minutos_movimiento,
    pasos: pasos ?? null,
    hora_dormir: hora_dormir || null,
    notas: notas || '',
  };
}
