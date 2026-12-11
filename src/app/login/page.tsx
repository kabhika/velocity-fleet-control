import { LoginButton } from "./login-button";

export const metadata = { title: "Sign in | Velocity Fleet Control" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <div className="mx-auto mt-16 max-w-sm rounded-xl border border-ink/10 bg-white p-8 shadow-sm">
      <div className="mb-6 flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-md bg-signal-red font-display text-xl font-black text-white">V</span>
        <div>
          <p className="font-display text-lg font-bold uppercase tracking-[0.14em]">Velocity</p>
          <p className="text-xs uppercase tracking-[0.22em] text-ink/55">Fleet control</p>
        </div>
      </div>
      <p className="mb-6 text-sm text-ink/70">Sign in with your Velocity Microsoft 365 account.</p>
      {error && <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <LoginButton next={next ?? "/"} />
    </div>
  );
}
