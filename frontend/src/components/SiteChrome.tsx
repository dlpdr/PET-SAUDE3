"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";

interface SiteChromeProps {
  children: React.ReactNode;
  footer: React.ReactNode;
}

export default function SiteChrome({ children, footer }: SiteChromeProps) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith("/dashboard");

  if (isDashboard) {
    return <>{children}</>;
  }

  return (
    <>
      {/* Faixa institucional unindo PET-Saúde e Prefeitura de Afrânio */}
      <div className="fixed top-0 left-0 right-0 h-1 z-[60] brand-ribbon print:hidden" />

      {/* Decorative background blobs */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-[var(--color-brand-blue-light)] opacity-15 blur-[120px] -z-10 pointer-events-none" />
      <div className="absolute top-[18%] right-[-5%] w-[30%] h-[30%] rounded-full bg-[var(--color-brand-orange)] opacity-10 blur-[100px] -z-10 pointer-events-none" />
      <div className="absolute bottom-[5%] left-[15%] w-[32%] h-[32%] rounded-full bg-[var(--color-brand-green)] opacity-10 blur-[120px] -z-10 pointer-events-none" />

      <header className="fixed top-0 left-0 right-0 z-50 px-3 sm:px-6 pt-3 sm:pt-4">
        <Navbar />
      </header>

      <main className="flex-grow pt-20 sm:pt-24">
        {children}
      </main>

      {footer}
    </>
  );
}
