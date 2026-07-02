import { postCheckin, getCheckin } from './shared/api-client.js';
import { todayLocalISO } from './shared/format.js';

const form = document.getElementById('checkin-form');
const fechaInput = document.getElementById('fecha');
const submitBtn = document.getElementById('submit-btn');
const toast = document.getElementById('toast');
const bannerSlot = document.getElementById('banner-slot');

fechaInput.value = todayLocalISO();

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

function renderBanner({ alertas, dia_minimo_viable, streak_estado }) {
  bannerSlot.innerHTML = '';

  if (alertas?.bandera_roja) {
    bannerSlot.appendChild(makeBanner('critical', '⚠️', 'Reportaste síntomas de alerta en la rodilla. Considera escalar a fisioterapeuta o traumatólogo.'));
  } else if (alertas?.dolor_alto) {
    bannerSlot.appendChild(makeBanner('warning', '⚠', 'Dolor de rodilla alto hoy. Reduce carga en el entrenamiento.'));
  }

  if (streak_estado === 'zona_de_regreso') {
    bannerSlot.appendChild(makeBanner('info', '↺', 'No compensar. No castigarse. No reiniciar desde cero. Regresa al protocolo mínimo hoy.'));
  }
}

function makeBanner(kind, icon, text) {
  const div = document.createElement('div');
  div.className = `banner ${kind}`;
  div.innerHTML = `<span class="icon">${icon}</span><span>${text}</span>`;
  return div;
}

async function prefillAlerts() {
  try {
    const data = await getCheckin('7d');
    renderBanner({ alertas: data.alertas, streak_estado: data.streak?.estado });
  } catch (err) {
    console.warn('No se pudo cargar el estado inicial', err);
  }
}

function toPayload(formData) {
  const pesoRaw = formData.get('peso_kg');
  const pasosRaw = formData.get('pasos');
  const horaRaw = formData.get('hora_dormir');

  return {
    fecha: formData.get('fecha'),
    peso_kg: pesoRaw ? Number(pesoRaw) : null,
    proteina_ok: formData.get('proteina_ok') === 'on',
    dolor_rodilla: Number(formData.get('dolor_rodilla') || 0),
    bandera_roja_rodilla: formData.get('bandera_roja_rodilla') === 'on',
    minutos_movimiento: Number(formData.get('minutos_movimiento') || 0),
    pasos: pasosRaw ? Number(pasosRaw) : null,
    hora_dormir: horaRaw || null,
    notas: formData.get('notas') || '',
  };
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  submitBtn.disabled = true;
  submitBtn.textContent = 'Guardando...';

  try {
    const payload = toPayload(new FormData(form));
    const result = await postCheckin(payload);

    renderBanner({
      alertas: result.alertas,
      dia_minimo_viable: result.dia_minimo_viable,
    });

    showToast(
      result.dia_minimo_viable
        ? `Guardado. Día mínimo viable cumplido. Racha: ${result.racha_actual}`
        : 'Guardado. Hoy no se cumplió el día mínimo viable, pero el sistema sigue vivo.'
    );
  } catch (err) {
    console.error(err);
    showToast(`Error al guardar: ${err.message}`);
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = 'Guardar check-in';
  }
});

prefillAlerts();
