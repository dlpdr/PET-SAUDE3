"use client";

import { ArrowLeft, UploadCloud, Save, Send, Loader2, CheckCircle2, AlertCircle, Eye, PenLine, ImagePlus, Calendar } from "lucide-react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useRef, useState, useEffect } from "react";
import api, { getApiErrorMessage, getMediaUrl } from "@/lib/api";
import Image from "next/image";
import type { PublicationImage } from "@/lib/types";
import PublicationBody from "@/components/PublicationBody";
import ImageCarousel, { type CarouselImageItem } from "@/components/ImageCarousel";

const CATEGORY_LABELS: Record<string, string> = {
  acao: "Ação Comunitária",
  cartilha: "Cartilha Educativa",
  artigo: "Artigo Acadêmico",
};

export default function EditarPublicacao() {
  const router = useRouter();
  const params = useParams();
  const id = params.id;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [texto, setTexto] = useState("");
  const [dataAtividade, setDataAtividade] = useState("");
  const [imagens, setImagens] = useState<{ file: File; preview: string; descricao: string }[]>([]);
  const [existingImages, setExistingImages] = useState<PublicationImage[]>([]);
  const [statusAtual, setStatusAtual] = useState("");
  const [motivoRejeicao, setMotivoRejeicao] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const res = await api.get(`/publications/manage/${id}/`);
        const post = res.data;
        setExistingImages(post.imagens || []);
        setTitulo(post.titulo);
        const catMap: Record<string, string> = {
          "Ação Comunitária": "acao",
          "Cartilha Educativa": "cartilha",
          "Artigo Acadêmico": "artigo",
        };
        setCategoria(catMap[post.categoria] || "");
        setTexto(post.texto);
        setStatusAtual(post.status);
        setMotivoRejeicao(post.motivo_rejeicao || "");
        if (post.data_atividade) {
          setDataAtividade(post.data_atividade);
        }
      } catch (err: unknown) {
        console.error(err);
        setFeedback({ type: "error", message: "Erro ao carregar a publicação. Verifique se ela existe e se você tem permissão." });
      } finally {
        setIsLoading(false);
      }
    };
    if (id) fetchPost();
  }, [id]);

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

  const handleSubmit = async (e: React.FormEvent, novoStatus: "rascunho" | "pendente") => {
    e.preventDefault();
    setFeedback(null);

    if (existingImages.length + imagens.length > 5) {
      setFeedback({ type: "error", message: "O limite é de cinco imagens, incluindo as já anexadas." });
      setMode("edit");
      return;
    }

    if (!titulo || !categoria || !texto) {
      setFeedback({ type: "error", message: "Por favor, preencha todos os campos obrigatórios." });
      setMode("edit");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("titulo", titulo);
      formData.append("categoria", CATEGORY_LABELS[categoria] || "Artigo Acadêmico");
      formData.append("texto", texto);
      formData.append("status", novoStatus);
      formData.append("data_atividade", dataAtividade);

      imagens.forEach((img) => {
        formData.append("novas_imagens", img.file);
        formData.append("descricoes_imagens", img.descricao || "Imagem anexada");
      });

      await api.patch(`/publications/manage/${id}/`, formData, {
        headers: {
          "Content-Type": undefined,
        },
      });

      setFeedback({ type: "success", message: "Publicação atualizada com sucesso! Redirecionando..." });

      setTimeout(() => {
        router.push("/dashboard/monitor");
      }, 1500);
    } catch (error: unknown) {
      console.error(error);
      setFeedback({
        type: "error",
        message: getApiErrorMessage(error, "Erro ao atualizar a publicação. Verifique os dados e tente novamente."),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-slate-400" size={32} />
      </div>
    );
  }

  const coverSrc = existingImages[0] ? getMediaUrl(existingImages[0].imagem) : null;
  const existingExtraImages: CarouselImageItem[] = existingImages
    .slice(1)
    .map((img, idx): CarouselImageItem | null => {
      const src = getMediaUrl(img.imagem);
      if (!src) return null;
      return { src, alt: img.descricao_acessivel || `Foto ${idx + 1}`, caption: img.descricao_acessivel || undefined };
    })
    .filter((item): item is CarouselImageItem => item !== null);

  const newExtraImages: CarouselImageItem[] = imagens.map((img, idx) => ({
    src: img.preview,
    alt: img.descricao || `Foto ${existingExtraImages.length + idx + 1}`,
    caption: img.descricao || undefined,
  }));

  const allExtraImages = [...existingExtraImages, ...newExtraImages];
  const allCarouselImages: CarouselImageItem[] = [
    ...(coverSrc ? [{ src: coverSrc, alt: titulo || "Capa", caption: "Imagem de capa" }] : []),
    ...allExtraImages,
  ];
  const remainingSlots = Math.max(0, 5 - existingImages.length - imagens.length);
  const categoryLabel = CATEGORY_LABELS[categoria] || "Sem categoria";

  return (
    <div className="flex flex-col gap-6 pb-12">
      <Link href="/dashboard/monitor" className="flex items-center gap-2 text-slate-500 hover:text-slate-800 w-fit transition-colors">
        <ArrowLeft size={18} />
        <span className="text-sm font-medium">Voltar para o Painel</span>
      </Link>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-1 w-full brand-ribbon" />
        <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Editar Publicação</h2>
            <p className="text-sm text-slate-500 mt-1">Edite o conteúdo, insira fotos no meio do texto e pré-visualize antes de reenviar.</p>
          </div>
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

        {statusAtual === "rejeitado" && motivoRejeicao && (
          <div className="mx-6 md:mx-8 mt-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
            <AlertCircle size={20} className="text-red-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-red-800 text-sm">Publicação rejeitada pelo Administrador</p>
              <p className="text-red-600 text-sm mt-1">{motivoRejeicao}</p>
              <p className="text-red-500 text-xs mt-2">Corrija os pontos acima e envie para aprovação novamente.</p>
            </div>
          </div>
        )}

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
                <div className="relative h-64 sm:h-80 w-full flex items-end overflow-hidden bg-slate-900">
                  {coverSrc ? (
                    <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${coverSrc})` }} />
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
                    <h1 className="text-2xl sm:text-4xl font-bold text-white leading-tight mb-3">{titulo || "Sem título"}</h1>
                    {dataAtividade && (
                      <p className="text-white/80 text-sm inline-flex items-center gap-2">
                        <Calendar size={15} /> Data da atividade: {dataAtividade.split("-").reverse().join("/")}
                      </p>
                    )}
                  </div>
                </div>
                <div className="h-1 w-full brand-ribbon" />
                <div className="p-6 sm:p-8">
                  <PublicationBody text={texto} images={allExtraImages} showMissingPlaceholders />
                  {allCarouselImages.length > 0 && <ImageCarousel images={allCarouselImages} title="Galeria de Fotos" />}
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
                    onClick={(e) => handleSubmit(e, "pendente")}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-brand-green)] text-white rounded-xl font-medium hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    Enviar para Aprovação
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form className="flex flex-col gap-6">
              {existingImages.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-3">Imagens já anexadas ({existingImages.length})</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {existingImages.map((image, idx) => {
                      const src = getMediaUrl(image.imagem);
                      return src ? (
                        <figure key={image.id} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
                          <Image unoptimized src={src} width={400} height={240} alt={image.descricao_acessivel} className="h-36 w-full object-cover" />
                          <figcaption className="p-3 flex items-center justify-between gap-2 text-xs text-slate-600">
                            <span className="truncate font-medium">
                              {idx === 0 ? "Capa" : `Foto ${idx}`} • {image.descricao_acessivel}
                            </span>
                            {idx > 0 && (
                              <button
                                type="button"
                                onClick={() => insertImageMarker(idx)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] hover:bg-[var(--color-brand-green)]/20 font-semibold shrink-0"
                              >
                                <ImagePlus size={12} /> Inserir no texto
                              </button>
                            )}
                          </figcaption>
                        </figure>
                      ) : null;
                    })}
                  </div>
                </div>
              )}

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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-sm font-semibold text-slate-700">Conteúdo *</label>
                  {allExtraImages.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-slate-400 mr-1">Inserir no texto:</span>
                      {allExtraImages.map((_, idx) => (
                        <button
                          key={`chip-edit-${idx}`}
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
                  placeholder="Escreva o texto completo da publicação aqui..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] focus:border-transparent transition-all resize-y"
                  required
                />
              </div>

              {/* Upload de novas imagens */}
              {remainingSlots > 0 && (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-semibold text-slate-700">
                    Adicionar Novas Fotos ({remainingSlots} vaga{remainingSlots > 1 ? "s" : ""} restante{remainingSlots > 1 ? "s" : ""})
                  </label>
                  <label className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center hover:bg-slate-50 transition-colors cursor-pointer relative block">
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={(e) => {
                        if (e.target.files) {
                          const selected = Array.from(e.target.files).slice(0, remainingSlots);
                          const mapped = selected.map((file) => ({ file, preview: URL.createObjectURL(file), descricao: "" }));
                          setImagens((prev) => [...prev, ...mapped]);
                          e.currentTarget.value = "";
                        }
                      }}
                      className="sr-only"
                    />
                    <UploadCloud size={28} className="mx-auto text-slate-400 mb-2" />
                    <p className="text-sm font-medium text-slate-600">Clique para adicionar novas fotos</p>
                  </label>
                </div>
              )}

              {imagens.length > 0 && (
                <div className="flex flex-col gap-3">
                  {imagens.map((img, index) => {
                    const photoNumber = existingExtraImages.length + index + 1;
                    return (
                      <div key={`${img.file.name}-${index}`} className="flex flex-col sm:flex-row gap-3 items-start sm:items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <Image unoptimized width={64} height={64} src={img.preview} alt={`Foto ${photoNumber}`} className="h-16 w-16 rounded-lg object-cover shrink-0" />
                        <div className="flex-1 w-full flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--color-brand-blue-dark)]">Nova Foto {photoNumber}</span>
                            <button
                              type="button"
                              onClick={() => insertImageMarker(photoNumber)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] text-xs font-semibold"
                            >
                              <ImagePlus size={12} /> Inserir no texto
                            </button>
                          </div>
                          <input
                            type="text"
                            placeholder="Descreva esta imagem..."
                            value={img.descricao}
                            onChange={(e) =>
                              setImagens((prev) => prev.map((item, i) => (i === index ? { ...item, descricao: e.target.value } : item)))
                            }
                            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(img.preview);
                            setImagens((prev) => prev.filter((_, i) => i !== index));
                          }}
                          className="text-red-500 hover:text-red-700 p-2 text-sm font-medium"
                        >
                          Remover
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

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
                    onClick={(e) => handleSubmit(e, "pendente")}
                    className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-brand-green)] text-white rounded-xl font-medium hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                    Enviar para Aprovação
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
