import Link from 'next/link';
import { Clock } from 'lucide-react';

export default function AttendancePage() {
  return (
    <div className="min-h-[85vh] bg-zinc-950/50 p-6 flex items-center justify-center">
      <section className="max-w-2xl rounded-2xl border border-white/10 bg-zinc-900/60 p-8 md:p-12 text-center">
        <Clock className="mx-auto mb-6 h-14 w-14 text-orange-200" aria-hidden="true" />
        <p className="mb-3 text-xs uppercase tracking-[0.2em] text-orange-200">Module status</p>
        <h1 className="mb-5 text-3xl font-semibold">Attendance is not implemented yet</h1>
        <p className="text-sm leading-7 text-zinc-300">The upstream repository contains an attendance placeholder, not a working check-in, leave-management, or payroll system. There is no background build or loading job to wait for.</p>
        <p className="mt-4 text-sm leading-7 text-zinc-400">The repository documentation explains the existing code and the work needed to add this module. The local sandbox does not invent attendance records or connect to a real HR system.</p>
        <Link href="/home" className="mt-8 inline-block rounded-lg bg-orange-200 px-5 py-3 text-sm font-medium text-zinc-950">Return to dashboard</Link>
      </section>
    </div>
  );
}
