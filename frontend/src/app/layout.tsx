import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Link from "next/link";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PET-Saúde GT 03 | Informação e Saúde Digital — Afrânio",
  description: "Portal oficial do PET-Saúde GT 03 (UNIVASF e Prefeitura Municipal de Afrânio) para divulgação de ações comunitárias, cartilhas educativas e produção científica em saúde digital.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className={`${inter.className} min-h-screen flex flex-col bg-slate-50 relative overflow-x-hidden`}>
        {/* Faixa institucional unindo PET-Saúde e Prefeitura de Afrânio */}
        <div className="fixed top-0 left-0 right-0 h-1 z-[60] brand-ribbon print:hidden" />

        {/* Decorative background blobs */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-[var(--color-brand-blue-light)] opacity-15 blur-[120px] -z-10 pointer-events-none" />
        <div className="absolute top-[18%] right-[-5%] w-[30%] h-[30%] rounded-full bg-[var(--color-brand-orange)] opacity-10 blur-[100px] -z-10 pointer-events-none" />
        <div className="absolute bottom-[5%] left-[15%] w-[32%] h-[32%] rounded-full bg-[var(--color-brand-green)] opacity-10 blur-[120px] -z-10 pointer-events-none" />

        <header className="fixed top-0 left-0 right-0 z-50 px-6 py-4">
          <Navbar />
        </header>

        <main className="flex-grow pt-28">
          {children}
        </main>

        <footer className="bg-white mt-20 print:hidden overflow-hidden border-t border-slate-100">
          <div className="h-1 w-full brand-ribbon" />
          <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-10 items-center">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="font-bold text-lg text-[var(--color-brand-blue-dark)]">PET-Saúde GT 03</h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] border border-[var(--color-brand-green)]/20">
                  Afrânio • PE
                </span>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed">
                Informação e Saúde Digital — Grupo de Trabalho 03, unindo a UNIVASF e a Prefeitura Municipal de Afrânio na transformação da saúde comunitária.
              </p>
              <Link href="/sobre" className="text-sm font-semibold text-[var(--color-brand-green-dark)] hover:text-[var(--color-brand-orange)] transition-colors w-fit">
                Sobre o PET-Saúde GT 03
              </Link>
            </div>
            
            <div className="flex flex-wrap justify-center items-center gap-6">
              <Link href="/sobre" className="h-10 w-32 relative opacity-90 hover:opacity-100 transition-opacity block">
                <Image src="/logos/petsaude.png" alt="PET-Saúde GT 03" fill className="object-contain" />
              </Link>
              <a href="https://afranio.pe.gov.br/" target="_blank" rel="noopener noreferrer" className="h-12 w-24 relative opacity-90 hover:opacity-100 transition-opacity cursor-pointer block">
                <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain" />
              </a>
              <a href="https://portais.univasf.edu.br/" target="_blank" rel="noopener noreferrer" className="h-10 w-28 relative opacity-90 hover:opacity-100 transition-opacity cursor-pointer block">
                <Image src="/logos/univasf.png" alt="UNIVASF" fill className="object-contain" />
              </a>
            </div>

            <div className="text-left md:text-right text-sm text-slate-500">
              <p className="font-semibold text-[var(--color-brand-blue-dark)]">© {new Date().getFullYear()} PET-Saúde GT 03.</p>
              <p>Parceria UNIVASF &amp; Prefeitura de Afrânio.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
