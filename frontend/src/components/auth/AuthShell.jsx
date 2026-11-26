import { Check, Sparkles } from 'lucide-react';

const features = [
  'Plan work with clarity',
  'Keep every sprint on track',
  'Turn project insights into action',
];

export default function AuthShell({ children }) {
  return (
    <main className="min-h-screen bg-white md:grid md:grid-cols-2">
      <section className="relative hidden min-h-screen overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-blue-800 p-12 text-white md:flex md:flex-col md:justify-between lg:p-16">
        <div className="absolute -right-24 -top-20 h-80 w-80 rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-28 -left-20 h-96 w-96 rounded-full bg-blue-400/20 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15 ring-1 ring-white/20">
            <Sparkles size={21} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <span className="text-sm font-semibold tracking-tight">Project Manager</span>
        </div>
        <div className="relative max-w-lg">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-blue-100">One workspace for your team</p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight lg:text-5xl">Plan smarter with AI</h1>
          <p className="mt-4 max-w-md text-base leading-7 text-blue-100">Bring projects, people, and progress together in a calmer workspace.</p>
          <ul className="mt-8 space-y-4">
            {features.map((feature) => (
              <li key={feature} className="flex items-center gap-3 text-sm text-blue-50">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/15">
                  <Check size={15} strokeWidth={2} aria-hidden="true" />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-blue-100/80">Built for thoughtful teams.</p>
      </section>
      <section className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-8 md:bg-white">
        <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm ring-1 ring-slate-900/5 sm:p-9">
          {children}
        </div>
      </section>
    </main>
  );
}
