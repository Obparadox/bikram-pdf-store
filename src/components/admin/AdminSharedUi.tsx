import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Download, Inbox, Search, X } from 'lucide-react';
import { OrderRecord, OrderStatus, PaymentStatus } from '../../data/storeData';
import { DateRangeFilter, DateRangePreset, PaginatedResult } from '../../utils/adminAnalytics';

export const ADMIN_INPUT_CLASS =
  'w-full min-h-[40px] px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-colors';

export function formatInr(amount: number | undefined | null): string {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '₹0';
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatShortDate(value: unknown): string {
  if (!value) return '—';
  try {
    if (typeof value === 'object' && value !== null && 'toDate' in value) {
      const d = (value as { toDate: () => Date }).toDate();
      return d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
    if (typeof value === 'string' || typeof value === 'number') {
      const d = new Date(value);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }
  } catch {
    // ignore parse error
  }
  return '—';
}

export function formatShortDateTime(value: unknown): string {
  if (!value) return '—';
  try {
    if (typeof value === 'object' && value !== null && 'toDate' in value) {
      const d = (value as { toDate: () => Date }).toDate();
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
    if (typeof value === 'string' || typeof value === 'number') {
      const d = new Date(value);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
      }
    }
  } catch {
    // ignore parse error
  }
  return '—';
}

export function getPaymentBadge(status?: PaymentStatus): { label: string; className: string } {
  switch (status) {
    case 'verified':
      return {
        label: 'Verified',
        className:
          'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
      };
    case 'failed':
      return {
        label: 'Failed',
        className:
          'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
      };
    case 'refunded':
      return {
        label: 'Refunded',
        className:
          'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
      };
    case 'submitted':
      return {
        label: 'UTR Submitted',
        className:
          'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
      };
    default:
      return {
        label: 'Unpaid',
        className:
          'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
      };
  }
}

export function getOrderBadge(status: OrderStatus): { label: string; className: string } {
  switch (status) {
    case 'verified_delivered':
      return {
        label: 'Delivered',
        className:
          'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className:
          'bg-rose-50 dark:bg-rose-500/15 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
      };
    default:
      return {
        label: 'Pending Verification',
        className:
          'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
      };
  }
}

export function getOrderDateMs(order: OrderRecord): number {
  const value = order.createdAt;
  if (!value) return 0;
  try {
    if (typeof value === 'object' && value !== null && 'toDate' in value) {
      return (value as { toDate: () => Date }).toDate().getTime();
    }
    if (typeof value === 'string' || typeof value === 'number') {
      const ms = new Date(value).getTime();
      return Number.isNaN(ms) ? 0 : ms;
    }
  } catch {
    return 0;
  }
  return 0;
}

export const AdminSearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}> = ({ value, onChange, placeholder = 'Search records...', label = 'Search records' }) => (
  <div className="relative flex-1 min-w-[220px]">
    <Search
      className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
      aria-hidden="true"
    />
    <input
      type="search"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full min-h-[38px] pl-9 pr-8 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Clear search"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export const AdminDateRangeToolbar: React.FC<{
  value: DateRangeFilter;
  onChange: (next: DateRangeFilter) => void;
  onExportCsv?: () => void;
  exportLabel?: string;
  rightSlot?: React.ReactNode;
}> = ({ value, onChange, onExportCsv, exportLabel = 'Export CSV', rightSlot }) => {
  const presets: Array<{ id: DateRangePreset; label: string }> = [
    { id: '7d', label: 'Last 7d' },
    { id: '30d', label: 'Last 30d' },
    { id: '90d', label: 'Last 90d' },
    { id: 'all', label: 'All Time' },
    { id: 'custom', label: 'Custom' },
  ];

  return (
    <div className="bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300 mr-1">
          <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <span>Period:</span>
        </span>
        {presets.map((p) => {
          const active = value.preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange({ ...value, preset: p.id })}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                active
                  ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {p.label}
            </button>
          );
        })}

        {value.preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-1.5 ml-1">
            <input
              type="date"
              aria-label="Start date"
              value={value.customFrom || ''}
              onChange={(e) => onChange({ ...value, customFrom: e.target.value })}
              className="min-h-[32px] px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              aria-label="End date"
              value={value.customTo || ''}
              onChange={(e) => onChange({ ...value, customTo: e.target.value })}
              className="min-h-[32px] px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {rightSlot}
        {onExportCsv && (
          <button
            type="button"
            onClick={onExportCsv}
            className="min-h-[34px] px-3 py-1.5 rounded-xl font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <span>{exportLabel}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export const AdminEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center bg-slate-50/40 dark:bg-slate-900/40 space-y-2.5">
    <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
      <Inbox className="w-5 h-5" aria-hidden="true" />
    </div>
    <div className="text-sm font-bold text-slate-900 dark:text-white">{title}</div>
    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
      {description}
    </p>
    {action && <div className="pt-1">{action}</div>}
  </div>
);

export function AdminPaginationBar<T>({
  pagination,
  onPageChange,
}: {
  pagination: PaginatedResult<T>;
  onPageChange: (page: number) => void;
}) {
  if (pagination.totalItems === 0 || pagination.totalPages <= 1) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-600 dark:text-slate-400">
      <span className="tabular-nums">
        Showing{' '}
        <strong className="text-slate-900 dark:text-white">
          {pagination.startIndex}–{pagination.endIndex}
        </strong>{' '}
        of <strong className="text-slate-900 dark:text-white">{pagination.totalItems}</strong>
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={pagination.page <= 1}
          onClick={() => onPageChange(pagination.page - 1)}
          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>
        <span className="px-2 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
          {pagination.page} / {pagination.totalPages}
        </span>
        <button
          type="button"
          disabled={pagination.page >= pagination.totalPages}
          onClick={() => onPageChange(pagination.page + 1)}
          className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
