"use client";

import { motion } from "framer-motion";
import { ArrowRight, BookOpen, HeartPulse, Megaphone, FileText, Calendar, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState, useEffect } from "react";
import api, { getMediaUrl } from "@/lib/api";
import type { PublicationSummary, PaginatedResponse } from "@/lib/types";

export default function Home() {
  const [recentPosts, setRecentPosts] = useState<PublicationSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const res = await api.get<PaginatedResponse<PublicationSummary> | PublicationSummary[]>('/publications/?ordering=-data_publicacao');
        // Pega as 3 mais recentes
        setRecentPosts((Array.isArray(res.data) ? res.data : res.data.results).slice(0, 3));
      } catch (err) {
        console.error("Erro ao buscar publicações recentes:", err);
        setError('Não foi possível carregar os trabalhos recentes. Tente novamente mais tarde.');
      } finally {
        setIsLoading(false);
      }
    };
    fetchPosts();
  }, []);

  const formatDate = (isoStr: string | null) => {
    if (!isoStr) return "Sem data";
    return new Date(isoStr).toLocaleDateString('pt-BR');
  };

  const getDefaultImage = (categoria: string) => {
    void categoria;
    return "/images/atividade-fallback.svg";
  };

  return (
    <div id="inicio" className="flex flex-col items-center justify-center w-full overflow-hidden">
      
      {/* Hero Section */}
      <section className="relative w-full max-w-6xl mx-auto px-6 pt-16 md:pt-20 pb-20 flex flex-col items-center text-center">
        {/* Background glow specific to Hero */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[80%] h-[80%] bg-gradient-to-tr from-blue-100/40 via-transparent to-orange-50/40 blur-3xl -z-10 rounded-full" />

        <motion.div 
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white border border-slate-200 text-[var(--color-brand-blue-dark)] text-sm font-semibold mb-8 shadow-sm hover:shadow-md hover:border-blue-200 transition-all cursor-default"
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-blue-500"></span>
          </span>
          Grupo Tutorial · Ensino, serviço e comunidade
        </motion.div>

        <motion.h1 
          className="text-5xl md:text-7xl font-extrabold tracking-tight text-slate-900 mb-6 max-w-4xl leading-tight"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          Saúde construída com <br className="hidden md:block"/>
          <span className="text-gradient drop-shadow-sm">Afrânio</span>
        </motion.h1>

        <motion.p 
          className="text-lg md:text-xl text-slate-600 mb-10 max-w-2xl font-medium leading-relaxed"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
        >
          Um diário vivo das ações, encontros e aprendizados construídos pelo PET-Saúde junto às comunidades de Afrânio, no Sertão do São Francisco.
        </motion.p>

        <motion.div 
          className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
        >
          <Link href="/publicacoes" className="group relative inline-flex items-center justify-center gap-2 px-8 py-4 bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-blue-light)] text-white rounded-full font-semibold text-lg overflow-hidden transition-all hover:shadow-[0_0_40px_rgba(74,144,226,0.4)] active:scale-95 w-full sm:w-auto">
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-in-out" />
            <span className="relative z-10 flex items-center gap-2">
              Explorar o Acervo
              <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </span>
          </Link>
        </motion.div>
      </section>

      {/* Partners Strip */}
      <section className="w-full border-y border-slate-100 bg-white/50 backdrop-blur-sm py-10" id="parceiros">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-center text-xs font-semibold text-slate-400 mb-6 uppercase tracking-widest">Realização e Parcerias Oficiais</p>
          <div className="flex flex-wrap justify-center items-center gap-16 md:gap-32">
            <a href="https://portais.univasf.edu.br/" target="_blank" rel="noopener noreferrer">
              <motion.div whileHover={{ scale: 1.05 }} className="relative h-14 w-40">
                <Image src="/logos/univasf.png" alt="UNIVASF" fill className="object-contain hover:opacity-80 transition-all" />
              </motion.div>
            </a>
            <a href="#" target="_blank" rel="noopener noreferrer">
              <motion.div whileHover={{ scale: 1.05 }} className="relative h-16 w-48">
                <Image src="/logos/petsaude.png" alt="PET Saúde" fill className="object-contain hover:opacity-80 transition-all" />
              </motion.div>
            </a>
            <a href="https://afranio.pe.gov.br/" target="_blank" rel="noopener noreferrer">
              <motion.div whileHover={{ scale: 1.05 }} className="relative h-16 w-40">
                <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain hover:opacity-80 transition-all" />
              </motion.div>
            </a>
          </div>
        </div>
      </section>

      {/* Latest Publications Vitrine */}
      <section className="w-full max-w-6xl mx-auto px-6 py-20 scroll-mt-24" id="acervo">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <h2 className="text-3xl font-bold text-slate-900 mb-2">A vida do projeto no território</h2>
            <p className="text-slate-600">Relatos de atividades, encontros e materiais produzidos pelo grupo.</p>
          </div>
          <Link href="/publicacoes" className="text-[var(--color-brand-orange)] font-medium flex items-center gap-2 hover:gap-3 transition-all">
            Ver todo o acervo <ArrowRight size={18} />
          </Link>
        </div>

        {error ? <p role="alert" className="py-8 text-center text-slate-600">{error}</p> : isLoading ? (
          <div className="flex justify-center items-center py-20">
            <Loader2 className="animate-spin text-[var(--color-brand-blue-light)]" size={48} />
          </div>
        ) : recentPosts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500">
            <p className="text-lg font-medium">Em breve novidades!</p>
            <p className="text-sm">Nenhuma publicação encontrada no momento.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {recentPosts.map((post, index) => (
              <motion.div 
                key={post.id}
                className="group bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm hover:shadow-[0_20px_40px_rgba(0,0,0,0.06)] transition-all duration-500 hover:-translate-y-2 flex flex-col"
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1, duration: 0.6, ease: "easeOut" }}
              >
                <Link href={`/publicacoes/${post.id}`} className="block relative h-56 w-full overflow-hidden bg-slate-100">
                  <div 
                    className="absolute inset-0 bg-cover bg-center group-hover:scale-110 transition-transform duration-700 ease-in-out" 
                    style={{ backgroundImage: `url(${(post.imagem_capa ? getMediaUrl(post.imagem_capa) : null) || (post.imagens?.[0]?.imagem ? getMediaUrl(post.imagens[0].imagem) : null) || getDefaultImage(post.categoria)})` }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="absolute bottom-4 left-5">
                    <span className="px-4 py-1.5 bg-white/90 backdrop-blur-md text-[var(--color-brand-blue-dark)] text-xs font-bold rounded-full shadow-sm">
                      {post.categoria}
                    </span>
                  </div>
                </Link>
                <div className="p-8 flex flex-col flex-grow relative bg-white">
                  <div className="flex items-center gap-2 text-slate-400 text-sm mb-4 font-medium">
                    <Calendar size={15} />
                    <span>{formatDate(post.data_publicacao)}</span>
                  </div>
                  <Link href={`/publicacoes/${post.id}`}>
                    <h3 className="text-xl font-bold text-slate-900 mb-3 group-hover:text-[var(--color-brand-blue-light)] transition-colors line-clamp-2 leading-tight">
                      {post.titulo}
                    </h3>
                  </Link>
                  <p className="text-slate-500 text-sm line-clamp-3 mb-8 flex-grow leading-relaxed">
                    {post.texto.length > 150 ? post.texto.substring(0, 150) + "..." : post.texto}
                  </p>
                  <div className="mt-auto pt-4 border-t border-slate-50">
                    <Link href={`/publicacoes/${post.id}`} className="text-[var(--color-brand-blue-dark)] font-semibold text-sm flex items-center gap-1 group-hover:gap-3 transition-all duration-300">
                      Ler artigo completo <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      <section id="territorios" className="w-full bg-[var(--afranio-green-soft)] border-y border-[var(--border-soft)] scroll-mt-28">
        <div className="max-w-6xl mx-auto px-6 py-16 grid gap-8 md:grid-cols-[0.8fr_1.2fr] md:items-center">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[var(--afranio-green)]">Sertão do São Francisco</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-extrabold text-[var(--text-strong)]">Saúde feita com cada comunidade</h2>
          </div>
          <div>
            <p className="text-lg leading-relaxed text-[var(--text-muted)]">As atividades acontecem na sede de Afrânio e em seus distritos e comunidades, aproximando universidade, serviços de saúde e moradores.</p>
            <div className="mt-5 flex flex-wrap gap-2" aria-label="Territórios de atuação">
              {["Afrânio · sede", "Caboclo", "Arizona", "Barra das Melâncias", "Cachoeira do Roberto", "Extrema", "Poção de Afrânio"].map((territorio) => <span key={territorio} className="rounded-full border border-[var(--border-soft)] bg-white px-3 py-1.5 text-sm font-medium text-[var(--text-muted)]">{territorio}</span>)}
            </div>
          </div>
        </div>
      </section>

      {/* Tipos de Conteúdo (Bento Grid) */}
      <section className="w-full max-w-6xl mx-auto px-6 pt-20 pb-24 scroll-mt-32" id="sobre">
        <div className="mb-12 text-center md:text-left">
          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-3 tracking-tight">O que você encontra aqui?</h2>
          <p className="text-lg text-slate-600 font-medium">Nossa plataforma organiza e centraliza todo o conhecimento gerado.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1 */}
          <motion.div 
            className="md:col-span-2 glass-card p-10 flex flex-col justify-between group overflow-hidden relative border-t border-l border-white/80 cursor-default"
            whileHover={{ y: -6, scale: 1.01 }}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ type: "spring", stiffness: 300, damping: 20 }}
          >
            <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:opacity-10 transition-all duration-700 group-hover:scale-110 group-hover:rotate-6">
              <HeartPulse size={160} className="text-[var(--color-brand-blue-light)] transform -rotate-12" />
            </div>
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100 shadow-inner flex items-center justify-center text-[var(--color-brand-blue-light)] mb-10 group-hover:scale-110 transition-transform duration-500">
              <Megaphone size={28} />
            </div>
            <div className="relative z-10">
              <h3 className="text-3xl font-extrabold text-[var(--color-brand-blue-dark)] mb-4 tracking-tight">Ações Comunitárias</h3>
              <p className="text-slate-600 max-w-lg text-lg leading-relaxed font-medium">
                Acompanhe o cronograma, fotos e resultados das nossas intervenções diretas nos bairros e na zona rural de Afrânio, levando saúde digital na prática.
              </p>
            </div>
          </motion.div>

          {/* Card 2 */}
          <motion.div 
            className="glass-card p-10 flex flex-col justify-between group bg-gradient-to-br from-[var(--color-brand-green)] to-[#007b39] text-white overflow-hidden relative shadow-[0_10px_40px_rgba(0,158,73,0.2)] border-t border-l border-white/20 cursor-default"
            whileHover={{ y: -6, scale: 1.02 }}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1, type: "spring", stiffness: 300, damping: 20 }}
          >
            <div className="absolute -bottom-10 -right-10 opacity-10 group-hover:opacity-20 transition-all duration-700 group-hover:scale-110">
              <BookOpen size={180} />
            </div>
            <div className="h-14 w-14 rounded-2xl bg-white/20 backdrop-blur-md shadow-inner flex items-center justify-center text-white mb-10 group-hover:scale-110 transition-transform duration-500">
              <BookOpen size={28} />
            </div>
            <div className="relative z-10">
              <h3 className="text-2xl font-extrabold mb-4 tracking-tight">Cartilhas Educativas</h3>
              <p className="text-emerald-50 text-base font-medium leading-relaxed">
                Materiais didáticos ilustrados, prontos para download, focados em conscientização.
              </p>
            </div>
          </motion.div>

          {/* Card 3 */}
          <motion.div 
            className="glass-card p-10 flex flex-col justify-between group overflow-hidden relative border-t border-l border-white/80 cursor-default"
            whileHover={{ y: -6, scale: 1.02 }}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2, type: "spring", stiffness: 300, damping: 20 }}
          >
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-orange-50 to-orange-100 shadow-inner flex items-center justify-center text-[var(--color-brand-orange)] mb-10 group-hover:scale-110 transition-transform duration-500">
              <FileText size={28} />
            </div>
            <div className="relative z-10">
              <h3 className="text-2xl font-extrabold text-slate-900 mb-4 tracking-tight">Produção Científica</h3>
              <p className="text-slate-600 text-base font-medium leading-relaxed">
                Artigos, resumos e pesquisas desenvolvidas pelos monitores e preceptores do projeto.
              </p>
            </div>
          </motion.div>

          {/* Card 4 */}
          <motion.div 
            className="md:col-span-2 glass-card p-8 flex flex-col justify-between group bg-slate-900 text-white relative overflow-hidden"
            whileHover={{ y: -5 }}
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 }}
          >
            <div className="h-12 w-12 rounded-xl bg-slate-800 flex items-center justify-center text-white mb-8">
              <ArrowRight size={24} />
            </div>
            <div>
              <h3 className="text-2xl font-bold mb-3">Área do Monitor</h3>
              <p className="text-slate-400 max-w-md">
                Plataforma interna para criação, revisão e aprovação de novas publicações. Os monitores enviam os rascunhos e os coordenadores aprovam direto pelo sistema.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

    </div>
  );
}
