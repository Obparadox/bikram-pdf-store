import React, { useMemo, useState } from 'react';
import {
  BellOff,
  Check,
  Download,
  Eye,
  EyeOff,
  MessageSquare,
  Phone,
  Shield,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  BookItem,
  CspEnquiryRecord,
  CspEnquiryStatus,
  OrderRecord,
  PriceAlertRecord,
  PromoCodeRecord,
  ReviewRecord,
  STORE_INFO,
  SubscriberRecord,
  UserProfile,
  formatWhatsappNumber,
  isOrderPaymentVerified,
} from '../../data/storeData';
import {
  DateRangeFilter,
  buildSafeCsv,
  paginateItems,
  withinDateRange,
} from '../../utils/adminAnalytics';
import { downloadTextFile } from '../../utils/exportFixedEmbedHtml';
import {
  ADMIN_INPUT_CLASS,
  AdminDateRangeToolbar,
  AdminEmptyState,
  AdminPaginationBar,
  AdminSearchInput,
  formatInr,
  formatShortDate,
  formatShortDateTime,
} from './AdminSharedUi';

/* -------------------------------------------------------------------------- */
/* 7. Customers Directory                                                     */
/* -------------------------------------------------------------------------- */

interface AdminCustomersProps {
  customers: UserProfile[];
  orders: OrderRecord[];
  isBootstrappedAdmin: boolean;
  onGrantAdminAccess?: (uid: string, email: string) => Promise<void>;
  onRevokeAdminAccess?: (uid: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminCustomersSection: React.FC<AdminCustomersProps> = ({
  customers,
  orders,
  isBootstrappedAdmin,
  onGrantAdminAccess,
  onRevokeAdminAccess,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'customer' | 'admin'>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: 'all' });
  const [page, setPage] = useState(1);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const statsByUid = useMemo(() => {
    const map = new Map<
      string,
      { totalOrders: number; verifiedOrders: number; verifiedSpend: number }
    >();
    for (const o of orders) {
      if (!o.userId) continue;
      const cur = map.get(o.userId) || {
        totalOrders: 0,
        verifiedOrders: 0,
        verifiedSpend: 0,
      };
      cur.totalOrders += 1;
      if (isOrderPaymentVerified(o)) {
        cur.verifiedOrders += 1;
        cur.verifiedSpend += Number(o.totalAmount) || 0;
      }
      map.set(o.userId, cur);
    }
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((c) => {
      if (roleFilter !== 'all' && c.role !== roleFilter) return false;
      if (!withinDateRange(c.lastLoginAt || c.createdAt, dateFilter)) return false;
      if (!q) return true;
      return (
        c.displayName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        c.uid.toLowerCase().includes(q)
      );
    });
  }, [customers, roleFilter, dateFilter, search]);

  const paginated = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      [
        'UID',
        'Name',
        'Email',
        'Phone',
        'City',
        'Role',
        'TotalOrders',
        'VerifiedOrders',
        'VerifiedSpendINR',
        'WishlistCount',
        'LastLoginAt',
      ],
      filtered.map((c) => {
        const s = statsByUid.get(c.uid);
        return [
          c.uid,
          c.displayName,
          c.email,
          c.phone || '',
          c.city || '',
          c.role,
          s?.totalOrders ?? 0,
          s?.verifiedOrders ?? 0,
          s?.verifiedSpend ?? 0,
          c.wishlistIds?.length ?? 0,
          c.lastLoginAt || c.updatedAt,
        ];
      })
    );
    downloadTextFile('bikram-pdf-customers.csv', csv, 'text/csv');
    onNotify(`Exported ${filtered.length} customer record(s) to CSV.`);
  };

  return (
    <div className="space-y-4">
      <AdminDateRangeToolbar
        value={dateFilter}
        onChange={(next) => {
          setDateFilter(next);
          setPage(1);
        }}
        onExportCsv={handleExportCsv}
        exportLabel="Export Customers CSV"
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search customer by name, email, phone, city, or UID..."
        />
        <select
          aria-label="Filter by customer role"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as 'all' | 'customer' | 'admin');
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="all">All Roles ({customers.length})</option>
          <option value="customer">Customers Only</option>
          <option value="admin">Admins Only</option>
        </select>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No customer accounts matched"
          description="Signed-in verified users from the Firestore users collection appear here with real verified order spend."
        />
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Customer</th>
                <th className="py-2.5 px-3 font-semibold">Contact &amp; City</th>
                <th className="py-2.5 px-3 font-semibold text-right">Orders</th>
                <th className="py-2.5 px-3 font-semibold text-right">Verified Spend</th>
                <th className="py-2.5 px-3 font-semibold">Last Active</th>
                <th className="py-2.5 px-4 font-semibold text-right">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.items.map((c) => {
                const stats = statsByUid.get(c.uid) || {
                  totalOrders: 0,
                  verifiedOrders: 0,
                  verifiedSpend: 0,
                };
                const isOwnerEmail = c.email === 'adssub00@gmail.com';
                const isBusy = busyUid === c.uid;
                return (
                  <tr key={c.uid} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{c.displayName}</div>
                      <div className="text-[11px] text-slate-500">{c.email}</div>
                      <div className="font-mono text-[10px] text-slate-400">{c.uid}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      <div className="tabular-nums">{c.phone || '—'}</div>
                      <div className="text-[11px] text-slate-500">{c.city || 'No city saved'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {stats.verifiedOrders} paid / {stats.totalOrders}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-emerald-700">
                      {formatInr(stats.verifiedSpend)}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-500">
                      {formatShortDate(c.lastLoginAt || c.updatedAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      {isOwnerEmail ? (
                        <span className="font-semibold text-indigo-800 inline-flex items-center gap-1">
                          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Owner</span>
                        </span>
                      ) : isBootstrappedAdmin && onGrantAdminAccess && onRevokeAdminAccess ? (
                        <button
                          type="button"
                          disabled={isBusy || !c.email}
                          onClick={async () => {
                            setBusyUid(c.uid);
                            try {
                              if (c.role === 'admin') {
                                await onRevokeAdminAccess(c.uid);
                                onNotify(`Revoked admin role for ${c.email}.`);
                              } else {
                                await onGrantAdminAccess(c.uid, c.email);
                                onNotify(`Promoted ${c.email} to delegated admin.`);
                              }
                            } catch (err) {
                              onNotify(
                                err instanceof Error ? err.message : 'Role update failed.'
                              );
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          className={`min-h-[30px] px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                            c.role === 'admin'
                              ? 'border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isBusy
                            ? '...'
                            : c.role === 'admin'
                            ? 'Admin (Revoke)'
                            : 'Customer (Promote)'}
                        </button>
                      ) : (
                        <span
                          className={`font-semibold ${
                            c.role === 'admin' ? 'text-indigo-700' : 'text-slate-600'
                          }`}
                        >
                          {c.role}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Promo Codes Manager                                                     */
/* -------------------------------------------------------------------------- */

interface AdminPromoProps {
  promoCodes: PromoCodeRecord[];
  orders: OrderRecord[];
  onSavePromoCode: (promo: PromoCodeRecord, isEdit: boolean) => Promise<void>;
  onDeletePromoCode: (code: string) => Promise<void>;
  onSeedPromoCodes: () => Promise<number>;
  onNotify: (msg: string) => void;
}

export const AdminPromoSection: React.FC<AdminPromoProps> = ({
  promoCodes,
  orders,
  onSavePromoCode,
  onDeletePromoCode,
  onSeedPromoCodes,
  onNotify,
}) => {
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'flat'>('percent');
  const [discountValue, setDiscountValue] = useState('10');
  const [minOrderAmount, setMinOrderAmount] = useState('49');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('50');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [page, setPage] = useState(1);

  const redemptionsByCode = useMemo(() => {
    const map = new Map<string, { count: number; totalDiscount: number }>();
    for (const o of orders) {
      if (!isOrderPaymentVerified(o)) continue;
      const code = (o.discountCode || '').trim().toUpperCase();
      if (!code) continue;
      const prev = map.get(code) || { count: 0, totalDiscount: 0 };
      prev.count += 1;
      prev.totalDiscount += Number(o.discountAmount) || 0;
      map.set(code, prev);
    }
    return map;
  }, [orders]);

  const resetForm = () => {
    setEditingCode(null);
    setCodeInput('');
    setDiscountType('percent');
    setDiscountValue('10');
    setMinOrderAmount('49');
    setMaxDiscountAmount('50');
    setDescription('');
    setIsActive(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = codeInput.trim().toUpperCase();
    if (
      cleanCode.length < BLUEPRINT_LIMITS.promo.codeMin ||
      cleanCode.length > BLUEPRINT_LIMITS.promo.codeMax ||
      !BLUEPRINT_LIMITS.promo.codePattern.test(cleanCode)
    ) {
      onNotify('Promo code must be 2–32 uppercase letters, numbers, - or _.');
      return;
    }

    setIsSaving(true);
    try {
      await onSavePromoCode(
        {
          code: cleanCode,
          discountType,
          discountValue: Number(discountValue) || 1,
          minOrderAmount: Number(minOrderAmount) || 0,
          maxDiscountAmount: discountType === 'percent' ? Number(maxDiscountAmount) || 0 : 0,
          description: description.trim().slice(0, BLUEPRINT_LIMITS.promo.descriptionMax),
          isActive,
        },
        Boolean(editingCode)
      );
      onNotify(editingCode ? `Promo ${cleanCode} updated.` : `Promo ${cleanCode} created.`);
      resetForm();
    } catch {
      onNotify('Could not save promo code. Verify admin permissions.');
    } finally {
      setIsSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promoCodes.filter((p) => {
      if (statusFilter === 'active' && !p.isActive) return false;
      if (statusFilter === 'paused' && p.isActive) return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [promoCodes, statusFilter, search]);

  const paginated = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Create or Edit Promo Code</h3>
          <p className="text-xs text-slate-500">
            Discounts are validated server-side against subtotal rules in <code className="font-mono">promo_codes</code>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {promoCodes.length === 0 && (
            <button
              type="button"
              disabled={isSaving}
              onClick={async () => {
                setIsSaving(true);
                try {
                  const added = await onSeedPromoCodes();
                  onNotify(added > 0 ? `Published ${added} starter promo codes.` : 'Already seeded.');
                } catch {
                  onNotify('Could not seed starter promo codes.');
                } finally {
                  setIsSaving(false);
                }
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-400 text-slate-950 hover:bg-amber-300 inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Seed Starter Promos</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const csv = buildSafeCsv(
                [
                  'Code',
                  'Type',
                  'Value',
                  'MinOrderINR',
                  'MaxCapINR',
                  'Active',
                  'VerifiedRedemptions',
                  'TotalDiscountGivenINR',
                  'Description',
                ],
                filtered.map((p) => {
                  const stats = redemptionsByCode.get(p.code);
                  return [
                    p.code,
                    p.discountType,
                    p.discountValue,
                    p.minOrderAmount,
                    p.maxDiscountAmount,
                    p.isActive ? 'Yes' : 'No',
                    stats?.count ?? 0,
                    stats?.totalDiscount ?? 0,
                    p.description,
                  ];
                })
              );
              downloadTextFile('bikram-pdf-promo-codes.csv', csv, 'text/csv');
              onNotify('Promo codes CSV exported.');
            }}
            className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export Promo CSV</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 bg-slate-50/80 border border-slate-200 rounded-xl p-4"
      >
        <div>
          <label htmlFor="promoCodeField" className="block text-xs font-semibold text-slate-700 mb-1">
            Promo Code *
          </label>
          <input
            id="promoCodeField"
            type="text"
            required
            disabled={Boolean(editingCode)}
            maxLength={BLUEPRINT_LIMITS.promo.codeMax}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            placeholder="WELCOME10"
            className={`${ADMIN_INPUT_CLASS} font-mono uppercase disabled:bg-slate-100`}
          />
        </div>
        <div>
          <label htmlFor="promoTypeField" className="block text-xs font-semibold text-slate-700 mb-1">
            Discount Type *
          </label>
          <select
            id="promoTypeField"
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value === 'flat' ? 'flat' : 'percent')}
            className={ADMIN_INPUT_CLASS}
          >
            <option value="percent">Percentage (% off)</option>
            <option value="flat">Flat Amount (₹ off)</option>
          </select>
        </div>
        <div>
          <label htmlFor="promoValField" className="block text-xs font-semibold text-slate-700 mb-1">
            {discountType === 'percent' ? 'Discount % (1–90) *' : 'Flat Discount (₹) *'}
          </label>
          <input
            id="promoValField"
            type="number"
            required
            min="1"
            max={discountType === 'percent' ? 90 : 100000}
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className={`${ADMIN_INPUT_CLASS} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor="promoMinField" className="block text-xs font-semibold text-slate-700 mb-1">
            Min Order (₹)
          </label>
          <input
            id="promoMinField"
            type="number"
            min="0"
            max="100000"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            className={`${ADMIN_INPUT_CLASS} tabular-nums`}
          />
        </div>
        {discountType === 'percent' && (
          <div>
            <label htmlFor="promoCapField" className="block text-xs font-semibold text-slate-700 mb-1">
              Max Discount Cap (₹, 0 = none)
            </label>
            <input
              id="promoCapField"
              type="number"
              min="0"
              max="100000"
              value={maxDiscountAmount}
              onChange={(e) => setMaxDiscountAmount(e.target.value)}
              className={`${ADMIN_INPUT_CLASS} tabular-nums`}
            />
          </div>
        )}
        <div className={discountType === 'percent' ? '' : 'sm:col-span-2'}>
          <label htmlFor="promoDescField" className="block text-xs font-semibold text-slate-700 mb-1">
            Offer Description
          </label>
          <input
            id="promoDescField"
            type="text"
            maxLength={BLUEPRINT_LIMITS.promo.descriptionMax}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="10% off orders ₹49+"
            className={ADMIN_INPUT_CLASS}
          />
        </div>

        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-4 h-4 accent-indigo-700 rounded"
            />
            <span>Active for checkout</span>
          </label>
          <div className="flex items-center gap-2">
            {editingCode && (
              <button
                type="button"
                onClick={resetForm}
                className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              >
                Cancel Edit
              </button>
            )}
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : editingCode ? 'Update Promo Code' : 'Save Promo Code'}
            </button>
          </div>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search promo code or description..."
        />
        <select
          aria-label="Filter promo status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | 'active' | 'paused');
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="all">All Codes ({promoCodes.length})</option>
          <option value="active">Active Only</option>
          <option value="paused">Paused Only</option>
        </select>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No promo codes found"
          description="Create a promo code above or publish the starter promo codes to start offering discounts."
        />
      ) : (
        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
          {paginated.items.map((promo) => {
            const usage = redemptionsByCode.get(promo.code);
            return (
              <div
                key={promo.code}
                className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 text-sm tracking-wide">
                      {promo.code}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">&middot;</span>
                    <span className="font-semibold text-indigo-700 tabular-nums">
                      {promo.discountType === 'percent'
                        ? `${promo.discountValue}% off${promo.maxDiscountAmount > 0 ? ` (max ₹${promo.maxDiscountAmount})` : ''}`
                        : `Flat ₹${promo.discountValue} off`}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">&middot;</span>
                    <span className={`font-semibold ${promo.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                      {promo.isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <div className="text-slate-500 tabular-nums">
                    Min order: {formatInr(promo.minOrderAmount)} &middot; Verified uses:{' '}
                    <strong className="text-slate-800">{usage?.count ?? 0}</strong> (Saved:{' '}
                    {formatInr(usage?.totalDiscount ?? 0)})
                    {promo.description ? ` · ${promo.description}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await onSavePromoCode({ ...promo, isActive: !promo.isActive }, true);
                        onNotify(`Promo ${promo.code} ${promo.isActive ? 'paused' : 'activated'}.`);
                      } catch {
                        onNotify(`Could not update ${promo.code}.`);
                      }
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold"
                  >
                    {promo.isActive ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCode(promo.code);
                      setCodeInput(promo.code);
                      setDiscountType(promo.discountType);
                      setDiscountValue(String(promo.discountValue));
                      setMinOrderAmount(String(promo.minOrderAmount));
                      setMaxDiscountAmount(String(promo.maxDiscountAmount));
                      setDescription(promo.description);
                      setIsActive(promo.isActive);
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 font-semibold"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete promo ${promo.code}`}
                    onClick={async () => {
                      try {
                        await onDeletePromoCode(promo.code);
                        if (editingCode === promo.code) resetForm();
                        onNotify(`Promo ${promo.code} deleted.`);
                      } catch {
                        onNotify(`Could not delete ${promo.code}.`);
                      }
                    }}
                    className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. Reviews Moderation                                                      */
/* -------------------------------------------------------------------------- */

interface AdminReviewsProps {
  reviews: ReviewRecord[];
  books: BookItem[];
  onModerateReview?: (reviewId: string, isVisible: boolean) => Promise<void>;
  onDeleteReview?: (reviewId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminReviewsSection: React.FC<AdminReviewsProps> = ({
  reviews,
  books,
  onModerateReview,
  onDeleteReview,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [ratingFilter, setRatingFilter] = useState<'all' | '5' | '4' | '3' | '2' | '1'>('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const bookMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const b of books) m.set(b.id, b.title);
    return m;
  }, [books]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (visibilityFilter === 'visible' && !r.isVisible) return false;
      if (visibilityFilter === 'hidden' && r.isVisible) return false;
      if (ratingFilter !== 'all' && r.rating !== Number(ratingFilter)) return false;
      if (!q) return true;
      const bTitle = (bookMap.get(r.bookId) || '').toLowerCase();
      return (
        r.userName.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q) ||
        r.bookId.toLowerCase().includes(q) ||
        bTitle.includes(q)
      );
    });
  }, [reviews, visibilityFilter, ratingFilter, search, bookMap]);

  const paginated = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <AdminSearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search reviewer name, comment, or book title..."
          />
          <select
            aria-label="Filter review visibility"
            value={visibilityFilter}
            onChange={(e) => {
              setVisibilityFilter(e.target.value as 'all' | 'visible' | 'hidden');
              setPage(1);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="all">All Visibility ({reviews.length})</option>
            <option value="visible">Publicly Visible</option>
            <option value="hidden">Hidden by Moderation</option>
          </select>
          <select
            aria-label="Filter star rating"
            value={ratingFilter}
            onChange={(e) => {
              setRatingFilter(e.target.value as 'all' | '5' | '4' | '3' | '2' | '1');
              setPage(1);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            const csv = buildSafeCsv(
              ['ReviewID', 'BookID', 'BookTitle', 'Reviewer', 'Rating', 'Visible', 'Comment', 'UpdatedAt'],
              filtered.map((r) => [
                r.reviewId,
                r.bookId,
                bookMap.get(r.bookId) || r.bookId,
                r.userName,
                r.rating,
                r.isVisible ? 'Visible' : 'Hidden',
                r.comment,
                r.updatedAt,
              ])
            );
            downloadTextFile('bikram-pdf-reviews.csv', csv, 'text/csv');
            onNotify(`Exported ${filtered.length} review(s) to CSV.`);
          }}
          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Reviews CSV</span>
        </button>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No reader reviews match"
          description="Verified user reviews submitted inside BookModal appear here for visibility moderation or cleanup."
        />
      ) : (
        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
          {paginated.items.map((rev) => {
            const isBusy = busyId === rev.reviewId;
            return (
              <div
                key={rev.reviewId}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-900">{rev.userName}</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>{rev.rating}/5</span>
                    </span>
                    <span className="text-slate-300" aria-hidden="true">&middot;</span>
                    <span className="font-medium text-indigo-700">
                      {bookMap.get(rev.bookId) || rev.bookId}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">&middot;</span>
                    <span className={rev.isVisible ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                      {rev.isVisible ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                  <p className="text-slate-700 leading-relaxed">{rev.comment}</p>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    Updated {formatShortDateTime(rev.updatedAt || rev.createdAt)}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {onModerateReview && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(rev.reviewId);
                        try {
                          await onModerateReview(rev.reviewId, !rev.isVisible);
                          onNotify(
                            rev.isVisible ? 'Review hidden from public view.' : 'Review restored to public.'
                          );
                        } catch {
                          onNotify('Could not update review visibility.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold inline-flex items-center gap-1.5"
                    >
                      {rev.isVisible ? (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{rev.isVisible ? 'Hide' : 'Show'}</span>
                    </button>
                  )}
                  {onDeleteReview && (
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label="Delete review"
                      onClick={async () => {
                        setBusyId(rev.reviewId);
                        try {
                          await onDeleteReview(rev.reviewId);
                          onNotify('Review deleted permanently.');
                        } catch {
                          onNotify('Could not delete review.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 10. Price Drop Alerts                                                      */
/* -------------------------------------------------------------------------- */

interface AdminPriceAlertsProps {
  priceAlerts: PriceAlertRecord[];
  books: BookItem[];
  onTogglePriceAlertStatus?: (alertId: string, isActive: boolean) => Promise<void>;
  onDeletePriceAlert?: (alertId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminPriceAlertsSection: React.FC<AdminPriceAlertsProps> = ({
  priceAlerts,
  books,
  onTogglePriceAlertStatus,
  onDeletePriceAlert,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'active' | 'paused' | 'dropped'>('all');
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);

  const bookById = useMemo(() => {
    const map = new Map<string, BookItem>();
    for (const b of books) map.set(b.id, b);
    return map;
  }, [books]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return priceAlerts.filter((a) => {
      const currentPrice = bookById.get(a.bookId)?.price ?? a.priceAtAlert;
      const isDropped = currentPrice < a.priceAtAlert;
      if (filterMode === 'active' && !a.isActive) return false;
      if (filterMode === 'paused' && a.isActive) return false;
      if (filterMode === 'dropped' && !isDropped) return false;
      if (!q) return true;
      return (
        a.userEmail.toLowerCase().includes(q) ||
        a.bookTitle.toLowerCase().includes(q) ||
        a.bookId.toLowerCase().includes(q)
      );
    });
  }, [priceAlerts, filterMode, search, bookById]);

  const paginated = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <AdminSearchInput
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search customer email or book title..."
          />
          <select
            aria-label="Filter price alerts"
            value={filterMode}
            onChange={(e) => {
              setFilterMode(e.target.value as 'all' | 'active' | 'paused' | 'dropped');
              setPage(1);
            }}
            className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
          >
            <option value="all">All Alerts ({priceAlerts.length})</option>
            <option value="dropped">Price Dropped Now</option>
            <option value="active">Active Watchers</option>
            <option value="paused">Paused</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            const csv = buildSafeCsv(
              ['AlertID', 'Email', 'BookTitle', 'PriceAtAlertINR', 'CurrentPriceINR', 'Status', 'CreatedAt'],
              filtered.map((a) => [
                a.alertId,
                a.userEmail,
                a.bookTitle,
                a.priceAtAlert,
                bookById.get(a.bookId)?.price ?? '',
                a.isActive ? 'Active' : 'Paused',
                a.createdAt,
              ])
            );
            downloadTextFile('bikram-pdf-price-alerts.csv', csv, 'text/csv');
            onNotify(`Exported ${filtered.length} price alert(s) to CSV.`);
          }}
          className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Export Alerts CSV</span>
        </button>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No price alerts found"
          description="Customers who click 'Notify Price Drop' inside BookModal appear here with price comparison tracking."
        />
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Subscriber Email</th>
                <th className="py-2.5 px-3 font-semibold">Book Title</th>
                <th className="py-2.5 px-3 font-semibold text-right">Saved At</th>
                <th className="py-2.5 px-3 font-semibold text-right">Live Price</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.items.map((alert) => {
                const livePrice = bookById.get(alert.bookId)?.price;
                const priceDropped = typeof livePrice === 'number' && livePrice < alert.priceAtAlert;
                const isBusy = busyId === alert.alertId;
                return (
                  <tr key={alert.alertId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-medium text-slate-900">{alert.userEmail || '—'}</td>
                    <td className="py-2.5 px-3 text-slate-800">{alert.bookTitle}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatInr(alert.priceAtAlert)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {typeof livePrice === 'number' ? (
                        <span className={priceDropped ? 'text-emerald-700 font-bold' : 'text-slate-800'}>
                          {formatInr(livePrice)}
                          {priceDropped ? ' (Dropped!)' : ''}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`font-semibold ${alert.isActive ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {alert.isActive ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {onTogglePriceAlertStatus && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyId(alert.alertId);
                              try {
                                await onTogglePriceAlertStatus(alert.alertId, !alert.isActive);
                                onNotify(`Alert ${alert.isActive ? 'paused' : 'activated'}.`);
                              } catch {
                                onNotify('Could not update alert status.');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="min-h-[30px] px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold inline-flex items-center gap-1"
                          >
                            <BellOff className="w-3 h-3" aria-hidden="true" />
                            <span>{alert.isActive ? 'Pause' : 'Resume'}</span>
                          </button>
                        )}
                        {onDeletePriceAlert && (
                          <button
                            type="button"
                            disabled={isBusy}
                            aria-label="Delete price alert"
                            onClick={async () => {
                              setBusyId(alert.alertId);
                              try {
                                await onDeletePriceAlert(alert.alertId);
                                onNotify('Price alert deleted.');
                              } catch {
                                onNotify('Could not delete price alert.');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="min-h-[30px] px-2 py-1 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 11. Newsletter Subscribers                                                 */
/* -------------------------------------------------------------------------- */

interface AdminSubscribersProps {
  subscribers: SubscriberRecord[];
  onRemoveSubscriber?: (subscriberId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminSubscribersSection: React.FC<AdminSubscribersProps> = ({
  subscribers,
  onRemoveSubscriber,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: 'all' });
  const [page, setPage] = useState(1);
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers.filter((s) => {
      if (!withinDateRange(s.subscribedAt, dateFilter)) return false;
      if (!q) return true;
      return s.email.toLowerCase().includes(q) || (s.userId || '').toLowerCase().includes(q);
    });
  }, [subscribers, dateFilter, search]);

  const paginated = useMemo(() => paginateItems(filtered, page, 12), [filtered, page]);

  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      ['SubscriberUID', 'Email', 'SubscribedAt'],
      filtered.map((s) => [s.userId || '', s.email, s.subscribedAt])
    );
    downloadTextFile('bikram-pdf-subscribers.csv', csv, 'text/csv');
    onNotify(`Exported ${filtered.length} subscriber(s) to CSV.`);
  };

  return (
    <div className="space-y-4">
      <AdminDateRangeToolbar
        value={dateFilter}
        onChange={(next) => {
          setDateFilter(next);
          setPage(1);
        }}
        onExportCsv={handleExportCsv}
        exportLabel="Export Subscribers CSV"
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <AdminSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search subscriber email..."
        />
        {filtered.length > 0 && (
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(filtered.map((s) => s.email).join(', '));
                setCopied(true);
                onNotify('Filtered subscriber emails copied.');
                window.setTimeout(() => setCopied(false), 2000);
              } catch {
                onNotify('Unable to copy emails.');
              }
            }}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{copied ? 'Copied List' : `Copy ${filtered.length} Email(s)`}</span>
          </button>
        )}
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No newsletter subscribers match"
          description="Verified customers who subscribe to new PDF release notifications appear here."
        />
      ) : (
        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 bg-white">
          {paginated.items.map((sub) => (
            <div
              key={sub.userId || sub.email}
              className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
            >
              <div className="min-w-0">
                <div className="font-medium text-slate-900 truncate">{sub.email}</div>
                {sub.userId && (
                  <div className="font-mono text-[10px] text-slate-400 truncate">{sub.userId}</div>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-slate-500 tabular-nums">
                  {formatShortDate(sub.subscribedAt)}
                </span>
                {onRemoveSubscriber && sub.userId && (
                  <button
                    type="button"
                    aria-label={`Remove ${sub.email}`}
                    onClick={async () => {
                      try {
                        await onRemoveSubscriber(sub.userId!);
                        onNotify(`Removed ${sub.email} from newsletter.`);
                      } catch {
                        onNotify('Could not remove subscriber.');
                      }
                    }}
                    className="min-h-[30px] px-2 py-1 rounded-md border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 12. CSP Service Enquiries                                                  */
/* -------------------------------------------------------------------------- */

interface AdminCspEnquiriesProps {
  enquiries: CspEnquiryRecord[];
  onUpdateCspEnquiry?: (
    enquiryId: string,
    payload: { status: CspEnquiryStatus; adminNote: string }
  ) => Promise<void>;
  onDeleteCspEnquiry?: (enquiryId: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export const AdminCspEnquiriesSection: React.FC<AdminCspEnquiriesProps> = ({
  enquiries,
  onUpdateCspEnquiry,
  onDeleteCspEnquiry,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | CspEnquiryStatus>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>({ preset: 'all' });
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { status: CspEnquiryStatus; adminNote: string }>
  >({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (!withinDateRange(e.createdAt, dateFilter)) return false;
      if (!q) return true;
      return (
        e.enquiryId.toLowerCase().includes(q) ||
        e.customerName.toLowerCase().includes(q) ||
        e.customerPhone.toLowerCase().includes(q) ||
        e.customerEmail.toLowerCase().includes(q) ||
        e.serviceTitle.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q)
      );
    });
  }, [enquiries, statusFilter, dateFilter, search]);

  const paginated = useMemo(() => paginateItems(filtered, page, 10), [filtered, page]);

  const handleExportCsv = () => {
    const csv = buildSafeCsv(
      ['EnquiryID', 'Service', 'CustomerName', 'Phone', 'Email', 'Status', 'Notes', 'AdminNote', 'CreatedAt'],
      filtered.map((e) => [
        e.enquiryId,
        e.serviceTitle,
        e.customerName,
        e.customerPhone,
        e.customerEmail,
        e.status,
        e.notes,
        e.adminNote,
        e.createdAt,
      ])
    );
    downloadTextFile('bikram-pdf-csp-enquiries.csv', csv, 'text/csv');
    onNotify(`Exported ${filtered.length} CSP enquiry record(s) to CSV.`);
  };

  return (
    <div className="space-y-4">
      <AdminDateRangeToolbar
        value={dateFilter}
        onChange={(next) => {
          setDateFilter(next);
          setPage(1);
        }}
        onExportCsv={handleExportCsv}
        exportLabel="Export Enquiries CSV"
      />

      <div className="flex flex-wrap items-center gap-2">
        <AdminSearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search enquiry ID, customer, phone, service, or request details..."
        />
        <select
          aria-label="Filter enquiry status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as 'all' | CspEnquiryStatus);
            setPage(1);
          }}
          className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
        >
          <option value="all">All Statuses ({enquiries.length})</option>
          <option value="new">New</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      {paginated.items.length === 0 ? (
        <AdminEmptyState
          title="No CSP service enquiries matched"
          description="Customer requests submitted from the PAN Card, Voter ID, PVC Printing, and Banking CSP section appear here for real-time follow-up."
        />
      ) : (
        <div className="space-y-3">
          {paginated.items.map((enq) => {
            const draft = drafts[enq.enquiryId] ?? {
              status: enq.status,
              adminNote: enq.adminNote || '',
            };
            const waTarget = formatWhatsappNumber(enq.customerPhone, '');
            const waMsg = encodeURIComponent(
              `Hello ${enq.customerName}, regarding your ${enq.serviceTitle} enquiry (${enq.enquiryId}) at ${STORE_INFO.fullStoreName}:`
            );
            const isBusy = busyId === enq.enquiryId;

            return (
              <div
                key={enq.enquiryId}
                className="border border-slate-200 rounded-xl p-4 bg-white space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-slate-900">{enq.enquiryId}</span>
                      <span className="text-slate-300" aria-hidden="true">&middot;</span>
                      <span className="font-bold text-indigo-800">{enq.serviceTitle}</span>
                    </div>
                    <div className="text-slate-600">
                      <strong className="text-slate-900">{enq.customerName}</strong> ({enq.customerPhone})
                      {enq.customerEmail ? ` · ${enq.customerEmail}` : ''}
                    </div>
                  </div>
                  <div className="text-right">
                    <span
                      className={`font-bold uppercase tracking-wide text-[11px] ${
                        enq.status === 'resolved'
                          ? 'text-emerald-700'
                          : enq.status === 'in_progress'
                          ? 'text-amber-700'
                          : enq.status === 'closed'
                          ? 'text-slate-500'
                          : 'text-indigo-700'
                      }`}
                    >
                      {enq.status.replace('_', ' ')}
                    </span>
                    <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                      {formatShortDateTime(enq.createdAt)}
                    </div>
                  </div>
                </div>

                <p className="text-slate-800 leading-relaxed bg-slate-50 border border-slate-100 rounded-lg px-3 py-2">
                  {enq.notes}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={`Status for ${enq.enquiryId}`}
                    value={draft.status}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [enq.enquiryId]: {
                          ...draft,
                          status: e.target.value as CspEnquiryStatus,
                        },
                      }))
                    }
                    className="min-h-[36px] px-2.5 py-1 text-xs rounded-lg border border-slate-300 bg-white text-slate-800"
                  >
                    <option value="new">New</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>

                  <input
                    type="text"
                    placeholder="Admin update note (e.g., Called customer, PAN application queued)"
                    maxLength={BLUEPRINT_LIMITS.cspEnquiry.adminNoteMax}
                    value={draft.adminNote}
                    onChange={(e) =>
                      setDrafts((prev) => ({
                        ...prev,
                        [enq.enquiryId]: { ...draft, adminNote: e.target.value },
                      }))
                    }
                    className="flex-1 min-w-[200px] min-h-[36px] px-3 py-1 text-xs rounded-lg border border-slate-300 bg-white"
                  />

                  {onUpdateCspEnquiry && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBusyId(enq.enquiryId);
                        try {
                          await onUpdateCspEnquiry(enq.enquiryId, draft);
                          onNotify(`Enquiry ${enq.enquiryId} updated.`);
                        } catch {
                          onNotify('Could not update enquiry.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#1e1b4b] hover:bg-[#312e81] disabled:opacity-60"
                    >
                      {isBusy ? 'Saving...' : 'Save Update'}
                    </button>
                  )}

                  {enq.customerPhone && (
                    <a
                      href={`tel:${enq.customerPhone.replace(/\s+/g, '')}`}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Call</span>
                    </a>
                  )}

                  {waTarget && (
                    <a
                      href={`https://wa.me/${waTarget}?text=${waMsg}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white inline-flex items-center gap-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  {onDeleteCspEnquiry && (
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Delete enquiry ${enq.enquiryId}`}
                      onClick={async () => {
                        setBusyId(enq.enquiryId);
                        try {
                          await onDeleteCspEnquiry(enq.enquiryId);
                          onNotify(`Enquiry ${enq.enquiryId} deleted.`);
                        } catch {
                          onNotify('Could not delete enquiry.');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminPaginationBar pagination={paginated} onPageChange={setPage} />
    </div>
  );
};
