import type { Metadata } from "next";
import "./globals.css";
import Image from "next/image";
import Navbar from "@/components/Navbar";
import Link from "next/link";

export const metadata: Metadata = {
  title: "PET-Saúde | Afrânio em Boas Mãos",
  description: "Ações, vivências e produções do PET-Saúde nos territórios de Afrânio, Pernambuco.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen flex flex-col bg-[var(--surface-muted)] relative">
        <header className="fixed top-0 left-0 right-0 z-50 px-4 md:px-6 pt-2">
          <div className="max-w-6xl mx-auto flex items-center justify-between px-2 pb-2 text-[10px] md:text-xs font-semibold uppercase tracking-[0.13em] text-[var(--text-muted)]">
            <span>PET-Saúde · Ensino, serviço e comunidade</span>
            <span className="text-[var(--afranio-green)]">Afrânio · Pernambuco</span>
          </div>
          <Navbar />
        </header>

        <main className="flex-grow pt-32">{children}</main>

        <footer className="bg-white border-t border-[var(--border-soft)] mt-20 py-12 print:hidden">
          <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-10 items-center">
            <div className="flex flex-col gap-4">
              <h3 className="font-bold text-lg text-[var(--afranio-green)]">PET-Saúde em Afrânio</h3>
              <p className="text-sm leading-relaxed text-[var(--text-muted)]">Registro das ações, vivências e produções construídas com os territórios e comunidades do município.</p>
              <Link href="/sobre" className="text-sm text-[var(--afranio-blue)] hover:underline">Conheça o grupo tutorial</Link>
            </div>

            <div className="flex justify-center gap-8">
              <a href="https://portais.univasf.edu.br/" target="_blank" rel="noopener noreferrer" className="h-12 w-24 relative opacity-80 hover:opacity-100 transition-opacity block" aria-label="UNIVASF">
                <Image src="/logos/univasf.png" alt="UNIVASF" fill className="object-contain" />
              </a>
              <a href="https://afranio.pe.gov.br/" target="_blank" rel="noopener noreferrer" className="h-14 w-28 relative opacity-80 hover:opacity-100 transition-opacity block" aria-label="Prefeitura de Afrânio">
                <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain" />
              </a>
            </div>

            <div className="text-left md:text-right text-sm text-[var(--text-muted)]">
              <p className="font-semibold text-[var(--afranio-green)]">Afrânio em Boas Mãos</p>
              <p>PET-Saúde · {new Date().getFullYear()}</p>
              <p>Integração ensino-serviço-comunidade</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
