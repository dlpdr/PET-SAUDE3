"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { LogOut, LayoutDashboard, Menu, X, KeyRound } from "lucide-react";
import BrandLockup from "@/components/BrandLockup";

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
  const pathname = usePathname();
  const router = useRouter();
  const role = useSyncExternalStore(subscribe, () => Cookies.get('access_token') ? Cookies.get('user_role') || null : null, () => null);

  const handleLogout = () => {
    setMenuOpen(false);
    Cookies.remove("access_token");
    Cookies.remove("refresh_token");
    Cookies.remove("user_role");
    window.dispatchEvent(new Event('auth-change'));
    router.push('/');
    router.refresh();
  };

  const getDashboardLink = () => {
    if (role === "admin") return "/dashboard/admin";
    if (role === "monitor") return "/dashboard/monitor";
    return "/perfil"; // visitante registrado -> Meu Painel
  };

  const dashboardLabel = role === "admin" || role === "monitor" ? "Painel" : "Meu Painel";

  const desktopLinkClass = (active: boolean) =>
    `transition-all ${
      active
        ? "text-[var(--color-brand-green-dark)] font-bold underline decoration-[var(--color-brand-orange)] decoration-2 underline-offset-8"
        : "text-[var(--color-brand-blue-dark)] hover:text-[var(--color-brand-orange)] hover:scale-105 active:scale-95"
    }`;

  const mobileLinkClass = (active: boolean) =>
    `min-h-[44px] flex items-center px-4 rounded-xl text-sm font-semibold transition-colors ${
      active
        ? "bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] font-bold"
        : "text-[var(--color-brand-blue-dark)] hover:bg-slate-100/80"
    }`;

  return (
    <nav aria-label="Navegação principal" className="max-w-6xl mx-auto glass rounded-2xl px-4 sm:px-6 py-2.5 sm:py-3.5 flex flex-col transition-all duration-300 shadow-[0_8px_30px_rgb(22,58,89,0.06)] print:hidden">
      <div className="flex items-center justify-between gap-2 w-full">
        <Link href="/" onClick={() => setMenuOpen(false)} className="block cursor-pointer hover:opacity-90 transition-opacity shrink-0" aria-label="Página inicial do PET-Saúde GT 03">
          <BrandLockup variant="navbar" />
        </Link>

        {/* Links Desktop */}
        <div className="hidden md:flex items-center gap-8 text-sm font-semibold">
          <Link href="/" className={desktopLinkClass(pathname === "/")}>Início</Link>
          <Link href="/publicacoes" className={desktopLinkClass(pathname.startsWith("/publicacoes"))}>Acervo</Link>
          <Link href="/sobre" className={desktopLinkClass(pathname === "/sobre")}>Sobre o GT 03</Link>
        </div>

        {/* Ações Desktop */}
        <div className="hidden md:flex items-center gap-3">
          {role ? (
            <>
              <Link 
                href={getDashboardLink()} 
                className="flex items-center gap-2 text-sm font-semibold bg-white text-[var(--color-brand-blue-dark)] px-5 py-2.5 rounded-full hover:bg-gradient-to-r hover:from-[var(--color-brand-blue-dark)] hover:to-[var(--color-brand-green)] hover:text-white border border-[var(--color-brand-green)]/30 hover:border-transparent transition-all shadow-sm hover:shadow-md active:scale-95"
              >
                <LayoutDashboard size={16} /> {dashboardLabel}
              </Link>
              <button 
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 text-sm font-semibold text-red-500 hover:text-white transition-all bg-white hover:bg-red-500 px-5 py-2.5 rounded-full border border-red-100 hover:border-transparent shadow-sm hover:shadow-md active:scale-95"
              >
                Sair <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-sm font-semibold text-[var(--color-brand-blue-dark)] hover:text-[var(--color-brand-orange)] transition-colors px-4 py-2 rounded-full hover:bg-slate-50">
                Entrar
              </Link>
              <Link href="/register" className="text-sm font-semibold bg-gradient-to-r from-[var(--color-brand-blue-dark)] via-[var(--color-brand-blue-royal)] to-[var(--color-brand-green)] text-white px-6 py-2.5 rounded-full hover:shadow-lg hover:shadow-[var(--color-brand-green)]/25 hover:-translate-y-0.5 active:scale-95 transition-all">
                Cadastrar
              </Link>
            </>
          )}
        </div>

        {/* Botão Hambúrguer Mobile */}
        <button
          type="button"
          aria-expanded={menuOpen}
          aria-controls="public-navigation"
          aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
          onClick={() => setMenuOpen(value => !value)}
          className="md:hidden inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 bg-white/80 text-sm text-[var(--color-brand-blue-dark)] font-semibold hover:bg-slate-100 transition-colors shrink-0"
        >
          {menuOpen ? <X size={18} /> : <Menu size={18} />}
          <span>{menuOpen ? "Fechar" : "Menu"}</span>
        </button>
      </div>

      {/* Menu Retrátil Mobile */}
      {menuOpen && (
        <div id="public-navigation" className="md:hidden mt-3 pt-3 border-t border-slate-200/80 flex flex-col gap-1.5">
          <Link href="/" onClick={() => setMenuOpen(false)} className={mobileLinkClass(pathname === "/")}>Início</Link>
          <Link href="/publicacoes" onClick={() => setMenuOpen(false)} className={mobileLinkClass(pathname.startsWith("/publicacoes"))}>Acervo</Link>
          <Link href="/sobre" onClick={() => setMenuOpen(false)} className={mobileLinkClass(pathname === "/sobre")}>Sobre o GT 03</Link>

          <div className="my-1.5 border-t border-slate-200/80" />

          {role ? (
            <div className="flex flex-col gap-2 pt-1">
              <Link
                href={getDashboardLink()}
                onClick={() => setMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center gap-2 text-sm font-semibold bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white px-4 rounded-xl shadow-sm"
              >
                <LayoutDashboard size={16} /> {role === "admin" || role === "monitor" ? "Acessar Painel" : "Meu Painel"}
              </Link>
              {(role === "admin" || role === "monitor") && (
                <Link
                  href="/perfil"
                  onClick={() => setMenuOpen(false)}
                  className="min-h-[44px] flex items-center justify-center gap-2 text-sm font-semibold text-[var(--color-brand-blue-dark)] bg-white border border-slate-200 px-4 rounded-xl hover:bg-slate-50"
                >
                  <KeyRound size={16} /> Meu Perfil
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="min-h-[44px] flex items-center justify-center gap-2 text-sm font-semibold text-red-600 bg-red-50/80 border border-red-100 px-4 rounded-xl hover:bg-red-100"
              >
                <LogOut size={16} /> Sair da Conta
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center text-sm font-semibold text-[var(--color-brand-blue-dark)] bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Entrar
              </Link>
              <Link
                href="/register"
                onClick={() => setMenuOpen(false)}
                className="min-h-[44px] flex items-center justify-center text-sm font-semibold bg-gradient-to-r from-[var(--color-brand-blue-dark)] via-[var(--color-brand-blue-royal)] to-[var(--color-brand-green)] text-white rounded-xl shadow-sm"
              >
                Cadastrar
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
