// Interactie voor de testfunnel (/test/): het formulier versturen naar
// FormSubmit (beheerder ontvangt de mail + de indiener krijgt automatisch een
// gepersonaliseerde bevestiging), optioneel ook naar een webhook (CRM /
// WhatsApp-automatisering), en daarna de live status tonen.

const data = JSON.parse(document.getElementById('bbs-funnel-data').textContent);
const t = data.text;
const form = document.querySelector('[data-funnel-form]');

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));

const fields = {
  name: form.querySelector('#t-name'),
  email: form.querySelector('#t-email'),
  phone: form.querySelector('#t-phone'),
  company: form.querySelector('#t-company'),
  message: form.querySelector('#t-message'),
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function errorFor(input) {
  const value = input.value.trim();
  if (input === fields.name) return value ? '' : t.form.errors.nameMissing;
  if (input === fields.email) {
    if (!value) return t.form.errors.emailMissing;
    return EMAIL_PATTERN.test(value) ? '' : t.form.errors.emailInvalid;
  }
  if (input === fields.phone) {
    if (!value) return t.form.errors.phoneMissing;
    const digits = value.replace(/\D/g, '');
    return /^[\d\s+\-().]+$/.test(value) && digits.length >= 10 && digits.length <= 15 ? '' : t.form.errors.phoneInvalid;
  }
  return '';
}

function showError(input, message) {
  const el = form.querySelector(`[data-error-for="${input.id}"]`);
  el.textContent = message;
  el.hidden = !message;
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
}

for (const input of [fields.name, fields.email, fields.phone]) {
  input.addEventListener('blur', () => {
    if (input.value.trim() || input.hasAttribute('aria-invalid')) showError(input, errorFor(input));
  });
  input.addEventListener('input', () => {
    if (input.hasAttribute('aria-invalid')) showError(input, errorFor(input));
  });
}

const alertEl = form.querySelector('[data-funnel-alert]');
const statusEl = document.querySelector('[data-funnel-status]');
const submitButton = form.querySelector('[data-submit]');
const submitLabel = form.querySelector('[data-submit-label]');

function values() {
  return {
    name: fields.name.value.trim(),
    email: fields.email.value.trim(),
    phone: fields.phone.value.trim(),
    company: fields.company.value.trim(),
    modules: [...form.querySelectorAll('input[name="module"]:checked')].map((box) => box.value),
    message: fields.message.value.trim(),
  };
}

function whatsappLink(v) {
  return `https://wa.me/${data.whatsapp}?text=${encodeURIComponent(fill(t.whatsappText, { name: v.name, siteName: data.siteName }))}`;
}

function showStatus(v) {
  form.hidden = true;
  alertEl.hidden = true;
  statusEl.querySelector('[data-status-sent]').textContent = `${t.status.sent} — ${v.name}`;
  statusEl.querySelector('[data-status-admin]').textContent = fill(t.status.admin, { email: data.adminEmail });
  statusEl.querySelector('[data-status-reply]').textContent = fill(t.status.reply, { email: v.email });
  statusEl.querySelector('[data-status-webhook]').textContent = data.webhook ? t.status.webhookSet : t.status.webhookUnset;
  statusEl.querySelector('[data-status-whatsapp]').href = whatsappLink(v);
  statusEl.hidden = false;
  statusEl.focus();
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  alertEl.hidden = true;

  const problems = [fields.name, fields.email, fields.phone].map((input) => [input, errorFor(input)]);
  for (const [input, message] of problems) showError(input, message);
  const firstProblem = problems.find(([, message]) => message);
  if (firstProblem) {
    firstProblem[0].focus();
    return;
  }

  if (form.elements._honey.value) return;

  const v = values();
  const payload = {
    naam: v.name,
    email: v.email,
    telefoon: v.phone,
    bedrijf: v.company || '-',
    modules: v.modules.join(', ') || '-',
    bericht: v.message || '-',
    _subject: fill(t.subject, { name: v.name }),
    _replyto: v.email,
    _template: 'table',
    _autoresponse: fill(t.autoReply, { name: v.name, siteName: data.siteName }),
  };

  submitButton.disabled = true;
  submitLabel.textContent = t.form.sending;
  form.setAttribute('aria-busy', 'true');
  try {
    // Optioneel: dezelfde gegevens naar de webhook (CRM / WhatsApp-API).
    // Faalt de webhook, dan loopt het formulier gewoon door.
    if (data.webhook) {
      fetch(data.webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'testfunnel', ...payload }),
      }).catch(() => {});
    }

    const response = await fetch(data.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || String(result.success) !== 'true') {
      throw new Error(result.message || `HTTP ${response.status}`);
    }
    showStatus(v);
  } catch (error) {
    console.warn('Testaanvraag niet verstuurd:', error);
    alertEl.querySelector('[data-whatsapp-fallback]').href = whatsappLink(v);
    alertEl.hidden = false;
  } finally {
    submitButton.disabled = false;
    submitLabel.textContent = t.form.submit;
    form.removeAttribute('aria-busy');
  }
});

statusEl.querySelector('[data-funnel-again]').addEventListener('click', () => {
  form.reset();
  for (const input of [fields.name, fields.email, fields.phone]) showError(input, '');
  statusEl.hidden = true;
  form.hidden = false;
  fields.name.focus();
});
