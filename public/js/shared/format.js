export function todayLocalISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatFechaCorta(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export function formatNumero(n, decimals = 1) {
  if (n == null || Number.isNaN(n)) return '—';
  return Number(n).toFixed(decimals).replace(/\.0$/, '');
}
