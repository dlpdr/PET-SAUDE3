import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Sobre o PET-Saúde GT 03 | PET-Saúde GT 03',
  description: 'Conheça o Grupo de Trabalho 03 (GT 03) do PET-Saúde — Informação e Saúde Digital, parceria entre a UNIVASF e a Prefeitura Municipal de Afrânio.',
};

export default function Sobre() {
  const contact = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  return (
    <article className="w-full pb-20">
      {/* Cabeçalho institucional */}
      <section className="relative w-full bg-institutional-gradient text-white pt-10 pb-16 md:pt-16 md:pb-20 overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[var(--color-brand-orange)] opacity-20 blur-[130px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[var(--color-brand-yellow)] opacity-10 blur-[130px] pointer-events-none" />
        <div className="max-w-4xl mx-auto px-6 relative z-10">
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-xs font-bold uppercase tracking-wider mb-5">
            <span className="h-2 w-2 rounded-full bg-[var(--color-brand-yellow)]" />
            GT 03 • UNIVASF &amp; Prefeitura de Afrânio
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight mb-4">
            Sobre o PET-Saúde GT 03
          </h1>
          <p className="text-blue-100/90 text-lg max-w-2xl leading-relaxed">
            Integração ensino-serviço-comunidade no eixo de Informação e Saúde Digital, fortalecendo a atenção à saúde no município de Afrânio - PE.
          </p>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-1.5 brand-ribbon" />
      </section>

      <div className="mx-auto max-w-4xl px-6 -mt-8 relative z-20 space-y-8 text-slate-700">
        {/* Dois pilares da parceria */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-100 border-t-4 border-t-[var(--color-brand-orange)] bg-white p-7 shadow-sm">
            <div className="h-12 w-40 relative mb-5">
              <Image src="/logos/petsaude.png" alt="PET-Saúde Informação e Saúde Digital" fill className="object-contain object-left" />
            </div>
            <h2 className="text-lg font-bold text-[var(--color-brand-blue-dark)] mb-2">
              PET-Saúde — Informação e Saúde Digital (GT 03)
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              O Grupo de Trabalho 03 conecta estudantes, monitores e tutores da UNIVASF às práticas de saúde digital, educação em saúde e comunicação científica aplicada ao SUS.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-100 border-t-4 border-t-[var(--color-brand-green)] bg-white p-7 shadow-sm">
            <div className="h-12 w-28 relative mb-5">
              <Image src="/logos/afranio.png" alt="Prefeitura de Afrânio" fill className="object-contain object-left" />
            </div>
            <h2 className="text-lg font-bold text-[var(--color-brand-green-dark)] mb-2">
              Prefeitura Municipal de Afrânio
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              A Secretaria Municipal de Saúde e as Unidades Básicas de Saúde (UBSs) acolhem as ações do GT 03, levando tecnologia, acolhimento e prevenção à população urbana e rural.
            </p>
          </div>
        </div>

        {/* Texto principal */}
        <div className="space-y-6 rounded-2xl border border-slate-100 bg-white p-8 leading-relaxed shadow-sm">
          <p>
            O Programa de Educação pelo Trabalho para a Saúde (PET-Saúde) aproxima a formação acadêmica, os serviços públicos de saúde e a comunidade. Este portal reúne as ações e produções do <strong>PET-Saúde GT 03</strong>, fruto da parceria entre a <strong>Universidade Federal do Vale do São Francisco (UNIVASF)</strong> e a <strong>Prefeitura Municipal de Afrânio</strong>.
          </p>
          <h2 className="text-2xl font-bold text-[var(--color-brand-blue-dark)]">Conhecimento para a comunidade</h2>
          <p>
            O portal tem como objetivo compartilhar ações comunitárias realizadas em Afrânio, cartilhas educativas acessíveis e artigos acadêmicos desenvolvidos pelo grupo. É um espaço aberto para moradores, profissionais de saúde e estudantes acompanharem os resultados do projeto.
          </p>
          <Link
            href="/publicacoes"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[var(--color-brand-blue-dark)] via-[var(--color-brand-blue-royal)] to-[var(--color-brand-green)] px-6 py-3 font-semibold text-white shadow-sm hover:shadow-md transition-all"
          >
            Explorar publicações do GT 03
          </Link>

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h2 className="text-2xl font-bold text-[var(--color-brand-blue-dark)]">Contato e instituições parceiras</h2>
            {contact && (
              <p>
                E-mail institucional: <a className="font-semibold text-[var(--color-brand-blue-royal)] underline" href={`mailto:${contact}`}>{contact}</a>
              </p>
            )}
            <p>
              Consulte os canais institucionais da{' '}
              <a className="font-semibold text-[var(--color-brand-blue-royal)] underline" href="https://portais.univasf.edu.br/" target="_blank" rel="noopener noreferrer">
                UNIVASF
              </a>{' '}
              e da{' '}
              <a className="font-semibold text-[var(--color-brand-green-dark)] underline" href="https://afranio.pe.gov.br/" target="_blank" rel="noopener noreferrer">
                Prefeitura de Afrânio
              </a>.
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
