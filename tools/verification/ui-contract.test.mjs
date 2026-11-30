import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

const design = readFileSync('DESIGN.md', 'utf8');
const ux = readFileSync('UX-CONTRACT.md', 'utf8');
const manifest = JSON.parse(readFileSync('premium-ui.json', 'utf8'));
const tokens = readFileSync('packages/ui/src/tokens.css', 'utf8');
test('design mirrors canonical runtime palette', () => {
  const frontmatter = parse(design.split('---')[1]);
  for (const [key, value] of Object.entries(frontmatter.colors)) {
    assert.ok(tokens.includes(`--${key}: ${value}`), `Token drift: ${key}`);
  }
});
test('interaction contract and manifest name real canonical owners and evidence', () => {
  assert.equal(manifest.canonicalMap, 'UX-CONTRACT.md');
  for (const capability of manifest.projectCapabilities) assert.ok(ux.includes(`| ${capability} |`));
  for (const path of Object.values(manifest.evidence)) assert.ok(existsSync(path), `Missing evidence: ${path}`);
  for (const row of ux.split('\n').filter((line) => line.startsWith('| ') && line.includes('apps/'))) {
    const owner = row.split('|')[2].trim();
    assert.ok(existsSync(owner), `Missing canonical owner: ${owner}`);
  }
  assert.ok(ux.includes('No domain navigation'));
});
