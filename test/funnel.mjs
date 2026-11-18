import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { renderFunnel } from '../site/assets/js/render/funnel.js';
import { checkContent } from '../site/assets/js/content.js';

const content = JSON.parse(readFileSync(new URL('../inhoud.json', import.meta.url), 'utf8'));

for (const lang of ['nl', 'en']) {
  const doc = renderFunnel(content, lang);

  test(`funnel ${lang}: pagina bevat formulier, modulekaarten, honeypot en CSP`, () => {
    assert.match(doc, new RegExp(`<html lang="${lang}"`));
    assert.match(doc, /http-equiv="Content-Security-Policy"/);
    assert.match(doc, /data-funnel-form/);
    for (const id of ['t-name', 't-email', 't-phone', 't-company', 't-message']) {
      assert.ok(doc.includes(`id="${id}"`), id);
    }
    for (const item of content.copy[lang].funnel.modules.items) {
      assert.ok(doc.includes(item.title), item.title);
    }
    assert.match(doc, /name="_honey"/);
    assert.match(doc, /name="_autoresponse"/);
    assert.doesNotMatch(doc, /undefined|NaN/);
  });

  test(`funnel ${lang}: client-data is geldige JSON met endpoint en teksten`, () => {
    const match = doc.match(/<script type="application\/json" id="bbs-funnel-data">([\s\S]*?)<\/script>/);
    assert.ok(match, 'bbs-funnel-data ontbreekt');
    const data = JSON.parse(match[1]);
    assert.equal(data.lang, lang);
    assert.match(data.endpoint, /^https:\/\//);
    assert.ok('webhook' in data);
    assert.ok(data.text.autoReply.includes('{name}'));
    assert.ok(data.text.whatsappText.includes('{name}'));
  });
}

test('funnel: webhook-validatie in checkContent', () => {
  const clone = structuredClone(content);
  clone.site.funnel.webhook = 'http://geen-https';
  assert.ok(checkContent(clone).some((p) => p.path === 'site.funnel.webhook'));
  clone.site.funnel.webhook = 'https://hooks.example.com/testfunnel';
  assert.ok(!checkContent(clone).some((p) => p.path === 'site.funnel.webhook'));
  clone.site.funnel.webhook = '';
  assert.ok(!checkContent(clone).some((p) => p.path === 'site.funnel.webhook'));
});
