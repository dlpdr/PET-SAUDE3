"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyle, Color, FontFamily } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Quote,
  Link2,
  Unlink,
  Undo2,
  Redo2,
  RemoveFormatting,
  Highlighter,
  ImagePlus,
  Palette,
} from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  imageCount?: number;
  placeholder?: string;
}

const FONT_OPTIONS = [
  { label: "Fonte: Padrão (Sans)", value: "" },
  { label: "Fonte: Editorial (Serif)", value: "Georgia, Cambria, 'Times New Roman', serif" },
  { label: "Fonte: Monoespaçada", value: "'Courier New', Courier, monospace" },
];

const TEXT_COLORS = [
  { label: "Padrão", value: "" },
  { label: "Azul Marinho PET", value: "#163A59" },
  { label: "Verde Afrânio", value: "#007A37" },
  { label: "Laranja PET", value: "#E85D22" },
  { label: "Azul Royal", value: "#003B8E" },
  { label: "Vermelho Destaque", value: "#B91C1C" },
  { label: "Cinza Suave", value: "#475569" },
];

const HIGHLIGHT_COLORS = [
  { label: "Sem marca-texto", value: "" },
  { label: "Amarelo suave", value: "#FEF08A" },
  { label: "Verde suave", value: "#DCFCE7" },
  { label: "Azul suave", value: "#DBEAFE" },
  { label: "Laranja suave", value: "#FFEDD5" },
];

