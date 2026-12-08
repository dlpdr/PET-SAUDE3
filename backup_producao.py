#!/usr/bin/env python3
"""Export public PET-Saude publications through the production site's API proxy."""

from __future__ import annotations

import hashlib
import html
from html.parser import HTMLParser
import json
import mimetypes
from pathlib import Path
import re
import sys
import time
from datetime import datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import unquote, urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen


API_BASE = "https://pet-saude-3.vercel.app/api/"
RETRIES = (0, 5, 10, 15, 20, 30, 30, 30)  # includes time for Render cold start
DOC_EXTS = {".pdf", ".doc", ".docx", ".odt", ".rtf", ".xls", ".xlsx", ".ods", ".ppt", ".pptx", ".odp", ".csv", ".txt"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".bmp", ".svg"}
LIMITES = [
    "A API pública lista apenas publicações com status publicado; rascunhos, pendentes e rejeitadas exigem autenticação.",
    "Os dados de autor são uma projeção pública e não incluem e-mail, username ou outros dados da conta.",
    "Só comentários ativos são listados. Curtidas são expostas apenas como likes_count; não há dados para reconstituir cada curtida.",
    "O SQL insere publicações, imagens e comentários acessíveis, mas depende de contas accounts_user com os IDs referenciados já existentes no destino.",
    "Para restaurar imagens em armazenamento local, copie backup_midias/publications para MEDIA_ROOT/publications. Em Cloudinary, será necessário enviar os arquivos novamente.",
]


def log(message: str) -> None:
    print(message, flush=True)


def fetch(url: str) -> tuple[bytes, str]:
    last_error: Exception | None = None
    for attempt, delay in enumerate(RETRIES, 1):
        if delay:
            log(f"  nova tentativa em {delay}s ({attempt}/{len(RETRIES)})")
            time.sleep(delay)
        try:
            request = Request(url, headers={"User-Agent": "PET-Saude-Backup/1.0", "Accept": "application/json, */*"})
            with urlopen(request, timeout=60) as response:
                return response.read(), response.headers.get("Content-Type", "")
        except HTTPError as exc:
            last_error = exc
            if exc.code not in {408, 425, 429, 500, 502, 503, 504}:
                raise
            log(f"  HTTP {exc.code} em {url}")
        except (URLError, TimeoutError, OSError) as exc:
            last_error = exc
            log(f"  falha de rede em {url}: {exc}")
    raise RuntimeError(f"Falha após {len(RETRIES)} tentativas: {url}: {last_error}")


def get_json(url: str):
    body, _ = fetch(url)
    return json.loads(body.decode("utf-8-sig"))


def normal_url(value: str) -> str:
    parts = urlsplit(value)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, parts.query, ""))


