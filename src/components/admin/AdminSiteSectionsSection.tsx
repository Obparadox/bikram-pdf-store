import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw, Save, ToggleLeft, ToggleRight } from 'lucide-react';
import {
  DEFAULT_SITE_FEATURES,
  SITE_FEATURE_META,
  SiteFeatureKey,
  SiteFeatureSettings,
} from '../../utils/siteFeatures';

interface AdminSiteSectionsSectionProps {
  siteFeatures: SiteFeatureSettings;
  onSaveSiteFeatures: (features: SiteFeatureSettings) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const AdminSiteSectionsSection: React.FC<AdminSiteSectionsSectionProps> = ({
  siteFeatures,
  onSaveSiteFeatures,
  onNotify,
}) => {
  const [draft, setDraft] = useState<SiteFeatureSettings>(siteFeatures);
  const [saving, setSaving] = useState(false);

  // Keep the form in step with the saved values (for example after another admin saves).
  useEffect(() => {
    setDraft(siteFeatures);
  }, [siteFeatures]);

  const hasChanges = useMemo(
    () => SITE_FEATURE_META.some((m) => draft[m.key] !== siteFeatures[m.key]),
    [draft, siteFeatures]
  );

  const toggle = (key: SiteFeatureKey) => {
    setDraft((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSiteFeatures(draft);
      onNotify('Site sections saved. Visitors will see the change in a few seconds.');
    } catch (err) {
      const text = err instanceof Error ? err.message : '';
      const denied = /permission|insufficient|denied/i.test(text);
      onNotify(
        denied
          ? 'Could not save. The new Firestore rules for "features" may not be published yet. See the setup note below.'
          : 'Could not save the site sections. Please try again.',
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const groups = ['Homepage sections', 'Smart Tools'] as const;
  const smartToolsOff = draft.smartTools === false;

  return (
    <div className="space-y-6">
      <p className="text-xs text-slate-600">
        Switch any section on or off. A section that is off disappears from the homepage and from the menu.
        Nothing is deleted, so you can switch it back on at any time.
      </p>

      {groups.map((group) => (
        <div key={group} className="space-y-2.5">
          <h3 className="text-sm font-bold text-slate-900">{group}</h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {SITE_FEATURE_META.filter((m) => m.group === group).map((m) => {
              const on = draft[m.key] !== false;
              const dimmed = group === 'Smart Tools' && m.key !== 'smartTools' && smartToolsOff;
              return (
                <li
                  key={m.key}
                  className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 bg-white ${
                    on ? 'border-emerald-200' : 'border-slate-200'
                  } ${dimmed ? 'opacity-60' : ''}`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">{m.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{m.description}</p>
                    {dimmed && (
                      <p className="text-[11px] text-amber-700 mt-1">Hidden because the whole Smart Tools section is off.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={`${m.label}: ${on ? 'on' : 'off'}`}
                    onClick={() => toggle(m.key)}
                    className={`shrink-0 inline-flex items-center gap-1 text-xs font-bold ${
                      on ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {on ? <ToggleRight className="w-8 h-8" aria-hidden="true" /> : <ToggleLeft className="w-8 h-8" aria-hidden="true" />}
                    <span className="w-7 text-left">{on ? 'ON' : 'OFF'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleSave}
          disabled={!hasChanges || saving}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          <span>{saving ? 'Saving...' : 'Save changes'}</span>
        </button>
        <button
          type="button"
          onClick={() => setDraft(DEFAULT_SITE_FEATURES)}
          disabled={saving}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 transition-colors"
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
          <span>Turn everything on</span>
        </button>
        {hasChanges && <span className="text-xs font-semibold text-amber-700">You have unsaved changes.</span>}
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-[11px] text-amber-900 flex gap-2">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          One-time setup: publish the updated <strong>firestore.rules</strong> file in Firebase Console
          (Firestore Database &rarr; Rules) so that saving this page is allowed. Until then, all sections stay visible.
        </p>
      </div>
    </div>
  );
};
