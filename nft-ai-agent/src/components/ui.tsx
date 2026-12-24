// Shared UI kit: buttons, cards, inputs, badges, modals, confirm dialogs,
// toasts, empty states, loading skeletons, tabs.

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLang } from '../i18n';

/* ------------------------------- helpers ------------------------------- */

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

/* -------------------------------- button -------------------------------- */

type BtnVariant = 'primary' | 'ghost' | 'outline' | 'danger' | 'subtle';
type BtnSize = 'sm' | 'md' | 'lg';

const BTN_VARIANTS: Record<BtnVariant, string> = {
  primary:
    'bg-gradient-to-br from-neon-purple via-neon-blue to-electric-deep text-white shadow-[0_8px_24px_-8px_rgba(139,92,246,0.6)] hover:brightness-110 active:brightness-95',
  ghost: 'bg-white/5 text-white/80 hover:bg-white/10 hover:text-white border border-white/10',
  outline: 'bg-transparent text-electric-soft border border-electric/40 hover:bg-electric/10',
  danger: 'bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25',
  subtle: 'bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/10 border border-transparent',
};

const BTN_SIZES: Record<BtnSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3 text-[15px] rounded-xl gap-2',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: BtnVariant;
  size?: BtnSize;
  loading?: boolean;
  icon?: React.ReactNode;
}

export function Button({ variant = 'primary', size = 'md', loading, icon, children, className, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/60 disabled:opacity-50 disabled:cursor-not-allowed',
        BTN_VARIANTS[variant],
        BTN_SIZES[size],
        loading && 'cursor-wait',
        className,
      )}
    >
      {loading ? (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon
      )}
      {children}
    </button>
  );
}

/* --------------------------------- card --------------------------------- */

export function Card({
  children,
  className,
  hover,
  ...rest
}: { children: React.ReactNode; className?: string; hover?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      className={cx(
        'rounded-2xl border border-white/[0.08] bg-gradient-to-br from-white/[0.055] to-white/[0.015] backdrop-blur-sm',
        hover && 'transition-all duration-200 hover:border-white/[0.16] hover:shadow-[0_10px_40px_-16px_rgba(56,189,248,0.35)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeader({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-lg font-bold text-white sm:text-xl">{title}</h2>
        {sub && <p className="mt-1 text-[13px] text-white/50">{sub}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* -------------------------------- badges -------------------------------- */

type BadgeTone = 'demo' | 'live' | 'success' | 'warn' | 'error' | 'info' | 'muted';

const BADGE_TONES: Record<BadgeTone, string> = {
  demo: 'bg-amber-400/10 text-amber-300 border border-amber-400/30',
  live: 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30',
  success: 'bg-emerald-400/10 text-emerald-300 border border-emerald-400/30',
  warn: 'bg-orange-400/10 text-orange-300 border border-orange-400/30',
  error: 'bg-red-500/10 text-red-300 border border-red-500/30',
  info: 'bg-sky-400/10 text-sky-300 border border-sky-400/30',
  muted: 'bg-white/5 text-white/50 border border-white/10',
};

export function Badge({ tone = 'muted', children, className }: { tone?: BadgeTone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wide', BADGE_TONES[tone], className)}>
      {children}
    </span>
  );
}

export function DemoBadge({ label = 'Demo data' }: { label?: string }) {
  return <Badge tone="demo">◆ {label}</Badge>;
}

/* -------------------------------- inputs -------------------------------- */

const FIELD_CLS =
  'w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder:text-white/30 transition-colors focus:border-electric/60 focus:outline-none focus:ring-2 focus:ring-electric/20 disabled:opacity-50';

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-[11.5px] font-bold uppercase tracking-wider text-white/45">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11.5px] text-white/40">{hint}</span>}
    </label>
  );
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} {...rest} className={cx(FIELD_CLS, className)} />;
});

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} {...rest} className={cx(FIELD_CLS, 'min-h-[90px] resize-y', className)} />;
});

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <select ref={ref} {...rest} className={cx(FIELD_CLS, 'appearance-none bg-[#0a0e20] pr-8', className)}>
      {children}
    </select>
  );
});

