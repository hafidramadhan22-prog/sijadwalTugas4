import { AlertCircle, Inbox, LoaderCircle, RotateCcw } from "lucide-react";
import type { ReactNode } from "react";
import { BrandLogo } from "./BrandLogo";

export function LoadingScreen() {
  return (
    <main className="login-stage grid min-h-screen place-items-center px-5" aria-busy="true">
      <div className="rounded-3xl border border-white/10 bg-white/[0.07] px-10 py-9 text-center text-white shadow-2xl backdrop-blur-xl" role="status">
        <div className="mb-5 flex justify-center">
          <BrandLogo inverse />
        </div>
        <LoaderCircle className="mx-auto animate-spin text-red-300" aria-hidden="true" />
        <p className="mt-3 text-sm font-semibold text-slate-300">Memuat SIJADWAL-AI…</p>
      </div>
    </main>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-label="Memuat data" role="status">
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="h-20 animate-pulse rounded-[1.35rem] border border-slate-200 bg-slate-100"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-[1.35rem] border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-[0_12px_35px_rgba(15,23,42,.045)]">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-primary-soft text-primary">
        <Inbox aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-base font-extrabold text-slate-950">{title}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message = "Data belum dapat dimuat. Coba kembali atau periksa koneksi layanan.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="rounded-[1.35rem] border border-red-200 bg-red-50 p-6 text-center shadow-[0_12px_35px_rgba(185,28,28,.06)]" role="alert">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-red-100 text-red-700">
        <AlertCircle aria-hidden="true" />
      </span>
      <h2 className="mt-3 font-extrabold text-red-950">Data tidak dapat dimuat</h2>
      <p className="mt-2 text-sm text-red-800">{message}</p>
      {onRetry && (
        <button type="button" className="button-secondary mt-4" onClick={onRetry}>
          <RotateCcw size={16} aria-hidden="true" /> Coba lagi
        </button>
      )}
    </div>
  );
}

export function Toast({
  tone = "success",
  children,
}: {
  tone?: "success" | "error" | "info";
  children: ReactNode;
}) {
  const tones = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    error: "border-red-200 bg-red-50 text-red-900",
    info: "border-blue-200 bg-blue-50 text-blue-900",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm font-medium shadow-sm ${tones[tone]}`} role="status" aria-live="polite">
      {children}
    </div>
  );
}
