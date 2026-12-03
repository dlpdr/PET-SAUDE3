"use client";

import { motion } from "framer-motion";
import { LayoutDashboard, PlusCircle, LogOut, CheckSquare, Users, Library, ExternalLink, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import BrandLockup from "@/components/BrandLockup";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  
  // Protect routes based on pathname, but use actual user role for the UI
  const requiresAdminRoute = pathname.includes("/dashboard/admin");
  const { user, isLoading: isCheckingAuth } = useRequireAuth(requiresAdminRoute ? "admin" : ["monitor", "admin"]);

  const isAdmin = user?.role === "admin";

  const handleLogout = () => {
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

  if (isCheckingAuth) {
    return <div className="flex min-h-screen items-center justify-center gap-3 text-slate-600"><Loader2 className="animate-spin" /> Verificando acesso...</div>;
  }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col hidden md:flex">
        <div className="h-1 w-full brand-ribbon shrink-0" />
        <div className="h-20 flex items-center px-6 border-b border-slate-100">
          <Link href="/" className="block cursor-pointer hover:opacity-90 transition-opacity" aria-label="Início PET-Saúde GT 03">
            <BrandLockup variant="sidebar" />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto py-6 px-4 flex flex-col gap-2">
          <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            {isAdmin ? "Menu do Admin • GT 03" : "Menu do Monitor • GT 03"}
          </p>
          
          {navItems.map((item) => {
            const isActive = pathname === item.href || (pathname.includes('/revisar') && item.href === '/dashboard/admin');
            return (
              <Link 
                key={item.name} 
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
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

          <div className="my-4 border-t border-slate-100" />
          
          <Link 
            href="/publicacoes"
            className="flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 hover:bg-slate-100 transition-all"
            target="_blank"
          >
            <ExternalLink size={18} />
            <span className="font-medium text-sm">Ver Site Público</span>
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
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 hover:bg-slate-100 transition-all"
          >
            <Users size={18} />
            <span className="font-medium text-sm">Mudar Senha</span>
          </Link>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-600 hover:bg-red-50 hover:text-red-600 transition-all"
          >
            <LogOut size={18} />
            <span className="font-medium text-sm">Sair da Conta</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <header className="h-20 bg-white/80 backdrop-blur-md border-b border-slate-200 flex items-center justify-between px-8 z-10">
          <h1 className="text-xl font-bold text-slate-800">
            {isAdmin ? "Painel Administrativo — GT 03" : "Painel do Monitor — GT 03"}
          </h1>
          
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-slate-900">{isAdmin ? "Admin Oficial" : "Sua Conta"}</p>
              <p className="text-xs text-slate-500">{isAdmin ? "Coordenador • GT 03" : "Monitor • GT 03"}</p>
            </div>
            <div className={`h-10 w-10 rounded-full text-white flex items-center justify-center font-bold shadow-sm ${isAdmin ? "bg-gradient-to-tr from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)]" : "bg-gradient-to-tr from-[var(--color-brand-orange)] to-[var(--color-brand-yellow)] text-slate-900"}`}>
              {isAdmin ? "AD" : "M"}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-8 relative">
           {/* Fundos sutis temáticos */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-brand-blue-light)] opacity-5 blur-[100px] pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-[var(--color-brand-green)] opacity-5 blur-[100px] pointer-events-none" />
          
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-5xl mx-auto h-full"
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
