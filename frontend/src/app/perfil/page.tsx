"use client";

import { useState, useEffect } from "react";
import {
  Lock,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Heart,
  User as UserIcon,
  Calendar,
  ArrowRight,
  LayoutDashboard,
  BookOpen,
  Camera,
  Trash2,
} from "lucide-react";
import Image from "next/image";
import api, { getApiErrorMessage, getMediaUrl } from "@/lib/api";
import { useRequireAuth, type AuthUser } from "@/hooks/useRequireAuth";
import Cookies from "js-cookie";
import Link from "next/link";

interface UserCommentItem {
  id: number;
  texto: string;
  criado_em: string;
  publication_id: number;
  publication_titulo: string;
  publication_categoria: string;
}

interface LikedPublicationItem {
  id: number;
  titulo: string;
  categoria: string;
  data_publicacao: string | null;
  curtido_em: string;
}

interface ActivityResponse {
  user: AuthUser;
  stats: {
    comments_count: number;
    likes_count: number;
  };
  recent_comments: UserCommentItem[];
  liked_publications: LikedPublicationItem[];
}

export default function PerfilPage() {
  const { user: authUser, isLoading: isCheckingAuth } = useRequireAuth();
  const [activity, setActivity] = useState<ActivityResponse | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(true);
  const [activityError, setActivityError] = useState("");
  const [activeTab, setActiveTab] = useState<"comentarios" | "curtidas" | "conta">("comentarios");

  // Profile edit state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoFeedback, setPhotoFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [profileFeedback, setProfileFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Password edit state
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (isCheckingAuth || !authUser) return;
    let isMounted = true;

    api
      .get<ActivityResponse>("/auth/me/activity/")
      .then(({ data }) => {
        if (!isMounted) return;
        setActivity(data);
        setFirstName(data.user.first_name || "");
        setLastName(data.user.last_name || "");
      })
      .catch(() => {
        if (!isMounted) return;
        setActivityError("Não foi possível carregar suas atividades agora.");
        setFirstName(authUser.first_name || "");
        setLastName(authUser.last_name || "");
      })
      .finally(() => {
        if (isMounted) setIsLoadingActivity(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isCheckingAuth, authUser]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.currentTarget.value = "";
    if (!file) return;
    setPhotoFeedback(null);
    setIsUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("foto_perfil", file);
      const { data } = await api.patch<AuthUser>("/auth/me/", formData, {
        headers: { "Content-Type": undefined },
      });
      setActivity((prev) => (prev ? { ...prev, user: { ...prev.user, ...data } } : prev));
      setPhotoFeedback({ type: "success", message: "Foto de perfil atualizada!" });
    } catch (error: unknown) {
      setPhotoFeedback({
        type: "error",
        message: getApiErrorMessage(error, "Não foi possível enviar a foto de perfil."),
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoFeedback(null);
    setIsUploadingPhoto(true);
    try {
      const { data } = await api.patch<AuthUser>("/auth/me/", { remover_foto_perfil: true });
      setActivity((prev) => (prev ? { ...prev, user: { ...prev.user, ...data } } : prev));
      setPhotoFeedback({ type: "success", message: "Foto de perfil removida." });
    } catch (error: unknown) {
      setPhotoFeedback({
        type: "error",
        message: getApiErrorMessage(error, "Não foi possível remover a foto."),
      });
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);
    setIsSavingProfile(true);
    try {
      const { data } = await api.patch<AuthUser>("/auth/me/", {
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      });
      setActivity((prev) => (prev ? { ...prev, user: { ...prev.user, ...data } } : prev));
      setProfileFeedback({ type: "success", message: "Nome atualizado com sucesso!" });
    } catch (error: unknown) {
      setProfileFeedback({
        type: "error",
        message: getApiErrorMessage(error, "Não foi possível atualizar seus dados."),
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (newPassword !== confirmPassword) {
      setPasswordFeedback({ type: "error", message: "As novas senhas não coincidem." });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordFeedback({ type: "error", message: "A nova senha deve ter pelo menos 8 caracteres." });
      return;
    }

    setIsSubmittingPassword(true);
    try {
      await api.put("/auth/change-password/", {
        old_password: oldPassword,
        new_password: newPassword,
      });

      Cookies.remove("access_token");
      Cookies.remove("refresh_token");
      Cookies.remove("user_role");
      window.dispatchEvent(new Event("auth-change"));
      setPasswordFeedback({ type: "success", message: "Senha atualizada! Entre novamente com a nova senha." });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: unknown) {
      const errorMsg = getApiErrorMessage(error, "Erro ao alterar senha. Verifique os dados.", [
        "old_password",
        "new_password",
      ]);
      setPasswordFeedback({ type: "error", message: errorMsg });
    } finally {
      setIsSubmittingPassword(false);
    }
  };

  const formatDate = (isoStr?: string | null) => {
    if (!isoStr) return "Sem data";
    return new Date(isoStr).toLocaleDateString("pt-BR");
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-slate-600">
        <Loader2 className="animate-spin text-[var(--color-brand-blue-light)]" /> Verificando acesso...
      </div>
    );
  }

  const profile = activity?.user || authUser;
  const profilePhotoUrl = getMediaUrl(profile?.foto_perfil);
  const fullName = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() || profile?.username || "Usuário";
  const initials =
    [profile?.first_name?.[0], profile?.last_name?.[0]].filter(Boolean).join("").toUpperCase() ||
    profile?.username?.slice(0, 2).toUpperCase() ||
    "US";

  const roleLabel =
    profile?.role === "admin"
      ? "Administrador • GT 03"
      : profile?.role === "monitor"
        ? "Monitor • GT 03"
        : "Membro da Comunidade";

  const staffDashboardHref =
    profile?.role === "admin" ? "/dashboard/admin" : profile?.role === "monitor" ? "/dashboard/monitor" : null;

  return (
    <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12 flex flex-col gap-6">
      {/* Cartão Principal do Usuário */}
      <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-1.5 w-full brand-ribbon" />
        <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            <div className="relative shrink-0">
              {profilePhotoUrl ? (
                <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl overflow-hidden relative border-2 border-[var(--color-brand-green)]/30 shadow-md">
                  <Image unoptimized src={profilePhotoUrl} alt={fullName} fill className="object-cover" />
                </div>
              ) : (
                <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl bg-gradient-to-tr from-[var(--color-brand-blue-dark)] via-[var(--color-brand-blue-royal)] to-[var(--color-brand-green)] text-white flex items-center justify-center text-xl sm:text-2xl font-extrabold shadow-md">
                  {initials}
                </div>
              )}
              <label
                className="absolute -bottom-1.5 -right-1.5 h-8 w-8 rounded-full bg-white border border-slate-200 shadow-md flex items-center justify-center text-[var(--color-brand-blue-dark)] hover:bg-[var(--color-brand-green)] hover:text-white hover:border-transparent cursor-pointer transition-colors"
                title="Alterar foto de perfil"
                aria-label="Alterar foto de perfil"
              >
                {isUploadingPhoto ? <Loader2 size={14} className="animate-spin" /> : <Camera size={14} />}
                <input
                  type="file"
                  accept="image/*"
                  disabled={isUploadingPhoto}
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </label>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] border border-[var(--color-brand-green)]/20">
                  {roleLabel}
                </span>
                {profile?.date_joined && (
                  <span className="text-xs text-slate-400 font-medium inline-flex items-center gap-1">
                    <Calendar size={12} /> Desde {formatDate(profile.date_joined)}
                  </span>
                )}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 truncate">{fullName}</h1>
              <p className="text-sm text-slate-500 truncate">
                @{profile?.username} {profile?.email ? `• ${profile.email}` : ""}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <label className="text-xs font-semibold text-[var(--color-brand-blue-royal)] hover:underline cursor-pointer">
                  {isUploadingPhoto ? "Enviando foto..." : profilePhotoUrl ? "Trocar foto" : "Adicionar foto de perfil"}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isUploadingPhoto}
                    onChange={handlePhotoChange}
                    className="sr-only"
                  />
                </label>
                {profilePhotoUrl && (
                  <button
                    type="button"
                    disabled={isUploadingPhoto}
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 hover:text-red-700 disabled:opacity-50"
                  >
                    <Trash2 size={12} /> Remover foto
                  </button>
                )}
              </div>
              {photoFeedback && (
                <p className={`mt-1.5 text-xs font-semibold ${photoFeedback.type === "success" ? "text-green-700" : "text-red-600"}`}>
                  {photoFeedback.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            {staffDashboardHref && (
              <Link
                href={staffDashboardHref}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all"
              >
                <LayoutDashboard size={16} /> Painel de Gestão
              </Link>
            )}
            <Link
              href="/publicacoes"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-50 text-[var(--color-brand-blue-dark)] border border-slate-200 text-sm font-semibold hover:bg-slate-100 transition-colors"
            >
              <BookOpen size={16} /> Explorar Acervo
            </Link>
          </div>
        </div>
      </section>

      {/* Resumo de Atividades */}
      <section className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-6 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-blue-50 text-[var(--color-brand-blue-light)] flex items-center justify-center shrink-0">
            <MessageCircle size={24} />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-semibold text-slate-500">Meus Comentários</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {isLoadingActivity ? "–" : activity?.stats.comments_count ?? 0}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 sm:p-6 flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-orange-50 text-[var(--color-brand-orange)] flex items-center justify-center shrink-0">
            <Heart size={24} />
          </div>
          <div>
            <p className="text-xs sm:text-sm font-semibold text-slate-500">Publicações Curtidas</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {isLoadingActivity ? "–" : activity?.stats.likes_count ?? 0}
            </p>
          </div>
        </div>
      </section>

      {/* Abas de Conteúdo */}
      <section className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/80 flex overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("comentarios")}
            className={`px-5 sm:px-6 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
              activeTab === "comentarios"
                ? "border-[var(--color-brand-green)] text-[var(--color-brand-blue-dark)] bg-white"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <MessageCircle size={16} /> Meus Comentários ({activity?.stats.comments_count ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("curtidas")}
            className={`px-5 sm:px-6 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
              activeTab === "curtidas"
                ? "border-[var(--color-brand-green)] text-[var(--color-brand-blue-dark)] bg-white"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Heart size={16} /> Curtidas ({activity?.stats.likes_count ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("conta")}
            className={`px-5 sm:px-6 py-4 text-sm font-bold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-2 ${
              activeTab === "conta"
                ? "border-[var(--color-brand-green)] text-[var(--color-brand-blue-dark)] bg-white"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <UserIcon size={16} /> Meus Dados &amp; Senha
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {activityError && (
            <div role="alert" className="mb-6 p-4 rounded-xl bg-amber-50 text-amber-800 text-sm font-medium flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0" /> {activityError}
            </div>
          )}

          {/* Aba: Meus Comentários */}
          {activeTab === "comentarios" && (
            isLoadingActivity ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="animate-spin text-slate-400" size={32} />
              </div>
            ) : activity && activity.recent_comments.length > 0 ? (
              <div className="flex flex-col gap-4">
                {activity.recent_comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="p-5 rounded-2xl border border-slate-100 bg-slate-50/60 hover:bg-white hover:shadow-sm transition-all flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-white border border-slate-200 text-[var(--color-brand-blue-dark)]">
                        {comment.publication_categoria}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">{formatDate(comment.criado_em)}</span>
                    </div>
                    <p className="text-slate-700 text-sm sm:text-base leading-relaxed">{comment.texto}</p>
                    <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500 truncate">
                        Em: <strong className="text-slate-700">{comment.publication_titulo}</strong>
                      </span>
                      <Link
                        href={`/publicacoes/${comment.publication_id}`}
                        className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-[var(--color-brand-green-dark)] hover:text-[var(--color-brand-orange)] transition-colors shrink-0"
                      >
                        Ver publicação <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center flex flex-col items-center gap-3">
                <MessageCircle size={40} className="text-slate-300" />
                <p className="text-slate-600 font-semibold">Você ainda não comentou em nenhuma publicação.</p>
                <p className="text-sm text-slate-400 max-w-md">
                  Explore as ações comunitárias, cartilhas e artigos do PET-Saúde GT 03 e deixe sua contribuição!
                </p>
                <Link
                  href="/publicacoes"
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white text-sm font-semibold"
                >
                  Ir para o Acervo <ArrowRight size={16} />
                </Link>
              </div>
            )
          )}

          {/* Aba: Publicações Curtidas */}
          {activeTab === "curtidas" && (
            isLoadingActivity ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="animate-spin text-slate-400" size={32} />
              </div>
            ) : activity && activity.liked_publications.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {activity.liked_publications.map((pub) => (
                  <Link
                    key={pub.id}
                    href={`/publicacoes/${pub.id}`}
                    className="group p-5 rounded-2xl border border-slate-100 bg-slate-50/60 hover:bg-white hover:shadow-md transition-all flex flex-col justify-between gap-3"
                  >
                    <div>
                      <span className="inline-block px-3 py-0.5 rounded-full text-xs font-bold bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] mb-2">
                        {pub.categoria}
                      </span>
                      <h3 className="font-bold text-slate-900 group-hover:text-[var(--color-brand-blue-royal)] transition-colors line-clamp-2">
                        {pub.titulo}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-200/60">
                      <span>Curtido em {formatDate(pub.curtido_em)}</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-brand-orange)]">
                        Abrir <ArrowRight size={14} />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-12 text-center flex flex-col items-center gap-3">
                <Heart size={40} className="text-slate-300" />
                <p className="text-slate-600 font-semibold">Você ainda não curtiu nenhuma publicação.</p>
                <Link
                  href="/publicacoes"
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white text-sm font-semibold"
                >
                  Conhecer as publicações <ArrowRight size={16} />
                </Link>
              </div>
            )
          )}

          {/* Aba: Meus Dados & Senha */}
          {activeTab === "conta" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              {/* Editar Nome */}
              <div>
                <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <UserIcon size={18} className="text-[var(--color-brand-green-dark)]" /> Dados Pessoais
                </h2>

                {profileFeedback && (
                  <div
                    className={`w-full mb-4 p-4 rounded-xl flex items-start gap-3 text-sm ${
                      profileFeedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
                    }`}
                  >
                    {profileFeedback.type === "success" ? (
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    )}
                    <span className="font-medium">{profileFeedback.message}</span>
                  </div>
                )}

                <form onSubmit={handleUpdateProfile} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="first-name" className="text-sm font-semibold text-slate-700">
                      Nome
                    </label>
                    <input
                      id="first-name"
                      type="text"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] transition-all"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="last-name" className="text-sm font-semibold text-slate-700">
                      Sobrenome
                    </label>
                    <input
                      id="last-name"
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="mt-2 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white rounded-xl font-medium hover:shadow-md transition-all shadow-sm disabled:opacity-50"
                  >
                    {isSavingProfile ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                    Salvar Nome
                  </button>
                </form>
              </div>

              {/* Alterar Senha */}
              <div>
                <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <Lock size={18} className="text-[var(--color-brand-blue-light)]" /> Segurança da Conta
                </h2>

                {profile?.has_usable_password === false ? (
                  <div className="p-5 rounded-2xl bg-blue-50/70 border border-blue-100 text-sm text-slate-700 leading-relaxed">
                    Sua conta foi conectada usando o <strong>Login com Google</strong>. A segurança e a senha da sua conta são gerenciadas diretamente pela sua Conta Google.
                  </div>
                ) : (
                  <>
                    {passwordFeedback && (
                      <div
                        className={`w-full mb-4 p-4 rounded-xl flex items-start gap-3 text-sm ${
                          passwordFeedback.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"
                        }`}
                      >
                        {passwordFeedback.type === "success" ? (
                          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
                        ) : (
                          <AlertCircle size={18} className="mt-0.5 shrink-0" />
                        )}
                        <span className="font-medium">{passwordFeedback.message}</span>
                      </div>
                    )}

                    {passwordFeedback?.type === "success" ? (
                      <Link href="/login" className="text-blue-700 font-semibold underline">
                        Entrar com a nova senha
                      </Link>
                    ) : (
                      <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="old-password" className="text-sm font-semibold text-slate-700">
                            Senha Atual *
                          </label>
                          <input
                            type="password"
                            value={oldPassword}
                            id="old-password"
                            autoComplete="current-password"
                            onChange={(e) => setOldPassword(e.target.value)}
                            className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] transition-all"
                            required
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="new-password" className="text-sm font-semibold text-slate-700">
                            Nova Senha *
                          </label>
                          <input
                            type="password"
                            value={newPassword}
                            id="new-password"
                            autoComplete="new-password"
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] transition-all"
                            required
                          />
                        </div>

                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="confirm-password" className="text-sm font-semibold text-slate-700">
                            Confirmar Nova Senha *
                          </label>
                          <input
                            type="password"
                            value={confirmPassword}
                            id="confirm-password"
                            autoComplete="new-password"
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)] transition-all"
                            required
                          />
                        </div>

                        <button
                          type="submit"
                          disabled={isSubmittingPassword}
                          className="mt-2 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-[var(--color-brand-blue-dark)] to-[var(--color-brand-green)] text-white rounded-xl font-medium hover:shadow-md transition-all shadow-sm disabled:opacity-50"
                        >
                          {isSubmittingPassword ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
                          Salvar Nova Senha
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
