"use client";

import { ArrowLeft, UploadCloud, Save, Send, Loader2, CheckCircle2, AlertCircle, Eye, PenLine, Calendar, Trash2, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import api, { getApiErrorMessage, getMediaUrl } from "@/lib/api";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import Cookies from "js-cookie";
import Image from "next/image";
import type { PublicationImage } from "@/lib/types";
import PublicationBody from "@/components/PublicationBody";
import ImageCarousel, { type CarouselImageItem } from "@/components/ImageCarousel";
import RichTextEditor from "@/components/RichTextEditor";
import { PUBLICATION_CATEGORIES, plainTextToEditorHtml, stripHtmlAndMarkers } from "@/lib/publications";

export default function EditarPublicacao() {
  const router = useRouter();
  const params = useParams();
  const id = params.id;

  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [texto, setTexto] = useState("");
  const [dataAtividade, setDataAtividade] = useState("");
  const [newCover, setNewCover] = useState<{ file: File; preview: string } | null>(null);
  const [imagens, setImagens] = useState<{ file: File; preview: string; descricao: string }[]>([]);
  const [existingImages, setExistingImages] = useState<PublicationImage[]>([]);
  const [removedImageIds, setRemovedImageIds] = useState<number[]>([]);
  const [statusAtual, setStatusAtual] = useState("");
  const [motivoRejeicao, setMotivoRejeicao] = useState("");

  const { user: authUser, isLoading: isCheckingAuth } = useRequireAuth(["monitor", "admin"]);
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const isAdmin = authUser
    ? authUser.role === "admin"
    : typeof document !== "undefined" && Cookies.get("user_role") === "admin";
  const dashboardHref = isAdmin ? "/dashboard/admin" : "/dashboard/monitor";

  const showFeedback = (next: { type: "success" | "error"; message: string }) => {
    setFeedback(next);
    setTimeout(() => {
      feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 50);
  };

  useEffect(() => {
    const fetchPost = async () => {
      try {
        const res = await api.get(`/publications/manage/${id}`);
        const post = res.data;
        setExistingImages(post.imagens || []);
        setTitulo(post.titulo || "");
        setCategoria(post.categoria || "");
        setTexto(plainTextToEditorHtml(post.texto || ""));
        setStatusAtual(post.status || "");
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

  const activeExistingImages = existingImages.filter((img) => !removedImageIds.includes(img.id));

  const handleSubmit = async (e: React.FormEvent, novoStatus: string) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFeedback(null);

    const capaDelta = newCover && activeExistingImages.length === 0 ? 1 : 0;
    if (activeExistingImages.length + imagens.length + capaDelta > 5) {
      showFeedback({ type: "error", message: "O limite é de cinco imagens, incluindo a capa e as já anexadas." });
      setMode("edit");
      return;
    }

    if (!titulo.trim() || !categoria || !stripHtmlAndMarkers(texto)) {
      showFeedback({ type: "error", message: "Por favor, preencha todos os campos obrigatórios." });
      setMode("edit");
      return;
    }

    setIsSubmitting(true);
    let redirected = false;
    try {
      const hasFileChanges = Boolean(newCover) || imagens.length > 0;
      if (!hasFileChanges) {
        const payload: Record<string, unknown> = {
          titulo: titulo.trim(),
          categoria,
          texto,
          status: novoStatus,
          data_atividade: dataAtividade || null,
        };
        if (removedImageIds.length > 0) {
          payload.remover_imagens_ids = removedImageIds;
        }
        await api.patch(`/publications/manage/${id}`, payload);
      } else {
        const formData = new FormData();
        formData.append("titulo", titulo.trim());
        formData.append("categoria", categoria);
        formData.append("texto", texto);
        formData.append("status", novoStatus);
        if (dataAtividade) {
          formData.append("data_atividade", dataAtividade);
        }

        if (newCover) {
          formData.append("imagem_capa", newCover.file);
        }

        removedImageIds.forEach((imgId) => {
          formData.append("remover_imagens_ids", String(imgId));
        });

        imagens.forEach((img) => {
          formData.append("novas_imagens", img.file);
          formData.append("descricoes_imagens", img.descricao || "Imagem anexada");
        });

        await api.patch(`/publications/manage/${id}`, formData, {
          headers: {
            "Content-Type": undefined,
          },
        });
      }

      const isApprovingNow = isAdmin && novoStatus === "publicado" && statusAtual !== "publicado";
      redirected = true;
      showFeedback({
        type: "success",
        message: isApprovingNow
          ? "Publicação salva e aprovada com sucesso! Redirecionando..."
          : "Publicação atualizada com sucesso! Redirecionando...",
      });

      setTimeout(() => {
        router.push(dashboardHref);
        router.refresh();
      }, 800);
    } catch (error: unknown) {
      console.error(error);
      showFeedback({
        type: "error",
        message: getApiErrorMessage(
          error,
          "Erro ao atualizar a publicação. Verifique os dados e tente novamente.",
          [
            "titulo",
            "categoria",
            "texto",
            "status",
            "data_atividade",
            "imagem_capa",
            "novas_imagens",
            "descricoes_imagens",
            "remover_imagens_ids",
            "non_field_errors",
          ]
        ),
      });
    } finally {
      if (!redirected) {
        setIsSubmitting(false);
      }
    }
  };

  if (isLoading || isCheckingAuth) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="animate-spin text-slate-400" size={32} />
      </div>
    );
  }

  const coverSrc = newCover?.preview || (existingImages[0] ? getMediaUrl(existingImages[0].imagem) : null);

  const existingExtraImages: CarouselImageItem[] = existingImages
    .slice(1)
    .filter((img) => !removedImageIds.includes(img.id))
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
  const remainingSlots = Math.max(0, 5 - activeExistingImages.length - imagens.length - (newCover && activeExistingImages.length === 0 ? 1 : 0));

  const categoryOptions = PUBLICATION_CATEGORIES.includes(categoria as (typeof PUBLICATION_CATEGORIES)[number]) || !categoria
    ? [...PUBLICATION_CATEGORIES]
    : [categoria, ...PUBLICATION_CATEGORIES];

  const renderActionButtons = () => {
    if (isAdmin) {
      if (statusAtual === "publicado") {
        return (
          <button
            type="button"
            disabled={isSubmitting}
            onClick={(e) => handleSubmit(e, "publicado")}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-brand-green)] text-white rounded-xl font-medium hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Salvar Alterações (Manter Publicado)
          </button>
        );
      }

      return (
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={(e) => handleSubmit(e, statusAtual || "pendente")}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-medium hover:bg-slate-50 transition-all shadow-sm disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            Salvar Alterações
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={(e) => handleSubmit(e, "publicado")}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-[var(--color-brand-green)] text-white rounded-xl font-medium hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
          >
            {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            Salvar e Aprovar
          </button>
        </div>
      );
    }

    return (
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
    );
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <Link href={dashboardHref} className="flex items-center gap-2 text-slate-500 hover:text-slate-800 w-fit transition-colors">
        <ArrowLeft size={18} />
        <span className="text-sm font-medium">Voltar para o Painel</span>
      </Link>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-1 w-full brand-ribbon" />
        <div className="p-6 md:p-8 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-800">Editar Publicação</h2>
            <p className="text-sm text-slate-500 mt-1">
              {isAdmin
                ? "Edição administrativa: você pode ajustar conteúdo, categoria, capa e fotos antes ou depois da aprovação."
                : "Edite o conteúdo, insira fotos no meio do texto e pré-visualize antes de enviar."}
            </p>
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

        {!isAdmin && statusAtual === "publicado" && (
          <div className="mx-6 md:mx-8 mt-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
            <AlertCircle size={20} className="text-amber-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-semibold text-amber-900 text-sm">Atenção: publicação já está no ar</p>
              <p className="text-amber-800 text-sm mt-1">
                Ao enviar alterações nesta publicação, ela voltará para a <strong>fila de aprovação do administrador</strong> até ser revisada novamente.
              </p>
            </div>
          </div>
        )}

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
          <div ref={feedbackRef}>
            {feedback && (
              <div
                role={feedback.type === "error" ? "alert" : "status"}
                className={`mb-6 p-4 rounded-xl flex items-center gap-3 ${feedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
              >
                {feedback.type === "success" ? <CheckCircle2 size={20} className="shrink-0" /> : <AlertCircle size={20} className="shrink-0" />}
                <span className="font-medium text-sm">{feedback.message}</span>
              </div>
            )}
          </div>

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
                        {categoria || "Sem categoria"}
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
                  {allExtraImages.length > 0 && <ImageCarousel images={allExtraImages} title="Galeria de Fotos" />}
                </div>
              </div>

              {feedback && (
                <div
                  role={feedback.type === "error" ? "alert" : "status"}
                  className={`p-4 rounded-xl flex items-center gap-3 ${feedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
                >
                  {feedback.type === "success" ? <CheckCircle2 size={20} className="shrink-0" /> : <AlertCircle size={20} className="shrink-0" />}
                  <span className="font-medium text-sm">{feedback.message}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row justify-between gap-4 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50"
                >
                  <PenLine size={16} /> Voltar para Edição
                </button>
                {renderActionButtons()}
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-6">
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
                  <label className="text-sm font-semibold text-slate-700">Tipo de Notícia *</label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] focus:border-transparent transition-all text-slate-700"
                    required
                  >
                    <option value="" disabled>Selecione...</option>
                    {categoryOptions.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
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

              {/* Capa atual ou substituição */}
              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">Imagem de Capa</label>
                {coverSrc ? (
                  <div className="flex flex-col sm:flex-row gap-4 rounded-xl border border-slate-200 p-3 items-start sm:items-center bg-slate-50/50">
                    <Image unoptimized width={160} height={100} src={coverSrc} alt="Capa atual" className="h-24 w-40 rounded-lg object-cover bg-slate-100 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-700">
                        {newCover ? `Nova capa selecionada: ${newCover.file.name}` : "Capa atual da publicação"}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">Exibida no topo da página e nos cartões do acervo (não repete no carrossel final).</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-[var(--color-brand-blue-dark)] hover:bg-slate-100 cursor-pointer">
                        <RefreshCw size={13} /> Trocar Capa
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              if (newCover) URL.revokeObjectURL(newCover.preview);
                              setNewCover({ file, preview: URL.createObjectURL(file) });
                            }
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                      {newCover && (
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(newCover.preview);
                            setNewCover(null);
                          }}
                          className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-200"
                        >
                          Desfazer
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center w-full h-28 border-2 border-slate-300 border-dashed rounded-xl cursor-pointer bg-slate-50 hover:bg-slate-100 transition-colors">
                    <UploadCloud className="w-7 h-7 mb-2 text-slate-400" />
                    <span className="text-sm font-medium text-slate-600">Clique para adicionar uma imagem de capa</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) setNewCover({ file, preview: URL.createObjectURL(file) });
                      }}
                    />
                  </label>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-semibold text-slate-700">Conteúdo da Publicação *</label>
                <RichTextEditor
                  value={texto}
                  onChange={setTexto}
                  imageCount={allExtraImages.length}
                />
                <p className="text-xs text-slate-400">
                  Dica: use os botões <strong>Foto 1</strong>, <strong>Foto 2</strong> na barra acima para inserir ou reposicionar fotos no meio do texto.
                </p>
              </div>

              {/* Fotos extras já anexadas */}
              {existingImages.slice(1).length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-slate-700 mb-3">Fotos já anexadas na matéria / galeria</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {existingImages.slice(1).map((image) => {
                      const src = getMediaUrl(image.imagem);
                      const isRemoved = removedImageIds.includes(image.id);
                      const activeOrder = activeExistingImages.slice(1).findIndex((item) => item.id === image.id);
                      if (!src) return null;
                      return (
                        <figure
                          key={image.id}
                          className={`rounded-xl border overflow-hidden transition-opacity ${
                            isRemoved ? "border-red-200 bg-red-50/40 opacity-60" : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <Image unoptimized src={src} width={400} height={240} alt={image.descricao_acessivel} className="h-36 w-full object-cover" />
                          <figcaption className="p-3 flex items-center justify-between gap-2 text-xs text-slate-600">
                            <span className="truncate font-medium">
                              {isRemoved ? "Será removida ao salvar" : `Foto ${activeOrder + 1} • ${image.descricao_acessivel}`}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setRemovedImageIds((prev) =>
                                  isRemoved ? prev.filter((itemId) => itemId !== image.id) : [...prev, image.id]
                                )
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-semibold shrink-0 ${
                                isRemoved ? "bg-white border border-slate-200 text-slate-700" : "bg-red-50 text-red-600 hover:bg-red-100"
                              }`}
                            >
                              <Trash2 size={12} /> {isRemoved ? "Desfazer" : "Remover"}
                            </button>
                          </figcaption>
                        </figure>
                      );
                    })}
                  </div>
                </div>
              )}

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
                          <span className="text-xs font-bold text-[var(--color-brand-blue-dark)]">
                            Nova Foto {photoNumber} (use [[imagem:{photoNumber}]] no texto)
                          </span>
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

              {feedback && (
                <div
                  role={feedback.type === "error" ? "alert" : "status"}
                  className={`p-4 rounded-xl flex items-center gap-3 ${feedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
                >
                  {feedback.type === "success" ? <CheckCircle2 size={20} className="shrink-0" /> : <AlertCircle size={20} className="shrink-0" />}
                  <span className="font-medium text-sm">{feedback.message}</span>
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
                {renderActionButtons()}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