export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cx('relative', className)}>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">⌕</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cx(FIELD_CLS, 'pl-9')}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/60 disabled:opacity-40',
        checked ? 'bg-gradient-to-r from-neon-purple to-electric-deep' : 'bg-white/15',
      )}
    >
      <span
        className={cx(
          'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

/* --------------------------------- tabs --------------------------------- */

export interface TabItem {
  key: string;
  label: string;
  icon?: string;
}

export function Tabs({
  items,
  active,
  onChange,
  className,
}: {
  items: TabItem[];
  active: string;
  onChange: (key: string) => void;
  className?: string;
}) {
  return (
    <div className={cx('flex gap-1 overflow-x-auto border-b border-white/10 pb-px', className)} role="tablist">
      {items.map((t) => (
        <button
          key={t.key}
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={cx(
            'relative whitespace-nowrap px-3.5 py-2.5 text-[13px] font-semibold transition-colors',
            active === t.key ? 'text-white' : 'text-white/45 hover:text-white/80',
          )}
        >
          {t.icon && <span className="mr-1.5">{t.icon}</span>}
          {t.label}
          {active === t.key && (
            <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-gradient-to-r from-neon-purple to-electric" />
          )}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------ empty / load ------------------------------ */

export function EmptyState({
  icon = '◇',
  title,
  desc,
  action,
  className,
}: {
  icon?: string;
  title: string;
  desc?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cx('flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/12 px-6 py-12 text-center', className)}>
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-2xl">{icon}</div>
      <h3 className="font-display text-base font-bold text-white">{title}</h3>
      {desc && <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-white/45">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block h-4 w-4 animate-spin rounded-full border-2 border-electric border-t-transparent', className)} />;
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-10 text-sm text-white/50">
      <Spinner /> {label}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-lg bg-white/[0.06]', className)} />;
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-200" role="alert">
      <span className="mt-px">⚠</span>
      <div className="flex-1">{children}</div>
    </div>
  );
}

export function InfoNote({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'warn' | 'demo' }) {
  const styles =
    tone === 'warn'
      ? 'border-orange-400/30 bg-orange-400/10 text-orange-200'
      : tone === 'demo'
        ? 'border-amber-400/30 bg-amber-400/[0.07] text-amber-200'
        : 'border-sky-400/30 bg-sky-400/10 text-sky-200';
  return (
    <div className={cx('flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed', styles)}>
      <span className="mt-px">{tone === 'warn' ? '⚠' : tone === 'demo' ? '◆' : 'ℹ'}</span>
      <div className="flex-1">{children}</div>
    </div>
  );
}

/* -------------------------------- modal --------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  width?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div className={cx('relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-ink-900 shadow-2xl animate-fadeUp sm:rounded-2xl', width)}>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-ink-900/95 px-5 py-4 backdrop-blur">
          <h3 className="font-display text-base font-bold text-white">{title}</h3>
          <button onClick={onClose} aria-label="Close dialog" className="grid h-8 w-8 place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white">
            ✕
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

/* --------------------------- confirm dialogs ---------------------------- */

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

const ConfirmCtx = createContext<((opts: ConfirmOptions) => Promise<boolean>) | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useLang();
  const [state, setState] = useState<{ opts: ConfirmOptions; resolve: (v: boolean) => void } | null>(null);
  const confirm = useCallback(
    (opts: ConfirmOptions) => new Promise<boolean>((resolve) => setState({ opts, resolve })),
    [],
  );
  const close = (v: boolean) => {
    state?.resolve(v);
    setState(null);
  };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {state && (
        <Modal open onClose={() => close(false)} title={state.opts.title} width="max-w-md">
          <p className="text-sm leading-relaxed text-white/70">{state.opts.message}</p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => close(false)}>
              {state.opts.cancelLabel ?? t('Cancel')}
            </Button>
            <Button variant={state.opts.danger ? 'danger' : 'primary'} size="sm" onClick={() => close(true)}>
              {state.opts.confirmLabel ?? t('Confirm')}
            </Button>
          </div>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}

export function useConfirm(): (opts: ConfirmOptions) => Promise<boolean> {
  const ctx = useContext(ConfirmCtx);
  if (!ctx) throw new Error('useConfirm must be used inside ConfirmProvider');
  return ctx;
}

/* -------------------------------- toasts -------------------------------- */

interface ToastItem {
  id: number;
  tone: 'success' | 'error' | 'info';
  text: string;
}

const ToastCtx = createContext<{ toast: (text: string, tone?: ToastItem['tone']) => void } | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const toast = useCallback((text: string, tone: ToastItem['tone'] = 'info') => {
    const id = ++seq.current;
    setItems((prev) => [...prev.slice(-3), { id, tone, text }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed bottom-20 right-3 z-[60] flex w-[min(92vw,360px)] flex-col gap-2 sm:bottom-5 sm:right-5" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              'pointer-events-auto animate-slideIn rounded-xl border px-4 py-3 text-[13px] font-medium shadow-xl backdrop-blur',
              t.tone === 'success' && 'border-emerald-400/30 bg-emerald-950/90 text-emerald-100',
              t.tone === 'error' && 'border-red-400/30 bg-red-950/90 text-red-100',
              t.tone === 'info' && 'border-sky-400/30 bg-[#071426]/95 text-sky-100',
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast(): (text: string, tone?: ToastItem['tone']) => void {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx.toast;
}

/* ------------------------------ copy button ----------------------------- */

export function CopyButton({ text, label = 'Copy', size = 'sm' }: { text: string; label?: string; size?: BtnSize }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size={size}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          // Clipboard API can be unavailable — fall back to a prompt.
          window.prompt('Copy manually:', text);
        }
      }}
    >
      {copied ? '✓ Copied' : `⧉ ${label}`}
    </Button>
  );
}

// Re-export the icon set so pages can import everything UI-related from one place.
export { Icon, type IconName } from './icons';
