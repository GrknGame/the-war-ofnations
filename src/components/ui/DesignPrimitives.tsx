import React from 'react';

export interface PanelCardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
  onClick?: () => void;
}

export const PanelCard: React.FC<PanelCardProps> = ({
  children,
  className = '',
  interactive = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`cmd-surface ${
        interactive ? 'hover:border-slate-500/60 hover:bg-slate-900/90 cursor-pointer transition-colors' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
};

export interface KpiStripItem {
  label: string;
  value: React.ReactNode;
  tone?: 'emerald' | 'amber' | 'rose' | 'sky' | 'neutral';
  hint?: string;
}

const KPI_TONE: Record<NonNullable<KpiStripItem['tone']>, string> = {
  emerald: 'text-emerald-400',
  amber: 'text-amber-300',
  rose: 'text-rose-400',
  sky: 'text-sky-300',
  neutral: 'text-slate-100',
};

export const KpiStrip: React.FC<{ items: KpiStripItem[]; className?: string }> = ({
  items,
  className = '',
}) => (
  <div
    className={`grid gap-1.5 ${items.length === 4 ? 'grid-cols-4' : items.length === 2 ? 'grid-cols-2' : 'grid-cols-3'} ${className}`}
  >
    {items.map((item, idx) => (
      <div key={idx} className="cmd-kpi-cell min-w-0">
        <div className="cmd-section-label truncate">{item.label}</div>
        <div className={`font-mono-num text-xs font-bold truncate mt-0.5 ${KPI_TONE[item.tone || 'neutral']}`}>
          {item.value}
        </div>
        {item.hint && (
          <div className="text-[9px] text-slate-400 font-mono-num truncate mt-0.5">{item.hint}</div>
        )}
      </div>
    ))}
  </div>
);

export type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_MAP: Record<StatusTone, string> = {
  success: 'text-emerald-300 border-emerald-500/40 bg-emerald-950/60',
  warning: 'text-amber-300 border-amber-500/40 bg-amber-950/60',
  danger: 'text-rose-300 border-rose-500/40 bg-rose-950/60',
  info: 'text-sky-300 border-sky-500/40 bg-sky-950/60',
  neutral: 'text-slate-300 border-slate-700 bg-slate-900',
};

export const StatusBadge: React.FC<{
  tone?: StatusTone;
  children: React.ReactNode;
  className?: string;
}> = ({ tone = 'neutral', children, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold tracking-wide whitespace-nowrap shrink-0 ${TONE_MAP[tone]} ${className}`}
  >
    {children}
  </span>
);

export type ButtonVariant = 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'ghost';

const BTN_MAP: Record<ButtonVariant, string> = {
  primary: 'bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-400 font-semibold',
  secondary: 'bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-medium',
  success: 'bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500/50 font-semibold',
  warning: 'bg-amber-900/60 hover:bg-amber-800/80 text-amber-100 border border-amber-500/40 font-semibold',
  danger: 'bg-rose-900/70 hover:bg-rose-800 text-rose-100 border border-rose-500/40 font-semibold',
  ghost: 'bg-transparent hover:bg-slate-800/80 text-slate-300 border border-transparent font-medium',
};

export interface ActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'xs' | 'sm' | 'md';
}

export const ActionButton: React.FC<ActionButtonProps> = ({
  variant = 'secondary',
  size = 'sm',
  className = '',
  children,
  ...rest
}) => {
  const sizeCls =
    size === 'xs'
      ? 'px-2 py-1 text-[10px] rounded-md'
      : size === 'md'
        ? 'px-4 py-2 text-xs rounded-lg'
        : 'px-3 py-1.5 text-[11px] rounded-lg';

  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${BTN_MAP[variant]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
};

export interface PillTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ className?: string }>;
}

export function PillTabs<T extends string>({
  items,
  activeId,
  onSelect,
  className = '',
}: {
  items: PillTabItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`cmd-subtabs flex items-center gap-1 overflow-x-auto ${className}`}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onSelect(item.id)}
            className={`flex-1 min-w-fit px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              active
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span>{item.label}</span>
            {typeof item.count === 'number' && (
              <span
                className={`px-1.5 py-0.2 rounded-md text-[10px] font-mono-num ${
                  active ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-amber-300'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