export default function RichTextEditor({
  value,
  onChange,
  imageCount = 0,
  placeholder = "Escreva o conteúdo completo da publicação aqui...",
}: RichTextEditorProps) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkInput, setLinkInput] = useState("");
  const [colorMenuOpen, setColorMenuOpen] = useState(false);
  const [highlightMenuOpen, setHighlightMenuOpen] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            target: "_blank",
            rel: "noopener noreferrer",
          },
        },
      }),
      TextStyle,
      Color,
      FontFamily,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
    ],
    content: value || "",
    editorProps: {
      attributes: {
        class: "publication-rich-content p-4 sm:p-5 min-h-[280px] focus:outline-none",
        "data-placeholder": placeholder,
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    },
  });

  useEffect(() => {
    if (!editor) return;
    const currentHtml = editor.getHTML();
    if (value !== currentHtml && !(value === "" && currentHtml === "<p></p>")) {
      editor.commands.setContent(value || "", { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 min-h-[320px] text-sm text-slate-400">
        Carregando editor de texto...
      </div>
    );
  }

  const currentHeading = editor.isActive("heading", { level: 2 })
    ? "h2"
    : editor.isActive("heading", { level: 3 })
      ? "h3"
      : "p";

  const currentFont = (editor.getAttributes("textStyle").fontFamily as string) || "";

  const applyHeading = (val: string) => {
    if (val === "h2") editor.chain().focus().toggleHeading({ level: 2 }).run();
    else if (val === "h3") editor.chain().focus().toggleHeading({ level: 3 }).run();
    else editor.chain().focus().setParagraph().run();
  };

  const applyFont = (font: string) => {
    if (!font) editor.chain().focus().unsetFontFamily().run();
    else editor.chain().focus().setFontFamily(font).run();
  };

  const applyTextColor = (color: string) => {
    if (!color) editor.chain().focus().unsetColor().run();
    else editor.chain().focus().setColor(color).run();
    setColorMenuOpen(false);
  };

  const applyHighlight = (color: string) => {
    if (!color) editor.chain().focus().unsetHighlight().run();
    else editor.chain().focus().setHighlight({ color }).run();
    setHighlightMenuOpen(false);
  };

  const openLinkPrompt = () => {
    const existing = (editor.getAttributes("link").href as string) || "";
    setLinkInput(existing);
    setLinkOpen((prev) => !prev);
    setColorMenuOpen(false);
    setHighlightMenuOpen(false);
  };

  const applyLink = () => {
    const trimmed = linkInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      setLinkOpen(false);
      return;
    }
    const safeUrl = /^(https?:\/\/|mailto:)/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href: safeUrl }).run();
    setLinkOpen(false);
    setLinkInput("");
  };

  const insertImageMarker = (imageNumber: number) => {
    editor.chain().focus().insertContent(`<p>[[imagem:${imageNumber}]]</p>`).run();
  };

  const toolBtn = (active: boolean) =>
    `inline-flex items-center justify-center h-8 w-8 rounded-lg text-sm transition-colors ${
      active
        ? "bg-[var(--color-brand-blue-dark)] text-white shadow-xs"
        : "text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
    }`;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-visible shadow-xs focus-within:ring-2 focus-within:ring-[var(--color-brand-blue-light)] focus-within:border-transparent transition-all">
      {/* Barra de Ferramentas */}
      <div className="bg-slate-50 border-b border-slate-200 p-2.5 rounded-t-2xl flex flex-wrap items-center gap-1.5">
        {/* Tipo de Bloco */}
        <select
          aria-label="Estilo do texto"
          value={currentHeading}
          onChange={(e) => applyHeading(e.target.value)}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
        >
          <option value="p">Parágrafo</option>
          <option value="h2">Título Grande (H2)</option>
          <option value="h3">Subtítulo (H3)</option>
        </select>

        {/* Família da Fonte */}
        <select
          aria-label="Fonte do texto"
          value={currentFont}
          onChange={(e) => applyFont(e.target.value)}
          className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:outline-none"
        >
          {FONT_OPTIONS.map((font) => (
            <option key={font.label} value={font.value}>
              {font.label}
            </option>
          ))}
        </select>

        <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" aria-hidden="true" />

        {/* Negrito, Itálico, Sublinhado, Tachado */}
        <button type="button" onClick={() => editor.chain().focus().toggleBold().run()} className={toolBtn(editor.isActive("bold"))} title="Negrito" aria-label="Negrito">
          <Bold size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()} className={toolBtn(editor.isActive("italic"))} title="Itálico" aria-label="Itálico">
          <Italic size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().toggleUnderline().run()} className={toolBtn(editor.isActive("underline"))} title="Sublinhado" aria-label="Sublinhado">
          <Underline size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().toggleStrike().run()} className={toolBtn(editor.isActive("strike"))} title="Tachado" aria-label="Tachado">
          <Strikethrough size={15} />
        </button>

        {/* Cor da Fonte */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setColorMenuOpen((prev) => !prev);
              setHighlightMenuOpen(false);
              setLinkOpen(false);
            }}
            className={toolBtn(colorMenuOpen || Boolean(editor.getAttributes("textStyle").color))}
            title="Cor da fonte"
            aria-label="Cor da fonte"
          >
            <Palette size={15} />
          </button>
          {colorMenuOpen && (
            <div className="absolute left-0 top-10 z-30 bg-white rounded-xl border border-slate-200 shadow-lg p-2.5 flex items-center gap-1.5 min-w-max">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => applyTextColor(c.value)}
                  title={c.label}
                  aria-label={`Cor ${c.label}`}
                  className="h-6 w-6 rounded-full border border-slate-300 transition-transform hover:scale-110 flex items-center justify-center text-[10px] font-bold"
                  style={{ backgroundColor: c.value || "#FFFFFF", color: c.value ? "#FFF" : "#334155" }}
                >
                  {!c.value ? "A" : ""}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Marca-texto */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setHighlightMenuOpen((prev) => !prev);
              setColorMenuOpen(false);
              setLinkOpen(false);
            }}
            className={toolBtn(highlightMenuOpen || editor.isActive("highlight"))}
            title="Cor de destaque (Marca-texto)"
            aria-label="Marca-texto"
          >
            <Highlighter size={15} />
          </button>
          {highlightMenuOpen && (
            <div className="absolute left-0 top-10 z-30 bg-white rounded-xl border border-slate-200 shadow-lg p-2.5 flex items-center gap-1.5 min-w-max">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => applyHighlight(c.value)}
                  title={c.label}
                  aria-label={c.label}
                  className="h-6 w-6 rounded-full border border-slate-300 transition-transform hover:scale-110 flex items-center justify-center text-[10px] font-bold text-slate-600"
                  style={{ backgroundColor: c.value || "#FFFFFF" }}
                >
                  {!c.value ? "×" : ""}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" aria-hidden="true" />

        {/* Alinhamento */}
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("left").run()} className={toolBtn(editor.isActive({ textAlign: "left" }))} title="Alinhar à esquerda" aria-label="Alinhar à esquerda">
          <AlignLeft size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("center").run()} className={toolBtn(editor.isActive({ textAlign: "center" }))} title="Centralizar" aria-label="Centralizar">
          <AlignCenter size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("right").run()} className={toolBtn(editor.isActive({ textAlign: "right" }))} title="Alinhar à direita" aria-label="Alinhar à direita">
          <AlignRight size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().setTextAlign("justify").run()} className={toolBtn(editor.isActive({ textAlign: "justify" }))} title="Justificar" aria-label="Justificar">
          <AlignJustify size={15} />
        </button>

        <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" aria-hidden="true" />

        {/* Listas e Citação */}
        <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()} className={toolBtn(editor.isActive("bulletList"))} title="Lista com marcadores" aria-label="Lista com marcadores">
          <List size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().toggleOrderedList().run()} className={toolBtn(editor.isActive("orderedList"))} title="Lista numerada" aria-label="Lista numerada">
          <ListOrdered size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().toggleBlockquote().run()} className={toolBtn(editor.isActive("blockquote"))} title="Bloco de citação" aria-label="Citação">
          <Quote size={15} />
        </button>

        {/* Link */}
        <button type="button" onClick={openLinkPrompt} className={toolBtn(editor.isActive("link") || linkOpen)} title="Inserir link" aria-label="Inserir link">
          <Link2 size={15} />
        </button>
        {editor.isActive("link") && (
          <button type="button" onClick={() => editor.chain().focus().unsetLink().run()} className={toolBtn(false)} title="Remover link" aria-label="Remover link">
            <Unlink size={15} />
          </button>
        )}

        <div className="h-5 w-px bg-slate-200 mx-0.5 hidden sm:block" aria-hidden="true" />

        {/* Desfazer / Refazer / Limpar Formatação */}
        <button type="button" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} className={`${toolBtn(false)} disabled:opacity-35`} title="Desfazer" aria-label="Desfazer">
          <Undo2 size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} className={`${toolBtn(false)} disabled:opacity-35`} title="Refazer" aria-label="Refazer">
          <Redo2 size={15} />
        </button>
        <button type="button" onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()} className={toolBtn(false)} title="Limpar formatação" aria-label="Limpar formatação">
          <RemoveFormatting size={15} />
        </button>

        {/* Botões rápidos para inserir fotos no meio do texto */}
        {imageCount > 0 && (
          <div className="w-full pt-2 mt-1 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">Inserir foto no cursor:</span>
            {Array.from({ length: imageCount }, (_, idx) => (
              <button
                key={`toolbar-img-${idx}`}
                type="button"
                onClick={() => insertImageMarker(idx + 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--color-brand-green)]/10 text-[var(--color-brand-green-dark)] hover:bg-[var(--color-brand-green)]/20 text-xs font-semibold transition-colors"
              >
                <ImagePlus size={13} /> Foto {idx + 1}
              </button>
            ))}
          </div>
        )}

        {/* Popover de Link */}
        {linkOpen && (
          <div className="w-full pt-2 mt-1 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
            <input
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="https://exemplo.com.br"
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-brand-blue-light)]"
            />
            <button
              type="button"
              onClick={applyLink}
              className="px-3 py-1.5 rounded-lg bg-[var(--color-brand-blue-dark)] text-white text-xs font-semibold hover:opacity-90"
            >
              Aplicar Link
            </button>
            <button
              type="button"
              onClick={() => setLinkOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-semibold"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>

      {/* Área Editável */}
      <EditorContent editor={editor} />
    </div>
  );
}
