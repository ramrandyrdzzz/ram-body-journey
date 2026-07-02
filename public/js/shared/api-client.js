const DEFAULT_TIMEOUT_MS = 10_000;

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const res = await fetch(path, { ...options, signal: controller.signal });

    if (res.status === 429 && !options._retried) {
      await new Promise((r) => setTimeout(r, 5000));
      return request(path, { ...options, _retried: true });
    }

    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.error || `Error ${res.status}`);
    }
    return body;
  } finally {
    clearTimeout(timeout);
  }
}

export function getCheckin(range = '30d') {
  return request(`/api/checkin?range=${encodeURIComponent(range)}`);
}

export function postCheckin(payload) {
  return request('/api/checkin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}