class HTMLResources(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls: list[tuple[str, str]] = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "img" and attrs.get("src"):
            self.urls.append((attrs["src"], "embedded"))
        if tag in {"a", "source", "video"} and attrs.get("href"):
            self.urls.append((attrs["href"], "document"))
        if tag in {"source", "video"} and attrs.get("src"):
            self.urls.append((attrs["src"], "embedded"))


def safe_filename(url: str, content_type: str) -> str:
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", unquote(Path(urlsplit(url).path).name)) or "arquivo"
    suffix = Path(name).suffix.lower()
    if suffix not in DOC_EXTS | IMAGE_EXTS | {".mp4", ".mov", ".webm"}:
        suffix = mimetypes.guess_extension(content_type.split(";", 1)[0].lower()) or ".bin"
        if suffix == ".jpe":
            suffix = ".jpg"
        name += suffix
    return f"{Path(name).stem[:100]}_{hashlib.sha256(url.encode()).hexdigest()[:12]}{Path(name).suffix}"


def sql_value(value) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def insert(table: str, columns: list[str], row: dict) -> str:
    quoted_columns = ", ".join('"' + column + '"' for column in columns)
    values = ", ".join(sql_value(row.get(column)) for column in columns)
    return f'INSERT INTO "{table}" ({quoted_columns}) VALUES ({values});'


def main() -> int:
    api_base = API_BASE
    if len(sys.argv) > 1:
        api_base = sys.argv[1].rstrip("/") + "/"
    api_base = api_base.rstrip("/") + "/"
    list_url = urljoin(api_base, "publications")
    log(f"Consultando {list_url}")

    summaries: list[dict] = []
    page_url: str | None = list_url
    seen_pages: set[str] = set()
    while page_url:
        page_url = normal_url(page_url)
        if page_url in seen_pages:
            raise RuntimeError(f"Ciclo de paginação detectado: {page_url}")
        seen_pages.add(page_url)
        page = get_json(page_url)
        if isinstance(page, list):
            summaries.extend(page)
            page_url = None
        elif isinstance(page, dict) and isinstance(page.get("results"), list):
            summaries.extend(page["results"])
            log(f"  página {len(seen_pages)}: {len(summaries)}/{page.get('count', '?')}")
            page_url = urljoin(page_url, page["next"]) if page.get("next") else None
        else:
            raise RuntimeError("Formato inesperado no endpoint de publicações")

    records: list[dict] = []
    for index, summary in enumerate(summaries, 1):
        pub_id = summary.get("id")
        if pub_id is None:
            log("AVISO: registro sem ID ignorado")
            continue
        try:
            record = get_json(urljoin(api_base, f"publications/{pub_id}/"))
        except Exception as exc:
            log(f"AVISO: detalhe #{pub_id} indisponível; usando dados da lista: {exc}")
            record = dict(summary)
        try:
            comments = get_json(urljoin(api_base, f"publications/{pub_id}/comments/"))
            record["comentarios"] = comments if isinstance(comments, list) else comments.get("results", [])
        except Exception as exc:
            log(f"AVISO: comentários de #{pub_id} indisponíveis: {exc}")
            record["comentarios"] = []
        records.append(record)
        log(f"Publicação {index}/{len(summaries)}: #{pub_id} — {record.get('titulo', '')}")

    media_root = Path("backup_midias")
    media_root.mkdir(exist_ok=True)
    downloads: dict[str, dict] = {}
    failures: list[dict[str, str]] = []

    def save_media(url: str, folder: str) -> dict | None:
        url = normal_url(url)
        if url in downloads:
            return downloads[url]
        try:
            body, mime = fetch(url)
            digest = hashlib.sha256(body).hexdigest()
            existing = next((p for p in media_root.rglob("*") if p.is_file() and hashlib.sha256(p.read_bytes()).hexdigest() == digest), None)
            path = existing
            if path is None:
                path = media_root / folder / safe_filename(url, mime)
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(body)
                log(f"  baixado {path} ({len(body):,} bytes)")
            rel = (Path("backup_midias") / path.relative_to(media_root)).as_posix()
            result = {"source_url": url, "local_path": rel, "bytes": len(body), "sha256": digest, "content_type": mime.split(";", 1)[0] or None}
            downloads[url] = result
            return result
        except Exception as exc:
            failures.append({"url": url, "erro": str(exc)})
            log(f"AVISO: falha de mídia {url}: {exc}")
            return None

    for record in records:
        for image in record.get("imagens") or []:
            if isinstance(image, dict) and image.get("imagem"):
                saved = save_media(str(image["imagem"]), "publications")
                if saved:
                    image["local_path"] = saved["local_path"]
                    image["sha256"] = saved["sha256"]
        if record.get("imagem_capa"):
            saved = save_media(str(record["imagem_capa"]), "publications")
            if saved:
                record["imagem_capa_local_path"] = saved["local_path"]
        parser = HTMLResources()
        parser.feed(str(record.get("texto") or ""))
        text_media = []
        for raw, hint in parser.urls:
            url = urljoin(api_base, html.unescape(raw).strip())
            parts = urlsplit(url)
            if parts.scheme not in {"http", "https"}:
                continue
            suffix = Path(parts.path).suffix.lower()
            cloudinary = "res.cloudinary.com" in parts.netloc.lower()
            if not (cloudinary or suffix in DOC_EXTS or suffix in IMAGE_EXTS):
                continue
            folder = "documents" if suffix in DOC_EXTS else ("embedded" if hint == "embedded" or suffix in IMAGE_EXTS else "publications")
            saved = save_media(url, folder)
            text_media.append({"tipo": folder, **(saved or {"source_url": normal_url(url)})})
        record["midias_no_texto"] = text_media

    snapshot = {
        "backup_criado_em": datetime.now(timezone.utc).isoformat(),
        "origem_api": list_url,
        "quantidade_publicacoes": len(records),
        "quantidade_midias_baixadas": len(downloads),
        "falhas_download_midias": failures,
        "limites_conhecidos": LIMITES,
        "publicacoes": records,
    }
    Path("backup_publicacoes.json").write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    sql = ["-- Dados públicos acessíveis via backup_producao.py.", "-- FKs de accounts_user precisam existir no banco de destino.", "BEGIN;"]
    pub_cols = ["id", "titulo", "texto", "autor_id", "status", "aprovado_por_id", "data_atividade", "data_publicacao", "categoria", "motivo_rejeicao", "criado_em", "atualizado_em"]
    img_cols = ["id", "publicacao_id", "imagem", "descricao_acessivel", "autorizacao_confirmada"]
    comment_cols = ["id", "publicacao_id", "autor_id", "texto", "criado_em", "ativo"]
    for record in records:
        author = record.get("autor") or {}
        row = {key: record.get(key) for key in pub_cols}
        row["autor_id"] = author.get("id") if isinstance(author, dict) else None
        row["aprovado_por_id"] = record.get("aprovado_por")
        sql.append(insert("publications_publication", pub_cols, row))
        for image in record.get("imagens") or []:
            if isinstance(image, dict):
                local = image.get("local_path")
                image_name = f"publications/{Path(local).name}" if local else image.get("imagem")
                sql.append(insert("publications_publicationimage", img_cols, {
                    "id": image.get("id"), "publicacao_id": record.get("id"), "imagem": image_name,
                    "descricao_acessivel": image.get("descricao_acessivel"),
                    "autorizacao_confirmada": image.get("autorizacao_confirmada"),
                }))
        for comment in record.get("comentarios") or []:
            if isinstance(comment, dict):
                comment_author = comment.get("autor") or {}
                sql.append(insert("publications_comment", comment_cols, {
                    "id": comment.get("id"), "publicacao_id": record.get("id"),
                    "autor_id": comment_author.get("id") if isinstance(comment_author, dict) else None,
                    "texto": comment.get("texto"), "criado_em": comment.get("criado_em"), "ativo": comment.get("ativo", True),
                }))
    sql.extend(["COMMIT;", ""])
    Path("backup_publicacoes.sql").write_text("\n".join(sql), encoding="utf-8")
    log(f"Backup: {len(records)} publicação(ões), {len(downloads)} mídia(s), {len(failures)} falha(s).")
    log("Arquivos: backup_publicacoes.json, backup_publicacoes.sql, backup_midias/")
    if not records:
        log("AVISO: a API pública não retornou publicações.")
        return 2
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        log("Backup interrompido.")
        raise SystemExit(130)
    except Exception as exc:
        log(f"ERRO: {exc}")
        raise SystemExit(1)
