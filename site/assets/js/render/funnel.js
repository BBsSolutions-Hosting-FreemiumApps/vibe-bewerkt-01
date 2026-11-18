// Bouwt de testfunnel-pagina (/test/) uit inhoud.json. Zelfde principe als de
// hoofdpagina: alle inhoud in de HTML, JavaScript voegt alleen interactie toe.
// Draait bij het bouwen (Node) en kan in de editor als voorbeeld dienen.

import { html, raw, fill, jsonForScript } from './html.js';
import { icon, brandMark, whatsappIcon } from './icons.js';

const ACCENTS = ['midnight', 'emerald', 'ocean', 'amber'];
const MODES = ['dark', 'light', 'system'];

/**
 * @param {object} content de inhoud uit inhoud.json
 * @param {'nl'|'en'} lang
 */
export function renderFunnel(content, lang = 'nl') {
  const { site, style, copy } = content;
  const t = copy[lang].funnel;
  const accent = ACCENTS.includes(style.accent) ? style.accent : 'midnight';
  const mode = MODES.includes(style.mode) ? style.mode : 'dark';
  const root = '../';
  const [brandFirst, ...brandRest] = site.name.trim().split(/\s+/);
  const brandName = html`<span class="brand__name">${brandFirst}${brandRest.length ? html` <span class="brand__suffix">${brandRest.join(' ')}</span>` : ''}</span>`;
  const mark = () => (style.logo ? html`<img class="brand__mark brand__mark--image" src="${style.logo}" alt="">` : brandMark());
  const waLink = (text) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(text)}`;

  const clientData = {
    lang,
    endpoint: site.form.ajaxEndpoint,
    webhook: site.funnel?.webhook || '',
    whatsapp: site.whatsapp,
    adminEmail: site.email,
    siteName: site.name,
    text: {
      form: t.form,
      status: t.status,
      subject: t.subject,
      autoReply: t.autoReply,
      whatsappText: t.whatsappText,
    },
  };

  const moduleIds = ['formulieren', 'crm', 'triggers'];
  const moduleCards = t.modules.items
    .map(
      (item) => html`
      <li class="service">
        <span class="service__icon">${icon(item.icon)}</span>
        <h3 class="service__title">${item.title}</h3>
        <p class="service__text">${item.text}</p>
      </li>`,
    )
    .join('');
  const moduleChoices = t.modules.items
    .map(
      (item, i) => html`
          <label class="choice choice--option funnel__pick">
            <input type="checkbox" name="module" value="${moduleIds[i] ?? `module-${i}`}" checked>
            <span class="choice__body">
              <span class="choice__row"><span class="choice__title">${item.title}</span></span>
            </span>
          </label>`,
    )
    .join('');

  const field = ({ id, name, label, type = 'text', placeholder, required = true, multiline = false }) => html`
          <div class="field">
            <label class="field__label" for="${id}">${label}${required ? '' : html` <span class="field__optional">(${t.form.optional ?? 'optioneel'})</span>`}</label>
            ${
              multiline
                ? html`<textarea class="field__input" id="${id}" name="${name}" rows="3" placeholder="${placeholder}"></textarea>`
                : html`<input class="field__input" id="${id}" name="${name}" type="${type}" placeholder="${placeholder}"${required ? raw(' required') : ''} aria-describedby="${id}-error">`
            }
            <p class="field__error" id="${id}-error" data-error-for="${id}" hidden></p>
          </div>`;

  const doc = html`<!doctype html>
<html lang="${lang}" data-theme="${mode === 'light' ? 'light' : 'dark'}" data-accent="${accent}" data-scale="0">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${t.meta.title}</title>
<meta name="description" content="${t.meta.description}">
<link rel="canonical" href="${site.url}/test/">
<meta name="robots" content="noindex, nofollow">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https:; form-action https:; base-uri 'none'; object-src 'none'">
<meta name="theme-color" content="#150e20">
<meta name="color-scheme" content="dark light">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}assets/fonts/archivo-latin-wdth-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${root}assets/css/site.css">
<script type="module" src="${root}assets/js/funnel.js"></script>
</head>
<body>
<a class="skip-link" href="#inhoud">${copy[lang].skip}</a>
<header class="masthead">
  <div class="container masthead__inner">
    <a class="brand" href="${root}">${mark()}${brandName}</a>
    <a class="btn btn--ghost btn--small" href="${root}">${t.back}</a>
  </div>
