import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('v5.9.2 outcomeHold gates decisive outcome surfaces', () => {
  assert.match(html, /function outcomeHold\(view\)/);
  assert.match(html, /sr\.final && sr\.handId===view\.handId && !sr\.done && !sr\.late/);
  // winner class / glow / bounce / chips / log / peek / haptic all gated
  assert.ok((html.match(/outcomeHold\(view\)/g) || []).length >= 8);
  assert.match(html, /if\(!outcomeHold\(view\)\) renderLog\(view\.log\)/);
  assert.match(html, /决胜比牌中，落定后再看账/);
  assert.match(html, /classList\.toggle\('settled', view\.phase==='ended' && !outcomeHold\(view\)\)/);
});
