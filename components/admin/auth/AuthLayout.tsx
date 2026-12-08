import Image from "next/image";

/** Centred card shared by sign-in, forgot-password and reset-password. */
export default function AuthLayout({ title, description, children }: { title: string; description?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="admin-shell flex min-h-dvh items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <Image src="/brand/edgeline-logo-white.png" alt="Edgeline Exports" width={501} height={145} className="h-9 w-auto" priority />
        <h1 className="mt-8 font-body text-xl font-semibold text-white">{title}</h1>
        {description && <p className="mt-1 font-body text-sm leading-relaxed text-white/55">{description}</p>}
        {children}
        <p className="mt-8 text-center font-body text-[13px] text-white/55">
          <a href="/" className="underline decoration-white/20 underline-offset-2 hover:text-white/70">
            Back to edgelineexports.com
          </a>
        </p>
      </div>
    </main>
  );
}

export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-4 rounded-md border border-red-400/30 bg-red-500/[0.08] px-3 py-2.5 font-body text-sm text-red-100">
      {children}
    </p>
  );
}

export const authLinkClass =
  "rounded font-body text-[13px] text-white/65 underline decoration-white/25 underline-offset-2 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60";