</header>
<main id="inhoud" tabindex="-1">
  <section class="hero">
    <div class="container">
      <h1 class="hero__title">${t.hero.title}</h1>
      <p class="hero__lead">${t.hero.lead}</p>
    </div>
  </section>
  <section class="section">
    <div class="container">
      <div class="section__head">
        <h2 class="section__title">${t.modules.title}</h2>
        <p class="section__intro">${t.modules.intro}</p>
      </div>
      <ul class="services" role="list">${raw(moduleCards)}</ul>
    </div>
  </section>
  <section class="section" id="test">
    <div class="container">
      <div class="section__head">
        <h2 class="section__title">${t.form.title}</h2>
        <p class="section__intro">${t.form.intro}</p>
      </div>
      <form class="form" id="funnel-form" action="${site.form.fallbackAction}" method="POST" novalidate data-funnel-form>
        <input type="hidden" name="_subject" value="${fill(t.subject, { name: '' }).replace(/\s*\(\s*\)\s*$/, '').trimEnd()}">
        <input type="hidden" name="_template" value="table">
        <input type="hidden" name="_autoresponse" value="${t.autoReplyFallback}">
        <input type="text" name="_honey" value="" class="visually-hidden" tabindex="-1" autocomplete="off">
        ${field({ id: 't-name', name: 'naam', label: t.form.name, placeholder: t.form.namePlaceholder })}
        ${field({ id: 't-email', name: 'email', label: t.form.email, type: 'email', placeholder: t.form.emailPlaceholder })}
        ${field({ id: 't-phone', name: 'telefoon', label: t.form.phone, type: 'tel', placeholder: t.form.phonePlaceholder })}
        ${field({ id: 't-company', name: 'bedrijf', label: t.form.company, placeholder: t.form.companyPlaceholder, required: false })}
        <fieldset class="field">
          <legend class="field__label">${t.form.modulesLabel}</legend>
          <div class="choices">${raw(moduleChoices)}</div>
        </fieldset>
        ${field({ id: 't-message', name: 'bericht', label: t.form.message, placeholder: t.form.messagePlaceholder, required: false, multiline: true })}
        <div class="form__actions">
          <button type="submit" class="btn btn--mint btn--large" data-submit><span data-submit-label>${t.form.submit}</span></button>
        </div>
        <noscript><p class="section__intro">Zonder JavaScript wordt het formulier direct verstuurd; je krijgt dan de standaardbevestiging.</p></noscript>
        <div class="form__alert" data-funnel-alert role="alert" hidden>
          <p class="form__alert-title">${t.status.failTitle}</p>
          <p>${t.status.failText}</p>
          <a class="btn btn--outline btn--small" href="${waLink(t.whatsappText.replace('{name}', '').replace('{siteName}', site.name))}" target="_blank" rel="noopener" data-whatsapp-fallback>${whatsappIcon()}<span>${t.status.whatsappSend}</span></a>
        </div>
      </form>
      <div class="form-success funnel-status" data-funnel-status tabindex="-1" hidden>
        <span class="form-success__icon">${icon('check')}</span>
        <h2 class="form-success__title">${t.status.title}</h2>
        <ul class="funnel-status__list" role="list">
          <li>${icon('check', 'icon icon--check')}<span data-status-sent></span></li>
          <li>${icon('check', 'icon icon--check')}<span data-status-admin></span></li>
          <li>${icon('check', 'icon icon--check')}<span data-status-reply></span></li>
          <li>${icon('check', 'icon icon--check')}<span data-status-webhook></span></li>
          <li>${whatsappIcon('icon')}<span>${t.status.whatsappLabel}</span> <a class="btn btn--outline btn--small" href="#" target="_blank" rel="noopener" data-status-whatsapp>${t.status.whatsappSend}</a></li>
        </ul>
        <button type="button" class="btn btn--outline" data-funnel-again>${t.status.again}</button>
      </div>
    </div>
  </section>
</main>
<footer class="footer">
  <div class="container footer__base">
    <p>${fill(copy[lang].footer.rights, { year: new Date().getFullYear(), name: site.name })}</p>
    <a href="${root}">${t.back}</a>
  </div>
</footer>
<script type="application/json" id="bbs-funnel-data">${jsonForScript(clientData)}</script>
</body>
</html>
`;

  return String(doc).replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n');
}
