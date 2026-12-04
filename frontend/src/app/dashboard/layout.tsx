"use client";

import { motion } from "framer-motion";
import { LayoutDashboard, PlusCircle, LogOut, CheckSquare, Users, Library, ExternalLink, Loader2, Menu, X, Home } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Cookies from "js-cookie";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import { getMediaUrl } from "@/lib/api";
import BrandLockup from "@/components/BrandLockup";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Protect routes based on pathname, but use actual user role for the UI
  const requiresAdminRoute = pathname.includes("/dashboard/admin");
  const { user, isLoading: isCheckingAuth } = useRequireAuth(requiresAdminRoute ? "admin" : ["monitor", "admin"]);

  const isAdmin = user?.role === "admin";
  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(" ").trim() ||
    user?.username ||
    (isAdmin ? "Admin Oficial" : "Sua Conta");
  const initials =
    [user?.first_name?.[0], user?.last_name?.[0]].filter(Boolean).join("").toUpperCase() ||
    user?.username?.slice(0, 2).toUpperCase() ||
    (isAdmin ? "AD" : "M");

  const handleLogout = () => {
    setMobileMenuOpen(false);
    Cookies.remove("access_token");
    Cookies.remove("refresh_token");
    Cookies.remove("user_role");
    window.dispatchEvent(new Event('auth-change'));
    router.push('/');
    router.refresh();
  };

  const monitorNavItems = [
    { name: "Visão Geral", href: "/dashboard/monitor", icon: LayoutDashboard },
    { name: "Nova Publicação", href: "/dashboard/monitor/nova-publicacao", icon: PlusCircle },
  ];

  const adminNavItems = [
    { name: "Fila de Aprovação", href: "/dashboard/admin", icon: CheckSquare },
    { name: "Gerenciar Monitores", href: "/dashboard/admin/monitores", icon: Users },
    { name: "Nova Publicação", href: "/dashboard/monitor/nova-publicacao", icon: PlusCircle },
    { name: "Acervo Completo", href: "/publicacoes", icon: Library },
  ];

  const navItems = isAdmin ? adminNavItems : monitorNavItems;

  const renderSidebarBody = (onNavigate?: () => void) => (
    <>
      <div className="flex-1 overflow-y-auto py-5 px-4 flex flex-col gap-1.5">
        <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
          {isAdmin ? "Menu do Admin • GT 03" : "Menu do Monitor • GT 03"}
        </p>

        {navItems.map((item) => {
          const isActive = pathname === item.href || (pathname.includes('/revisar') && item.href === '/dashboard/admin');
          return (
            <Link
              key={item.name}
              href={item.href}
              onClick={onNavigate}
              className={`min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all ${
                isActive
                  ? "bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white shadow-md"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <item.icon size={18} />
              <span className="font-medium text-sm">{item.name}</span>
            </Link>
          );
        })}

        <div className="my-3 border-t border-slate-100" />

        <Link
          href="/"
          onClick={onNavigate}
          className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 transition-all"
        >
          <Home size={18} />
          <span className="font-medium text-sm">Início do Portal</span>
        </Link>

        <Link
          href="/publicacoes"
          onClick={onNavigate}
          className="min-h-[44px] flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 transition-all"
        >
          <ExternalLink size={18} />
          <span className="font-medium text-sm">Ver Acervo Público</span>
        </Link>
      </div>

      <div className="p-4 border-t border-slate-100 flex flex-col gap-1">
        <div className="px-3 py-2 mb-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-2.5">
          <div className="h-7 w-16 relative shrink-0">
            <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain object-left" />
          </div>
          <span className="text-[11px] font-medium text-slate-500 leading-tight">Parceria Prefeitura de Afrânio</span>
        </div>
        <Link
          href="/perfil"
          onClick={onNavigate}
          className="min-h-[44px] w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 transition-all"
        >
          <Users size={18} />
          <span className="font-medium text-sm">Meu Perfil</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="min-h-[44px] w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-slate-600 hover:bg-red-50 hover:text-red-600 transition-all"
        >
          <LogOut size={18} />
          <span className="font-medium text-sm">Sair da Conta</span>
        </button>
      </div>
    </>
  );

  if (isCheckingAuth) {
    return <div className="flex min-h-screen items-center justify-center gap-3 text-slate-600"><Loader2 className="animate-spin" /> Verificando acesso...</div>;
  }

  return (
    <div className="flex min-h-dvh md:h-screen bg-slate-50 md:overflow-hidden pt-1">
      {/* Faixa institucional fixa no topo */}
      <div className="fixed top-0 left-0 right-0 h-1 z-[60] brand-ribbon print:hidden" />

      {/* Sidebar Desktop */}
      <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col shrink-0">
        <div className="h-20 flex items-center px-6 border-b border-slate-100 shrink-0">
          <Link href="/" className="block cursor-pointer hover:opacity-90 transition-opacity" aria-label="Início PET-Saúde GT 03">
            <BrandLockup variant="sidebar" />
          </Link>
        </div>
        {renderSidebarBody()}
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div id="dashboard-mobile-drawer" className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside aria-label="Menu do painel" className="relative z-10 w-72 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col pt-1">
            <div className="h-16 flex items-center justify-between px-4 border-b border-slate-100 shrink-0">
              <Link href="/" onClick={() => setMobileMenuOpen(false)} className="block" aria-label="Início PET-Saúde GT 03">
                <BrandLockup variant="sidebar" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu do painel"
                className="inline-flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>
            {renderSidebarBody(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-hidden">
        {/* Top Header */}
        <header className="sticky top-1 md:static h-16 md:h-20 bg-white/90 backdrop-blur-md border-b border-slate-200 flex items-center justify-between gap-3 px-4 md:px-8 z-20 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-controls="dashboard-mobile-drawer"
              aria-label="Abrir menu do painel"
              className="md:hidden inline-flex items-center justify-center h-10 w-10 rounded-xl border border-slate-200 text-[var(--color-brand-blue-dark)] hover:bg-slate-100 shrink-0"
            >
              <Menu size={20} />
            </button>
            <h1 className="text-base sm:text-xl font-bold text-slate-800 truncate">
              {isAdmin ? "Painel Administrativo — GT 03" : "Painel do Monitor — GT 03"}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-900">{displayName}</p>
              <p className="text-xs text-slate-500">{isAdmin ? "Coordenador • GT 03" : "Monitor • GT 03"}</p>
            </div>
            {getMediaUrl(user?.foto_perfil) ? (
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-full overflow-hidden relative border-2 border-[var(--color-brand-green)]/40 shadow-sm shrink-0">
                <Image unoptimized src={getMediaUrl(user?.foto_perfil) || ""} alt={displayName} fill className="object-cover" />
              </div>
            ) : (
              <div className={`h-9 w-9 sm:h-10 sm:w-10 rounded-full flex items-center justify-center font-bold shadow-sm ${isAdmin ? "bg-gradient-to-tr from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white" : "bg-gradient-to-tr from-[var(--color-brand-orange)] to-[var(--color-brand-yellow)] text-slate-900"}`}>
                {initials}
              </div>
            )}
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 md:overflow-y-auto p-4 sm:p-6 md:p-8 relative">
          {/* Fundos sutis temáticos */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-brand-blue-light)] opacity-5 blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-[var(--color-brand-green)] opacity-5 blur-[100px] pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-5xl mx-auto"
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
