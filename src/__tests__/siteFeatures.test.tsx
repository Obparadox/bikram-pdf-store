import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminSiteSectionsSection } from '../components/admin/AdminSiteSectionsSection';
import { SmartToolsSection } from '../components/tools/SmartToolsSection';
import {
  DEFAULT_SITE_FEATURES,
  SITE_FEATURE_KEYS,
  SITE_FEATURE_META,
  getEnabledSmartTools,
  normalizeSiteFeatures,
} from '../utils/siteFeatures';

describe('site features: defaults and normalising', () => {
  it('has everything on by default', () => {
    for (const key of SITE_FEATURE_KEYS) expect(DEFAULT_SITE_FEATURES[key]).toBe(true);
  });

  it('only an explicit false turns a feature off', () => {
    const result = normalizeSiteFeatures({ smartToolChecklist: false, smartToolPdf: 'no', cspServices: 0, extra: false });
    expect(result.smartToolChecklist).toBe(false);
    expect(result.smartToolPdf).toBe(true);
    expect(result.cspServices).toBe(true);
    expect('extra' in result).toBe(false);
  });

  it('handles missing or broken data safely', () => {
    expect(normalizeSiteFeatures(undefined)).toEqual(DEFAULT_SITE_FEATURES);
    expect(normalizeSiteFeatures(null)).toEqual(DEFAULT_SITE_FEATURES);
    expect(normalizeSiteFeatures('oops')).toEqual(DEFAULT_SITE_FEATURES);
  });

  it('has a label for every key', () => {
    expect(SITE_FEATURE_META.map((m) => m.key).sort()).toEqual([...SITE_FEATURE_KEYS].sort());
  });
});

describe('site features: smart tools list', () => {
  it('removes only the switched-off tool', () => {
    const tools = getEnabledSmartTools({ ...DEFAULT_SITE_FEATURES, smartToolChecklist: false });
    expect(tools).toEqual(['image', 'pdf', 'age', 'qr', 'cost']);
  });

  it('hides all tools when the whole section is off', () => {
    expect(getEnabledSmartTools({ ...DEFAULT_SITE_FEATURES, smartTools: false })).toEqual([]);
  });
});

describe('site features: rendering', () => {
  it('does not show the Document Checklist tab when it is off', () => {
    const on = renderToStaticMarkup(<SmartToolsSection enabledTools={['image', 'pdf', 'age', 'checklist']} />);
    const off = renderToStaticMarkup(<SmartToolsSection enabledTools={['image', 'pdf', 'age']} />);
    expect(on).toContain('Document Checklist');
    expect(off).not.toContain('Document Checklist');
    expect(off).toContain('Age Calculator');
  });

  it('renders nothing when no tool is enabled', () => {
    expect(renderToStaticMarkup(<SmartToolsSection enabledTools={[]} />)).toBe('');
  });

  it('falls back to the first enabled tool', () => {
    const html = renderToStaticMarkup(<SmartToolsSection enabledTools={['age']} />);
    expect(html).toContain('Date of birth');
    expect(html).not.toContain('Choose image');
  });

  it('admin page shows a switch for every feature', () => {
    const html = renderToStaticMarkup(
      <AdminSiteSectionsSection
        siteFeatures={{ ...DEFAULT_SITE_FEATURES, smartToolChecklist: false }}
        onSaveSiteFeatures={async () => {}}
        onNotify={() => {}}
      />
    );
    for (const meta of SITE_FEATURE_META) expect(html).toContain(meta.label.replace(/&/g, '&amp;'));
    expect(html).toContain('Document checklist: off');
    expect(html).toContain('Age calculator: on');
  });
});

describe('site features: Firestore rules stay in sync with the code', () => {
  const rules = fs.readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8');
  const start = rules.indexOf('function isValidFeatureConfig');
  const fn = rules.slice(start, rules.indexOf('function isValidPaymentConfig'));

  it('validates every key as a boolean', () => {
    expect(start).toBeGreaterThan(-1);
    for (const key of SITE_FEATURE_KEYS) {
      expect(fn).toContain(`'${key}'`);
      expect(fn).toContain(`data.${key} is bool`);
    }
  });

  it('allows only admins to write and nobody to delete the features document', () => {
    const block = rules.slice(rules.indexOf('match /store_config/{configId}'), rules.indexOf('// Customer Orders'));
    expect(block).toContain("configId == 'features'");
    expect(block).toMatch(/configId == 'features'\s*&& isAdmin\(\)/);
    expect(block).toContain('allow delete: if false;');
  });
});
