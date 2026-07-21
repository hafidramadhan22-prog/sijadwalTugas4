import { CalendarClock, CheckCircle2, LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge, Card, PageHeader } from "../components/ui";
import { useAuth } from "../features/auth/AuthContext";

const roleCopy = {
  lecturer: {
    title: "Fitur dosen berikutnya sedang disiapkan",
    description: "M1 saat ini mencakup penautan Telegram dan pengisian ketersediaan. Undangan, negosiasi, serta jadwal pribadi mengikuti milestone berikutnya.",
    action: "/lecturer/availability",
    actionLabel: "Isi ketersediaan",
  },
  coordinator: {
    title: "Ruang kerja koordinator disiapkan bertahap",
    description: "Pembuatan request dan hasil CP-SAT masuk M3; alur sidang, review, dan approval masuk M4. Halaman ini tidak menjalankan solver atau membuat booking.",
    action: "/coordinator/dashboard",
    actionLabel: "Kembali ke dashboard",
  },
  admin: {
    title: "Ruang kerja admin belum menjadi scope M1",
    description: "RBAC sudah membatasi route sesuai role. Manajemen akun, integrasi, konfigurasi, dan audit lengkap akan diaktifkan ketika kontrak backend tersedia.",
    action: "/admin/dashboard",
    actionLabel: "Kembali ke dashboard",
  },
} as const;

export function MilestonePage({ milestone = "M3–M5" }: { milestone?: string }) {
  const { user } = useAuth();
  if (!user) return null;
  const copy = roleCopy[user.role];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={`Roadmap ${milestone}`}
        title={copy.title}
        description={copy.description}
        actions={<Badge tone="warning">Belum aktif</Badge>}
      />
      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <CalendarClock className="text-primary" size={24} aria-hidden="true" />
          <h2 className="mt-4 font-extrabold text-slate-950">Status yang jujur</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Tidak ada fixture yang ditampilkan sebagai data production dan tidak ada mutation yang dijalankan dari halaman ini.</p>
        </Card>
        <Card>
          <LockKeyhole className="text-primary" size={24} aria-hidden="true" />
          <h2 className="mt-4 font-extrabold text-slate-950">Backend tetap berwenang</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Route guard hanya membantu pengalaman pengguna. Validasi role, constraint, approval, dan audit tetap berada di API.</p>
        </Card>
        <Card>
          <CheckCircle2 className="text-emerald-600" size={24} aria-hidden="true" />
          <h2 className="mt-4 font-extrabold text-slate-950">M1 tetap dapat dipakai</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">Login, penautan Telegram, dan form ketersediaan dapat dikerjakan tanpa mengklaim fitur milestone lain sudah selesai.</p>
        </Card>
      </div>
      <Link to={copy.action} className="button-secondary inline-flex">{copy.actionLabel}</Link>
    </div>
  );
}
