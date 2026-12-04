import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Acervo de Publicações | PET-Saúde GT 03',
  description: 'Ações comunitárias, cartilhas educativas e artigos do PET-Saúde GT 03 — UNIVASF e Prefeitura de Afrânio.',
};

export default function Layout({ children }: { children: React.ReactNode }) { return children; }
