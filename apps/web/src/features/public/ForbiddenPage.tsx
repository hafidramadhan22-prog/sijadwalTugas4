import { ArrowLeft, ShieldX } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../shared/components/ui";
import { roleHomeRoutes } from "../../shared/config/access";
import { useAuth } from "../auth/AuthContext";

export function ForbiddenPage() {
  const { user } = useAuth();
  const home = user ? roleHomeRoutes[user.role] : "/login";
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-5">
      <section className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-soft sm:p-12">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-red-50 text-red-700">
          <ShieldX size={32} aria-hidden="true" />
        </span>
        <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.14em] text-red-700">403 · Akses ditolak</p>
        <h1 className="mt-3 text-2xl font-black text-slate-950">Halaman ini tidak tersedia untuk role Anda</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Tidak ada detail data halaman terlarang yang ditampilkan. Permission production tetap harus divalidasi kembali oleh backend.
        </p>
        <Link to={home} className="mt-7 inline-block">
          <Button><ArrowLeft size={17} aria-hidden="true" /> Kembali ke dashboard</Button>
        </Link>
      </section>
    </main>
  );
}
