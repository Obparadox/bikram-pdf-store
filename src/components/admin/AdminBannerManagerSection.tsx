import { AffiliateReport } from './AffiliateReport';
import { prepareArtwork, isInlineArtwork } from '../../utils/bannerArtwork';
import { emptyDetails, offerLimits, isReferral, offerUrl, referralTemplates, missingTemplates } from '../../data/referrals';
import { OfferCard } from '../homepage/ReferralOffers';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Monitor,
  Plus,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BannerDesktopPosition,
  HomepageBannerRecord,
} from '../../data/storeData';
import { DEFAULT_HOMEPAGE_BANNERS } from '../../data/defaultHomepageBanners';
import {
  validateBannerImageFile,
} from '../../firebase';
import {
  filterActiveScheduledBanners,
  validateHomepageBannerDraft,
} from '../../utils/homepageCatalog';
import { PromoBannerCarousel } from '../homepage/PromoBannerCarousel';
import { ADMIN_INPUT_CLASS } from './AdminSharedUi';

interface AdminBannerManagerSectionProps {
  banners: HomepageBannerRecord[];
  rulesPending?: boolean;
  onSaveBanner: (banner: HomepageBannerRecord, isEdit: boolean) => Promise<void>;
  onDeleteBanner: (bannerId: string) => Promise<void>;
  onReorderBanners: (orderedIds: string[]) => Promise<void>;
  onNotify: (msg: string) => void;
}

