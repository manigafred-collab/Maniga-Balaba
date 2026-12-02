import { Logo } from "@/components/marketing/chrome";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-5 py-12">
      <Logo />
      <main className="w-full max-w-md rounded-2xl border border-line bg-white p-7 shadow-[0_24px_60px_-40px_rgba(22,21,31,0.4)]">{children}</main>
    </div>
  );
}
