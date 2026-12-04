"use client";

import { ArrowLeft, Save, Send, Loader2, CheckCircle2, Plus, X, UploadCloud, Eye, PenLine, ImagePlus, Calendar } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import api, { getApiErrorMessage } from "@/lib/api";
import Cookies from "js-cookie";
import PublicationBody from "@/components/PublicationBody";
import ImageCarousel, { type CarouselImageItem } from "@/components/ImageCarousel";

const CATEGORY_LABELS: Record<string, string> = {
  acao: "Ação Comunitária",
  cartilha: "Cartilha Educativa",
  artigo: "Artigo Acadêmico",
};

export default function NovaPublicacao() {
  const router = useRouter();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [texto, setTexto] = useState("");
  const [dataAtividade, setDataAtividade] = useState("");
  const [imagemCapa, setImagemCapa] = useState<{ file: File; preview: string } | null>(null);
  const [imagens, setImagens] = useState<{ file: File; descricao: string; preview: string }[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const MAX_EXTRA_IMAGES = 4; // 1 capa + até 4 imagens extras = limite de 5 do backend

  const insertImageMarker = (imageNumber: number) => {
    const marker = `[[imagem:${imageNumber}]]`;
    const el = textareaRef.current;
    if (!el) {
      setTexto((prev) => (prev ? `${prev}\n\n${marker}\n\n` : `${marker}\n`));
      return;
    }
    const start = el.selectionStart ?? texto.length;
    const end = el.selectionEnd ?? texto.length;
    const before = texto.slice(0, start);
    const after = texto.slice(end);
    const prefix = before && !before.endsWith("\n") ? "\n\n" : "";
    const suffix = after && !after.startsWith("\n") ? "\n\n" : "\n";
    const nextText = `${before}${prefix}${marker}${suffix}${after}`;
    setTexto(nextText);
    setTimeout(() => {
      el.focus();
      const cursorPos = before.length + prefix.length + marker.length + suffix.length;
      el.setSelectionRange(cursorPos, cursorPos);
    }, 0);
  };

  const handleSubmit = async (e: React.FormEvent, status: "rascunho" | "pendente" | "publicado") => {
    e.preventDefault();
    setFeedback(null);

    if (!titulo || !categoria || !texto || !imagemCapa) {
      setFeedback({ type: "error", message: "Por favor, preencha todos os campos obrigatórios e anexe uma imagem de capa." });
      setMode("edit");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("titulo", titulo);
      formData.append("categoria", CATEGORY_LABELS[categoria] || "Artigo Acadêmico");
      formData.append("texto", texto);
      formData.append("status", status);
      if (dataAtividade) {
        formData.append("data_atividade", dataAtividade);
      }
      if (imagemCapa) {
        formData.append("imagem_capa", imagemCapa.file);
      }

      imagens.forEach((imagem, index) => {
        formData.append("novas_imagens", imagem.file);
        formData.append("descricoes_imagens", imagem.descricao || `Imagem ${index + 1}`);
      });

      await api.post("/publications/manage/", formData, {
        headers: {
          "Content-Type": undefined,
        },
      });

      setFeedback({ type: "success", message: "Publicação salva com sucesso! Redirecionando..." });

      setTimeout(() => {
        const role = Cookies.get("user_role") === "admin" ? "admin" : "monitor";
        router.push(`/dashboard/${role}`);
      }, 1500);
    } catch (error: unknown) {
      console.error(error);
      setFeedback({
        type: "error",
        message: getApiErrorMessage(error, "Erro ao salvar publicação."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isAdmin = typeof document !== "undefined" && Cookies.get("user_role") === "admin";
  const categoryLabel = CATEGORY_LABELS[categoria] || "Sem categoria";

  const extraPreviewImages: CarouselImageItem[] = imagens.map((img, idx) => ({
    src: img.preview,
    alt: img.descricao || `Imagem ${idx + 1}`,
    caption: img.descricao || undefined,
  }));

  const allCarouselPreviewImages: CarouselImageItem[] = [
    ...(imagemCapa ? [{ src: imagemCapa.preview, alt: titulo || "Capa da publicação", caption: "Imagem de capa" }] : []),
    ...extraPreviewImages,
  ];

  const formatActivityDate = (isoDate: string) => {
    const [year, month, day] = isoDate.split("-");
    return day && month && year ? `${day}/${month}/${year}` : isoDate;
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <Link href={`/dashboard/${isAdmin ? "admin" : "monitor"}`} className="flex items-center gap-2 text-slate-500 hover:text-slate-800 w-fit transition-colors">
        <ArrowLeft size={18} />
        <span className="text-sm font-medium">Voltar para o Painel</span>
      </Link>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-1 w-full brand-ribbon" />
        <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Detalhes da Publicação</h2>
            <p className="text-sm text-slate-500 mt-1">
              Preencha os dados abaixo para o portal PET-Saúde GT 03. Você pode inserir fotos no meio do texto e pré-visualizar antes de enviar.
            </p>
          </div>

          {/* Toggle Editar / Pré-visualizar */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setMode("edit")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                mode === "edit" ? "bg-white text-[var(--color-brand-blue-dark)] shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <PenLine size={16} /> Editar
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
                mode === "preview" ? "bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Eye size={16} /> Pré-visualizar
            </button>
          </div>
        </div>

        <div className="p-6 md:p-8">
          {feedback && (
            <div className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${feedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
              {feedback.type === "success" && <CheckCircle2 size={20} />}
              <span className="font-medium text-sm">{feedback.message}</span>
            </div>
          )}

          {mode === "preview" ? (
            <div className="flex flex-col gap-6">
              <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-sm">
                {/* Banner de capa na pré-visualização */}
                <div className="relative h-64 sm:h-80 w-full flex items-end overflow-hidden bg-slate-900">
                  {imagemCapa ? (
                    <div
                      className="absolute inset-0 bg-cover bg-center"
                      style={{ backgroundImage: `url(${imagemCapa.preview})` }}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-institutional-gradient opacity-90" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/55 to-transparent" />
                  <div className="relative z-10 p-6 sm:p-8 w-full">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className="px-3 py-1 bg-[var(--color-brand-green)] text-white text-xs font-bold rounded-full uppercase tracking-wider">
                        {categoryLabel}
                      </span>
                      <span className="px-3 py-1 bg-white/15 backdrop-blur-md border border-white/25 text-white text-xs font-semibold rounded-full">
                        PET-Saúde GT 03
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight mb-3">
                      {titulo || "Título da publicação"}
                    </h1>
                    {dataAtividade && (
                      <p className="text-white/80 text-sm inline-flex items-center gap-2">
                        <Calendar size={15} /> Data da atividade: {formatActivityDate(dataAtividade)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="h-1 w-full brand-ribbon" />

                <div className="p-6 sm:p-8">
                  <PublicationBody text={texto} images={extraPreviewImages} showMissingPlaceholders />
                  {allCarouselPreviewImages.length > 0 && (
                    <ImageCarousel images={allCarouselPreviewImages} title="Galeria de Fotos" />
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-4 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50"
                >
                  <PenLine size={16} /> Voltar para Edição
                </button>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={(e) => handleSubmit(e, "rascunho")}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-medium hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    Salvar Rascunho
                  </button>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={(e) => handleSubmit(e, isAdmin ? "publicado" : "pendente")}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-brand-green)] text-white rounded-xl font-medium hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    {isAdmin ? "Publicar Imediatamente" : "Enviar para Aprovação"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form className="flex flex-col gap-6">
              <div className="flex flex-col md:flex-row gap-6">
                <div className="flex-1 flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700">Título da Publicação *</label>
                  <input
                    type="text"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ex: Ação na UBS do Centro"
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] focus:border-transparent transition-all"
                    required
                  />
                </div>

                <div className="md:w-1/3 flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700">Categoria *</label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] focus:border-transparent transition-all text-slate-700"
                    required
                  >
                    <option value="" disabled>Selecione...</option>
                    <option value="acao">Ação Comunitária</option>
                    <option value="cartilha">Cartilha Educativa</option>
                    <option value="artigo">Artigo Acadêmico</option>
                  </select>
                </div>

                <div className="md:w-1/4 flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700">Data da Atividade</label>
                  <input
                    type="date"
                    value={dataAtividade}
                    onChange={(e) => setDataAtividade(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] focus:border-transparent transition-all text-slate-700"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">Imagem de Capa *</label>
                <p className="text-xs text-slate-500 mb-2">Esta imagem ficará em destaque no topo da publicação (Obrigatória).</p>
                {imagemCapa ? (
                  <div className="flex gap-3 rounded-xl border border-slate-200 p-3 items-center">
                    <Image unoptimized width={96} height={96} src={imagemCapa.preview} alt="Prévia da capa" className="h-24 w-32 rounded-lg object-cover bg-slate-100" />
                    <div className="min-w-0 flex-1 flex flex-col gap-2">
                      <p className="truncate text-xs text-slate-500 font-medium">{imagemCapa.file.name}</p>
                      <p className="text-xs text-[var(--color-brand-blue-light)]">Imagem selecionada para capa</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(imagemCapa.preview);
                        setImagemCapa(null);
                      }}
                      className="self-start rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-slate-300 border-dashed rounded-xl cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <UploadCloud className="w-8 h-8 mb-3 text-slate-400" />
                      <p className="mb-2 text-sm text-slate-500"><span className="font-semibold">Clique para enviar a capa</span> ou arraste e solte</p>
                      <p className="text-xs text-slate-500">PNG, JPG ou WebP</p>
                    </div>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setImagemCapa({ file, preview: URL.createObjectURL(file) });
                      }}
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-slate-700">Conteúdo *</label>
                  {imagens.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-400 mr-1">Inserir no texto:</span>
                      {imagens.map((_, idx) => (
                        <button
                          key={`chip-${idx}`}
                          type="button"
                          onClick={() => insertImageMarker(idx + 1)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] hover:bg-[var(--color-brand-green)]/20 text-xs font-semibold transition-colors"
                        >
                          <ImagePlus size={13} /> Foto {idx + 1}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <textarea
                  ref={textareaRef}
                  rows={10}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  placeholder="Escreva o texto completo da publicação aqui... Você pode clicar em 'Inserir no texto' nas imagens abaixo para colocá-las no meio da matéria."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] focus:border-transparent transition-all resize-y"
                  required
                />
                <p className="text-xs text-slate-400">
                  Dica: use os botões <strong>Inserir no texto</strong> para posicionar marcadores como <code>[[imagem:1]]</code> onde quiser exibir a foto no corpo do texto.
                </p>
              </div>

              {/* Upload de imagens extras (para o corpo do texto e galeria) */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">Fotos da Matéria e Galeria (Opcional, até {MAX_EXTRA_IMAGES})</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {imagens.map((imagem, index) => (
                    <div key={`${imagem.file.name}-${index}`} className="flex gap-3 rounded-xl border border-slate-200 p-3">
                      <Image unoptimized width={96} height={96} src={imagem.preview} alt={`Prévia da imagem ${index + 1}`} className="h-24 w-24 rounded-lg object-cover bg-slate-100 shrink-0" />
                      <div className="min-w-0 flex-1 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[var(--color-brand-blue-dark)]">Foto {index + 1}</span>
                          <button
                            type="button"
                            onClick={() => insertImageMarker(index + 1)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] hover:bg-[var(--color-brand-green)]/20 text-[11px] font-semibold"
                          >
                            <ImagePlus size={12} /> Inserir no texto
                          </button>
                        </div>
                        <input
                          id={`descricao-imagem-${index}`}
                          type="text"
                          value={imagem.descricao}
                          onChange={(e) => setImagens((atuais) => atuais.map((item, itemIndex) => itemIndex === index ? { ...item, descricao: e.target.value } : item))}
                          placeholder={`Legenda / descrição da Foto ${index + 1}`}
                          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          URL.revokeObjectURL(imagem.preview);
                          setImagens((atuais) => atuais.filter((_, itemIndex) => itemIndex !== index));
                        }}
                        aria-label={`Remover imagem ${index + 1}`}
                        className="self-start rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ))}
                </div>
                {imagens.length < MAX_EXTRA_IMAGES && (
                  <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-50">
                    <Plus size={18} />
                    {imagens.length ? "Adicionar mais uma foto" : "Adicionar fotos"}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        const selecionadas = Array.from(e.target.files || []);
                        const vagas = MAX_EXTRA_IMAGES - imagens.length;
                        const novasImagens = selecionadas.slice(0, vagas).map((file) => ({ file, descricao: "", preview: URL.createObjectURL(file) }));
                        setImagens((atuais) => [...atuais, ...novasImagens]);
                        e.currentTarget.value = "";
                      }}
                    />
                  </label>
                )}
                <p className="text-xs text-slate-500">{imagens.length} de {MAX_EXTRA_IMAGES} fotos extras selecionadas (além da capa).</p>
              </div>

              <div className="flex flex-col sm:flex-row justify-between gap-4 mt-6 pt-6 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMode("preview")}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[var(--color-brand-blue-light)]/40 bg-blue-50/50 text-[var(--color-brand-blue-dark)] font-semibold hover:bg-blue-50 transition-colors"
                >
                  <Eye size={18} /> Pré-visualizar Publicação
                </button>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={(e) => handleSubmit(e, "rascunho")}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-medium hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    Salvar Rascunho
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={(e) => handleSubmit(e, isAdmin ? "publicado" : "pendente")}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-brand-green)] text-white rounded-xl font-medium hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    {isAdmin ? "Publicar Imediatamente" : "Enviar para Aprovação"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
