"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { LogOut, LayoutDashboard } from "lucide-react";

function subscribe(onChange: () => void) {
  window.addEventListener('focus', onChange);
  window.addEventListener('auth-change', onChange);
  return () => {
    window.removeEventListener('focus', onChange);
    window.removeEventListener('auth-change', onChange);
  };
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();
  const role = useSyncExternalStore(subscribe, () => Cookies.get('access_token') ? Cookies.get('user_role') || null : null, () => null);

  const handleLogout = () => {
    Cookies.remove("access_token");
    Cookies.remove("refresh_token");
    Cookies.remove("user_role");
    window.dispatchEvent(new Event('auth-change'));
    router.push('/');
    router.refresh();
  };

  const dashboardLink = role === "admin" ? "/dashboard/admin" : role === "monitor" ? "/dashboard/monitor" : "/publicacoes";

  return (
    <nav aria-label="Navegação principal" className="max-w-6xl mx-auto glass rounded-2xl px-5 py-3 flex flex-wrap gap-4 items-center justify-between print:hidden">
      <div className="flex items-center gap-3">
        <Link href="/" className="h-11 w-14 relative block shrink-0" aria-label="Início PET-Saúde">
          <Image src="/logos/afranio.png" alt="Brasão de Afrânio" fill className="object-contain" />
        </Link>
        <span className="h-9 w-px bg-[var(--border-soft)]" aria-hidden="true" />
        <Link href="/" className="h-9 w-28 relative block" aria-label="PET-Saúde">
          <Image src="/logos/petsaude.png" alt="PET-Saúde" fill className="object-contain object-left" />
        </Link>
      </div>

      <button type="button" aria-expanded={menuOpen} aria-controls="public-navigation" onClick={() => setMenuOpen(value => !value)} className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-[var(--color-brand-blue-dark)] font-medium hover:bg-slate-100 transition-colors md:hidden">{menuOpen ? 'Fechar menu' : 'Menu'}</button>
      <div id="public-navigation" onClick={() => setMenuOpen(false)} className={`${menuOpen ? 'flex' : 'hidden'} order-last w-full flex-col md:flex-row md:order-none md:w-auto md:flex items-center gap-2 md:gap-6 text-sm font-semibold text-[var(--text-strong)] bg-white md:bg-transparent p-4 md:p-0 rounded-2xl md:rounded-none border md:border-none border-slate-100`}>
        <Link href="/" className="w-full md:w-auto text-center hover:text-[var(--afranio-green)] py-2 md:py-0">Início</Link>
        <Link href="/publicacoes" className="w-full md:w-auto text-center hover:text-[var(--afranio-green)] py-2 md:py-0">Atividades</Link>
        <Link href="/#territorios" className="w-full md:w-auto text-center hover:text-[var(--afranio-green)] py-2 md:py-0">Territórios</Link>
        <Link href="/sobre" className="w-full md:w-auto text-center hover:text-[var(--afranio-green)] py-2 md:py-0">Sobre o GT</Link>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        {role ? <>
          <Link href={dashboardLink} className="flex items-center gap-2 text-sm font-semibold bg-white text-[var(--color-brand-blue-dark)] px-5 py-2.5 rounded-full hover:bg-[var(--color-brand-blue-dark)] hover:text-white border border-slate-200 transition-colors shadow-sm"><LayoutDashboard size={16} /> Painel</Link>
          <button onClick={handleLogout} className="flex items-center gap-2 text-sm font-semibold text-red-600 hover:text-white transition-colors bg-white hover:bg-red-600 px-5 py-2.5 rounded-full border border-red-100"><LogOut size={16} /> Sair</button>
        </> : <>
          <Link href="/login" className="text-sm font-semibold text-[var(--color-brand-blue-dark)] hover:text-[var(--afranio-green)] px-4 py-2 rounded-full">Entrar</Link>
          <Link href="/register" className="text-sm font-semibold bg-[var(--afranio-green)] text-white px-6 py-2.5 rounded-full hover:bg-[var(--afranio-green-hover)] transition-colors">Cadastrar</Link>
        </>}
      </div>
    </nav>
  );
}