const CTA_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'All Books Catalogue', value: '#catalogSection' },
  { label: 'Price Tiers Overview', value: '#priceTiersSection' },
  { label: 'Books Under ₹9', value: 'tier:9' },
  { label: 'Books Under ₹29', value: 'tier:29' },
  { label: 'Books Under ₹49', value: 'tier:49' },
  { label: 'Competitive Exams', value: 'nav:competitive-exams' },
  { label: 'SSC Collection', value: 'nav:ssc' },
  { label: 'Mathematics', value: 'nav:mathematics' },
  { label: 'Computer & Tech', value: 'category:Computer & Tech' },
  { label: 'Banking & CSP', value: 'category:Banking & CSP' },
  { label: 'Online Services', value: 'category:Online Services' },
  { label: 'CSP & Printing Services', value: '#servicesSection' },
];

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(
    dt.getHours()
  )}:${pad(dt.getMinutes())}`;
}

function fromDatetimeLocalValue(val: string): string | null {
  const clean = val.trim();
  if (!clean) return null;
  const dt = new Date(clean);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toISOString();
}

export const AdminBannerManagerSection: React.FC<AdminBannerManagerSectionProps> = ({
  banners,
  rulesPending = false,
  onSaveBanner,
  onDeleteBanner,
  onReorderBanners,
  onNotify,
}) => {
  const imageJob = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerId, setBannerId] = useState<string>(() => `banner-${Date.now()}`);
  const offer = isReferral({bannerId});
  const [title, setTitle] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('');
  const [details,setDetails] = useState(emptyDetails);
  const [description, setDescription] = useState<string>('');
  const [imagePath, setImagePath] = useState<string>('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [ctaLabel, setCtaLabel] = useState<string>('Explore Books');
  const [ctaDestination, setCtaDestination] = useState<string>('#catalogSection');
  const [isActive, setIsActive] = useState<boolean>(true);
  const [sortOrder, setSortOrder] = useState<string>(() => String(banners.length + 1));
  const [desktopPosition, setDesktopPosition] = useState<BannerDesktopPosition>('auto');
  const [startAtLocal, setStartAtLocal] = useState<string>('');
  const [endAtLocal, setEndAtLocal] = useState<string>('');

  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [busyBannerId, setBusyBannerId] = useState<string | null>(null);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [formErrors, setFormErrors] = useState<string[]>([]);

  const sortedBanners = useMemo(
    () => [...banners].sort((a, b) => a.sortOrder - b.sortOrder || a.bannerId.localeCompare(b.bannerId)),
    [banners]
  );

  const missing = missingTemplates(banners);
  const [importStatus,setImportStatus] = useState('');
  async function publishTemplates() {
    if (isSaving || !missing.length) return;
    setIsSaving(true);
    let done = 0;
    try {
      for (const item of missing) {
        setImportStatus('Publishing ' + item.title + '…');
        await onSaveBanner(item,false);
        done++;
      }
      setImportStatus(done + ' offers published.');
    } catch (error) {
      setImportStatus(done + ' saved. ' + (error instanceof Error ? error.message : 'Check permissions before retrying.'));
    } finally { setIsSaving(false); }
  }

  const resetForm = () => {
    imageJob.current++;
    setIsUploading(false);
    setEditingBannerId(null);
    setBannerId(`banner-${Date.now()}`);
    setTitle('');
    setSubtitle('');
    setDescription('');
    setDetails(emptyDetails);
    setImagePath('');
    setImageUrl('');
    setCtaLabel('Explore Books');
    setCtaDestination('#catalogSection');
    setIsActive(true);
    setSortOrder(String(banners.length + 1));
    setDesktopPosition('auto');
    setStartAtLocal('');
    setEndAtLocal('');
    setFormErrors([]);
  };

  const loadBannerIntoForm = (item: HomepageBannerRecord, asEdit: boolean) => {
    imageJob.current++;
    setIsUploading(false);
    setEditingBannerId(asEdit ? item.bannerId : null);
    setBannerId(asEdit ? item.bannerId : `banner-${Date.now()}`);
    setTitle(item.title);
    setSubtitle(item.subtitle);
    setDescription(item.description);
    setDetails(item.offerDetails || emptyDetails);
    setImagePath(item.imagePath || '');
    setImageUrl(item.imageUrl || '');
    setCtaLabel(item.ctaLabel || 'Explore Books');
    setCtaDestination(item.ctaDestination || '#catalogSection');
    setIsActive(item.isActive);
    setSortOrder(String(item.sortOrder || 1));
    setDesktopPosition(item.desktopPosition || 'auto');
    setStartAtLocal(toDatetimeLocalValue(item.startAt));
    setEndAtLocal(toDatetimeLocalValue(item.endAt));
    setFormErrors([]);
  };

  const draftPreviewBanner: HomepageBannerRecord = useMemo(
    () => ({
      bannerId: bannerId.trim() || 'preview-banner',
      title: title.trim() || 'Headline Preview',
      subtitle: subtitle.trim() || 'Supporting subheading appears here',
      description: description.trim(),
      ...(offer ? {offerDetails:details} : {}),
      imagePath: imagePath.trim(),
      imageUrl: imageUrl.trim(),
      ctaLabel: ctaLabel.trim() || 'Explore Books',
      ctaDestination: ctaDestination.trim() || '#catalogSection',
      isActive,
      sortOrder: Math.max(0, Number(sortOrder) || 0),
      desktopPosition,
      startAt: fromDatetimeLocalValue(startAtLocal),
      endAt: fromDatetimeLocalValue(endAtLocal),
    }),
    [
      bannerId,
      title,
      subtitle,
      description,
      details,
      offer,
      imagePath,
      imageUrl,
      ctaLabel,
      ctaDestination,
      isActive,
      sortOrder,
      desktopPosition,
      startAtLocal,
      endAtLocal,
    ]
  );

  const livePreviewList = useMemo(() => {
    const active = filterActiveScheduledBanners(sortedBanners.filter(item => !isReferral(item)));
    const base = active.length ? active : DEFAULT_HOMEPAGE_BANNERS;
    if (!title.trim()) {
      return base;
    }
    const withoutCurrent = base.filter((b) => b.bannerId !== draftPreviewBanner.bannerId);
    return [draftPreviewBanner, ...withoutCurrent];
  }, [sortedBanners, title, draftPreviewBanner]);

  const prepareFile = async (file: File) => {
    if (isSaving || isUploading) return;
    const validation = validateBannerImageFile(file);
    if (!validation.valid) {
      onNotify(validation.error || 'Invalid banner image.');
      return;
    }

    const job = ++imageJob.current;
    setIsUploading(true);
    try {
      const artwork = await prepareArtwork(file);
      if (job !== imageJob.current) return;
      setImagePath('');
      setImageUrl(artwork);
      onNotify('Image ready. Save the post to keep it.');
    } catch (err) {
      if (job === imageJob.current) onNotify(err instanceof Error ? err.message : 'Could not prepare this image.');
    } finally {
      if (job === imageJob.current) setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isUploading) return;

    const candidate: HomepageBannerRecord = {
      bannerId: (editingBannerId || bannerId).trim(),
      title: title.trim(),
      subtitle: subtitle.trim(),
      description: description.trim(),
      ...(offer ? {offerDetails:details} : {}),
      imagePath: imagePath.trim(),
      imageUrl: imageUrl.trim(),
      ctaLabel: ctaLabel.trim(),
      ctaDestination: ctaDestination.trim(),
      isActive,
      sortOrder: Math.max(0, Math.round(Number(sortOrder) || 0)),
      desktopPosition,
      startAt: fromDatetimeLocalValue(startAtLocal),
      endAt: fromDatetimeLocalValue(endAtLocal),
    };

    if (offer && !offerUrl(candidate.ctaDestination)) {
      setFormErrors(['Enter an HTTPS link without embedded credentials.']);
      return;
    }
    const validation = validateHomepageBannerDraft(candidate);
    if (!validation.valid) {
      setFormErrors(validation.errors);
      onNotify(validation.errors[0] || 'Please fix banner validation errors.');
      return;
    }

    setFormErrors([]);
    setIsSaving(true);
    try {
      await onSaveBanner(candidate, Boolean(editingBannerId));
      onNotify(offer ? 'Referral offer saved.' : editingBannerId ? 'Homepage banner updated.' : 'Homepage banner published.');
      resetForm();
    } catch (err) {
      onNotify(
        err instanceof Error
          ? err.message
          : 'Could not save homepage banner. Ensure Firestore rules for /homepage_banners are deployed.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleMoveOrder = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedBanners.length) return;
    const nextOrder = [...sortedBanners];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);
    setBusyBannerId(moved.bannerId);
    try {
      await onReorderBanners(nextOrder.map((b) => b.bannerId));
      onNotify('Banner display order updated.');
    } catch {
      onNotify('Could not reorder banners.');
    } finally {
      setBusyBannerId(null);
    }
  };

  const handleQuickToggle = async (item: HomepageBannerRecord) => {
    setBusyBannerId(item.bannerId);
    try {
      await onSaveBanner({ ...item, isActive: !item.isActive }, true);
      onNotify(item.isActive ? 'Banner hidden from homepage.' : 'Banner activated on homepage.');
    } catch {
      onNotify('Could not toggle banner visibility.');
    } finally {
      setBusyBannerId(null);
    }
  };

  const handleDelete = async (item: HomepageBannerRecord) => {
    setBusyBannerId(item.bannerId);
    try {
      await onDeleteBanner(item.bannerId);
      if (editingBannerId === item.bannerId) {
        resetForm();
      }
      onNotify(`Deleted banner "${item.title}".`);
    } catch {
      onNotify('Could not delete banner.');
    } finally {
      setBusyBannerId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
            Banners &amp; Offers
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Offers appear in the Offers &amp; Referrals section. Banners appear in the homepage carousel.
          </p>
        </div>
        <button type="button" disabled={isSaving || isUploading} onClick={()=>{
          resetForm();
          setBannerId('referral-' + Date.now());
          setCtaLabel('View offer');
          setCtaDestination('');
        }} className="rounded-lg bg-amber-300 text-indigo-950 px-4 py-2 text-sm font-bold">+ New Offer</button>
        <button
          type="button"
          onClick={resetForm}
          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#1e1b4b] text-white hover:bg-[#312e81] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>New Banner</span>
        </button>
      </div>

      <div className="text-sm space-y-2">
        <p>Homepage offers show the first three by priority, then the two newest remaining offers.</p>
        {!rulesPending && <MunafaImport banners={banners} busy={isSaving || isUploading}
          setBusy={setIsSaving} save={onSaveBanner} />}
        {!rulesPending && missing.length > 0 && <details>
          <summary className="cursor-pointer font-semibold">Import Bitly offers ({missing.length})</summary>
          <p className="py-2">These links and codes will be public. Existing posts will be skipped.</p>
          <ul className="mb-3 grid sm:grid-cols-2 gap-1">
            {missing.map(item=><li key={item.bannerId}>{item.title} {item.subtitle}</li>)}
          </ul>
          <button type="button" disabled={isSaving || isUploading} onClick={publishTemplates}
            className="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">Publish {missing.length} Bitly offers</button>
        </details>}
        <p role="status">{importStatus}</p>
      </div>

      <AffiliateReport posts={banners}/>

      {rulesPending && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-1">
            <div className="font-semibold">
              Firestore rules for <code>/homepage_banners</code> are ready locally and awaiting deployment.
            </div>
            <p className="text-amber-900/90 leading-relaxed">
              The storefront is currently displaying the 4 built-in Bikram PDF default promotional banners. Check the Firestore rules before saving banners.
            </p>
          </div>
        </div>
      )}

      {offer ? <div className="max-w-md">
        <OfferCard preview post={{...draftPreviewBanner, subtitle:subtitle.trim(), ctaDestination:ctaDestination.trim()}}/>
      </div> : (
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-slate-50/70 dark:bg-slate-900/60">
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900">
          <div>
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              Live Storefront Carousel Preview
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {title.trim()
                ? 'Showing your active draft banner alongside scheduled storefront banners'
                : sortedBanners.length > 0
                ? 'Showing active scheduled banners from Firestore'
                : 'Showing default Bikram PDF starter banners'}
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setPreviewViewport('desktop')}
              className={`min-h-[32px] px-3 py-1 rounded-md font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                previewViewport === 'desktop'
                  ? 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Desktop (2-Up)</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewViewport('mobile')}
              className={`min-h-[32px] px-3 py-1 rounded-md font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                previewViewport === 'mobile'
                  ? 'bg-white dark:bg-slate-900 text-indigo-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mobile (1-Up)</span>
            </button>
          </div>
        </div>

        <div className="p-4">
          <PromoBannerCarousel
            banners={livePreviewList}
            previewMode={previewViewport}
            autoPlayMs={0}
            onActivateDestination={(dest) => onNotify(`Preview CTA routes to: ${dest}`)}
          />
        </div>
      </div>

      )}
      {/* Add / Edit Banner Form */}
      <form
        onSubmit={handleSubmit}
        className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 bg-white dark:bg-slate-900 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {offer ? (editingBannerId ? 'Edit referral offer' : 'Create referral offer') : editingBannerId ? `Editing Banner: ${editingBannerId}` : 'Create Promotional Banner'}
          </h4>
          {offer && !editingBannerId && <label className="text-sm">Start with an app from Bitly
            <select aria-label="App template" className={ADMIN_INPUT_CLASS} value="" onChange={e=>{
              const item = referralTemplates.find(t=>t.url === e.target.value);
              if (!item) return;
              setTitle(item.title);
              setCtaDestination(item.url);
              setSubtitle(item.code);
              setDescription('');
              setDetails(emptyDetails);
              setImageUrl('');
              setImagePath('');
            }}>
              <option value="">Choose a template or enter your own details</option>
              {referralTemplates.map(t=><option key={t.url} value={t.url}>{t.title}</option>)}
            </select>
            Check the link, referral code and current terms before publishing.
          </label>}
          {!offer && !editingBannerId && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500">Load template:</span>
              {DEFAULT_HOMEPAGE_BANNERS.map((tpl, idx) => (
                <button
                  key={tpl.bannerId}
                  type="button"
                  onClick={() =>
                    loadBannerIntoForm(
                      {
                        ...tpl,
                        bannerId: `promo-${idx + 1}-${Date.now().toString().slice(-4)}`,
                        imageUrl: '',
                      },
                      false
                    )
                  }
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 font-semibold cursor-pointer"
                >
                  Starter #{idx + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        {formErrors.length > 0 && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 space-y-1">
            {formErrors.map((err) => (
              <div key={err}>&bull; {err}</div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="bannerTitleInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Headline *
            </label>
            <input
              id="bannerTitleInput"
              type="text"
              required
              maxLength={90}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Study More. Spend Less."
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="bannerSubtitleInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {offer ? 'Referral code (optional)' : 'Subheading'}
            </label>
            <input
              id="bannerSubtitleInput"
              type="text"
              maxLength={140}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder={offer ? 'Only the code customers should copy' : 'e.g. Digital Books Starting at Just ₹9!'}
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="bannerDescInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {offer ? 'Offer summary' : 'Short Supporting Description (optional)'}
            </label>
            <input
              id="bannerDescInput"
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Concise line shown on wider screens beneath subheading"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          {offer && <fieldset className="md:col-span-2 grid gap-4 md:grid-cols-3 border border-indigo-200 rounded-xl p-4">
            <legend className="font-bold px-2">Reward &amp; claim details</legend>
            {(['reward','cost','payout'] as const).map((key,i)=><label key={key} className="grid gap-1 text-sm">
              {['Reward or earnings','Upfront cost','Payout timing'][i]}
              <input className={ADMIN_INPUT_CLASS} value={details[key]} maxLength={offerLimits[key]}
                placeholder={['Cashback, discount or referral bonus','Price or fee','When the reward arrives'][i]}
                onChange={e=>setDetails({...details,[key]:e.target.value})}/>
            </label>)}
            {(['steps','terms'] as const).map(key=><label key={key} className="md:col-span-3 grid gap-1 text-sm">
              {key==='steps'?'How to claim':'Important terms'} · one item per line
              <textarea className={ADMIN_INPUT_CLASS} rows={4} maxLength={offerLimits[key]} value={details[key]}
                onChange={e=>setDetails({...details,[key]:e.target.value})}/>
            </label>)}
            <p className="md:col-span-3 text-xs">Confirm the campaign link, reward, eligibility and renewal terms before publishing. Uncheck Active to save a private draft.</p>
          </fieldset>}

          <div>
            <label htmlFor="bannerCtaLabelInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              CTA Button Text *
            </label>
            <input
              id="bannerCtaLabelInput"
              type="text"
              required
              maxLength={40}
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              placeholder="Explore Books"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="bannerCtaDestInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {offer ? 'Referral or affiliate URL *' : 'CTA Destination *'}
            </label>
            <div className="flex gap-2">
              <input
                id="bannerCtaDestInput"
                type="text"
                required
                maxLength={300}
                value={ctaDestination}
                onChange={(e) => setCtaDestination(e.target.value)}
                placeholder={offer ? 'https://…' : '#catalogSection or tier:9 or nav:ssc'}
                className={ADMIN_INPUT_CLASS}
              />
              {!offer && <select
                aria-label="Choose destination preset"
                value=""
                onChange={(e) => {
                  if (e.target.value) setCtaDestination(e.target.value);
                }}
                className="min-h-[40px] px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 max-w-[140px]"
              >
                <option value="">Presets...</option>
                {CTA_PRESETS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>}
            </div>
          </div>

          <div className="md:col-span-2 space-y-2">
            <label htmlFor="bannerImageUrlInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Artwork · Choose or paste a PNG, JPEG or WebP up to 5 MB, or use an HTTPS link
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="bannerImageUrlInput"
                type="url"
                maxLength={600}
                disabled={isUploading || isSaving}
                value={isInlineArtwork(imageUrl) ? '' : imageUrl}
                onPaste={e=>{
                  const image = e.clipboardData.files[0];
                  if (image) { e.preventDefault(); void prepareFile(image); }
                }}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setImagePath('');
                }}
                placeholder={isInlineArtwork(imageUrl) ? 'Paste a link to replace this image' : 'https://…'}
                className={ADMIN_INPUT_CLASS}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={e=>{
                  const file=e.target.files?.[0];
                  e.target.value='';
                  if (file) void prepareFile(file);
                }}
                className="hidden"
              />
              <button
                type="button"
                disabled={isUploading || isSaving}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isUploading ? 'Preparing…' : 'Choose Image'}</span>
              </button>
            </div>
            {isInlineArtwork(imageUrl) && <div className="flex flex-wrap items-center gap-3 text-sm">
              <img src={imageUrl} alt="Artwork preview" className="max-h-28 max-w-full rounded-lg"/>
              <span>Compressed on this device · {Math.ceil(imageUrl.length * 0.75 / 1024)} KB</span>
              <button type="button" disabled={isSaving || isUploading} className="underline" onClick={()=>{setImagePath('');setImageUrl('');}}>Remove image</button>
            </div>}
            <p className="text-xs">Save the post to store the image with it. No separate upload is needed.</p>
            {imagePath && (
              <p className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                Storage path: {imagePath}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="bannerSortOrderInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Display Order (1 = First)
            </label>
            <input
              id="bannerSortOrderInput"
              type="number"
              min={0}
              max={999}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div hidden={offer}>
            <label htmlFor="bannerDesktopPosSelect" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Desktop Side-by-Side Slot
            </label>
            <select
              id="bannerDesktopPosSelect"
              value={desktopPosition}
              onChange={(e) => setDesktopPosition(e.target.value as BannerDesktopPosition)}
              className={ADMIN_INPUT_CLASS}
            >
              <option value="auto">Auto Pair (Balanced)</option>
              <option value="first">Left Panel (First Slot)</option>
              <option value="second">Right Panel (Second Slot)</option>
            </select>
          </div>

          <div>
            <label htmlFor="bannerStartAtInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Schedule Start (Optional)
            </label>
            <input
              id="bannerStartAtInput"
              type="datetime-local"
              value={startAtLocal}
              onChange={(e) => setStartAtLocal(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label htmlFor="bannerEndAtInput" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Schedule End (Optional)
            </label>
            <input
              id="bannerEndAtInput"
              type="datetime-local"
              value={endAtLocal}
              onChange={(e) => setEndAtLocal(e.target.value)}
              className={ADMIN_INPUT_CLASS}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-500"
            />
            <span>Active on storefront (visible when within schedule)</span>
          </label>

          <div className="flex items-center gap-2">
            {editingBannerId && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving || isUploading}
              className="min-h-[38px] px-5 py-1.5 rounded-lg text-xs font-semibold bg-[#1e1b4b] hover:bg-[#312e81] dark:bg-indigo-600 dark:hover:bg-indigo-500 text-white disabled:opacity-60 cursor-pointer"
            >
              {isSaving
                ? 'Saving...'
                : offer ? 'Save Offer' : editingBannerId
                ? 'Update Banner'
                : 'Save Promotional Banner'}
            </button>
          </div>
        </div>
      </form>

      {/* Managed Firestore Banners List */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Saved Banners &amp; Offers ({sortedBanners.length})
          </h4>
          <span className="text-[11px] text-slate-500">
            Ordered by display priority (top to bottom)
          </span>
        </div>

        {sortedBanners.length === 0 ? (
          <div className="p-6 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <ImageIcon className="w-7 h-7 mx-auto text-slate-400" aria-hidden="true" />
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              No custom banners saved in Firestore yet
            </p>
            <p>
              The homepage is currently using the 4 built-in Bikram PDF promotional banners. Use the form above to add custom offers or scheduled campaigns.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedBanners.map((item, idx) => {
              const isBusy = busyBannerId === item.bannerId;
              return (
                <div
                  key={item.bannerId}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-24 aspect-[16/9] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 shrink-0 flex items-center justify-center">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-slate-500">
                          {isReferral(item) ? 'Offer · ' : ''}#{item.sortOrder}
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {item.title}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                            item.isActive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {item.isActive ? 'Active' : 'Hidden'}
                        </span>
                        <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-800">
                          Slot: {item.desktopPosition}
                        </span>
                      </div>

                      {item.subtitle && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {item.subtitle}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                        <span>
                          CTA: <strong className="text-slate-700 dark:text-slate-200">{item.ctaLabel}</strong> →{' '}
                          <code className="text-indigo-700 dark:text-indigo-300">{item.ctaDestination}</code>
                        </span>
                        {(item.startAt || item.endAt) && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {item.startAt ? new Date(item.startAt).toLocaleDateString('en-IN') : 'Now'} –{' '}
                              {item.endAt ? new Date(item.endAt).toLocaleDateString('en-IN') : 'No expiry'}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || idx === 0}
                      onClick={() => handleMoveOrder(idx, -1)}
                      aria-label={`Move ${item.title} up`}
                      className="min-h-[32px] w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || idx === sortedBanners.length - 1}
                      onClick={() => handleMoveOrder(idx, 1)}
                      aria-label={`Move ${item.title} down`}
                      className="min-h-[32px] w-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 flex items-center justify-center disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleQuickToggle(item)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {item.isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span>Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span>Activate</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => loadBannerIntoForm(item, true)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      className="min-h-[32px] px-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

function parseMunafa(raw: string, banners: HomepageBannerRecord[]) {
  const seen = new Set(banners.map(b => offerUrl(b.ctaDestination)));
  return raw.split(/\r?\n/).flatMap((line, index) => {
    if (!line.trim()) return [];
    const match = line.trim().match(/^(.*?)\s*(https:\/\/[^\s]+)$/);
    const title = match?.[1].replace(/\s*\|\s*$/, '').trim() || '';
    const link = match?.[2] || '';
    const url = offerUrl(link);
    let error = '';
    if (!url || /https?:\/\//i.test(title) || /[\\<>"\u0000-\u001f]/.test(link))
      error = 'Use one HTTPS link at the end of this line.';
    else if (title.length < 2 || title.length > 90)
      error = 'Add a title of 2–90 characters before the link.';
    else if (link.length > 300) error = 'Link exceeds 300 characters.';
    else if (seen.has(url)) error = 'Duplicate link · skipped';
    else seen.add(url);
    return [{ index, title, link, error }];
  });
}

function MunafaImport({ banners, busy, setBusy, save }: {
  banners: HomepageBannerRecord[];
  busy: boolean;
  setBusy: (saving: boolean) => void;
  save: AdminBannerManagerSectionProps['onSaveBanner'];
}) {
  const [raw, setRaw] = useState('');
  const [status, setStatus] = useState('');
  const rows = useMemo(() => parseMunafa(raw, banners), [raw, banners]);
  const ready = rows.filter(row => !row.error);
  const overLimit = rows.length > 50;
  async function importDrafts() {
    if (busy || overLimit || !ready.length) return;
    setBusy(true);
    const saved = new Set<number>();
    try {
      for (const row of ready) {
        const draft: HomepageBannerRecord = {
          bannerId: 'referral-sankmo-' + crypto.randomUUID(),
          title: row.title, subtitle: '', description: '', imagePath: '', imageUrl: '',
          ctaDestination: row.link, ctaLabel: 'View offer', isActive: false,
          desktopPosition: 'auto', sortOrder: Math.min(999, banners.length + saved.size + 1),
        };
        const validation = validateHomepageBannerDraft(draft);
        if (!validation.valid) throw new Error(validation.errors[0]);
        setStatus('Saving ' + (saved.size + 1) + ' of ' + ready.length + '…');
        await save(draft, false);
        saved.add(row.index);
      }
      setStatus(saved.size + ' inactive offers saved. Edit each offer below before activating it.');
    } catch (error) {
      setStatus(saved.size + ' saved. Remaining lines kept for retry. ' +
        (error instanceof Error ? error.message : 'Check your connection and permissions.'));
    } finally {
      setRaw(raw.split(/\r?\n/).filter((_, i) => !saved.has(i)).join('\n'));
      setBusy(false);
    }
  }
  return <details className="rounded-xl border border-indigo-300 p-3">
    <summary className="cursor-pointer font-semibold">Sankmo · Smart Bulk Import</summary>
    <p className="my-2">Convert retailer links in{' '}
      <a className="underline" href="https://sankmo.in/influencers/munafaLinks" target="_blank" rel="noopener noreferrer">Sankmo Munafa Links</a>.
      {' '}Paste up to 50 converted links, one per line. Check tracking in Sankmo. Never paste a password or API token.</p>
    <label className="block font-medium">Offer title | Munafa link
      <textarea rows={4} className={ADMIN_INPUT_CLASS + ' block w-full mt-1'} disabled={busy}
        placeholder="Summer sale | https://example.com/deal" maxLength={25000} value={raw}
        onChange={e => { setRaw(e.target.value); setStatus(''); }} />
    </label>
    {overLimit ? <p role="alert">Split this into batches of 50 or fewer.</p> :
      rows.length > 0 && <div className="my-2 max-h-60 overflow-auto divide-y">
        {rows.map(row => <div key={row.index} className="py-2 break-all">
          <strong>Line {row.index + 1} · </strong>
          {row.error ? <span className="text-amber-700 dark:text-amber-300">{row.error}</span> :
            <>{row.title}<span className="block text-xs">{row.link}</span></>}
        </div>)}
      </div>}
    <p className="my-2">Only valid, new links will be saved. Offers stay hidden until activated.</p>
    <button type="button" disabled={busy || overLimit || !ready.length} onClick={importDrafts}
      className="rounded-lg bg-indigo-700 px-3 py-2 text-white disabled:opacity-50">
      Save {ready.length} inactive offers
    </button>
    <p role="status" className="mt-2">{status}</p>
  </details>;
}
