import { Brand } from "@/components/brand";
import { CheckCircle2, ShieldCheck, Sparkles } from "lucide-react";

const highlights = [
  "Tasks, documents, money and reminders in one calm place",
  "Private local storage with secure password hashing",
  "No paid APIs, no external accounts, no clutter"
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#eef6ff_0%,_#f8fafc_45%,_#f4f7fb_100%)]">
      <div className="mx-auto grid min-h-screen w-full max-w-[1400px] lg:grid-cols-[1.1fr_0.9fr]">
        <section className="relative hidden overflow-hidden p-10 lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 subtle-grid opacity-70" />
          <div className="relative">
            <Brand />
          </div>
          <div className="relative max-w-xl py-10">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/70 px-3 py-1 text-xs font-medium text-blue-700 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              A quieter way to run your day
            </div>
            <h1 className="text-balance text-5xl font-semibold leading-[1.05] tracking-tight text-navy-950">
              Less effort.
              <br />
              More life.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground">
              DAYWISE brings your everyday life into one private workspace. Handle
              the essentials, then get back to living.
            </p>
            <div className="mt-8 space-y-3">
              {highlights.map((item) => (
                <div key={item} className="flex items-start gap-3 text-sm text-navy-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="relative flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Your account and files stay on your local DAYWISE server.
          </div>
        </section>

        <section className="flex min-h-screen flex-col justify-center px-5 py-10 sm:px-10">
          <div className="mb-8 lg:hidden">
            <Brand />
          </div>
          <div className="mx-auto w-full max-w-md">{children}</div>
        </section>
      </div>
    </div>
  );
}
