#!/usr/bin/env python3
"""Full PET-Saude GT 03 backup (Neon PostgreSQL + Cloudinary) to private Google Drive."""

from __future__ import annotations

import argparse
import base64
from datetime import datetime, timezone
import io
import json
import os
from pathlib import Path
import sys
import time
import zipfile

import cloudinary
import cloudinary.api
import psycopg
import requests

APP_TABLES_ORDER = [
    "auth_group",
    "accounts_user",
    "accounts_user_groups",
    "accounts_user_user_permissions",
    "accounts_accounttoken",
    "publications_publication",
    "publications_publicationimage",
    "publications_comment",
    "publications_like",
    "django_admin_log",
    "django_session",
]

SYSTEM_TABLES = {
    "django_migrations",
    "django_content_type",
    "auth_permission",
    "auth_group_permissions",
}

MAX_MEDIA_UPLOAD_BYTES = 30 * 1024 * 1024  # keep comfortable margin below Apps Script 50 MB limit
RETRY_DELAYS = (0, 3, 8, 15)


def log(message: str) -> None:
    print(message, flush=True)


def get_env(primary: str, fallback: str | None = None, required: bool = True) -> str:
    value = os.environ.get(primary, "").strip()
    if not value and fallback:
        value = os.environ.get(fallback, "").strip()
    if required and not value:
        names = f"{primary} (ou {fallback})" if fallback else primary
        raise RuntimeError(f"Variável de ambiente obrigatória ausente: {names}")
    return value


def sql_value(value) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "TRUE" if value else "FALSE"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, (dict, list)):
        text = json.dumps(value, ensure_ascii=False)
    else:
        text = str(value)
    text = text.replace("\x00", "")
    return "'" + text.replace("'", "''") + "'"


def build_restore_sql(
    tables_data: dict[str, dict],
    sequences: list[dict],
) -> str:
    lines = [
        "-- Backup completo PET-Saude GT 03 (Neon PostgreSQL).",
        "-- Execute sobre um schema inicializado com 'python manage.py migrate'.",
        "BEGIN;",
        "SET CONSTRAINTS ALL DEFERRED;",
        "",
    ]
    for table, info in tables_data.items():
        cols: list[str] = info["columns"]
        rows: list[dict] = info["rows"]
        if not rows or not cols:
            continue
        col_sql = ", ".join(f'"{c}"' for c in cols)
        lines.append(f'-- {table} ({len(rows)} registro(s))')
        for row in rows:
            vals = ", ".join(sql_value(row.get(c)) for c in cols)
            lines.append(f'INSERT INTO "{table}" ({col_sql}) VALUES ({vals});')
        lines.append("")

    if sequences:
        lines.append("-- Sequencias PostgreSQL")
        for seq in sequences:
            seq_name = seq["sequence"]
            last_val = seq["last_value"]
            is_called = "true" if seq["is_called"] else "false"
            lines.append(
                f"SELECT setval({sql_value(seq_name)}, {int(last_val)}, {is_called});"
            )
        lines.append("")

    lines.extend(["COMMIT;", ""])
    return "\n".join(lines)


def discover_target_tables(conn) -> list[str]:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT tablename
            FROM pg_tables
            WHERE schemaname = 'public'
            ORDER BY tablename;
            """
        )
        all_public = [r[0] for r in cur.fetchall()]

    ordered: list[str] = [t for t in APP_TABLES_ORDER if t in all_public]
    for t in all_public:
        if t not in ordered and t not in SYSTEM_TABLES:
            ordered.append(t)
    return ordered


def export_database(database_url: str) -> tuple[dict, list[dict], list[dict]]:
    tables_data: dict[str, dict] = {}
    sequences: list[dict] = []
    migrations: list[dict] = []

    with psycopg.connect(database_url, connect_timeout=30) as conn:
        target_tables = discover_target_tables(conn)
        with conn.cursor() as cur:
            for table in target_tables:
                cur.execute(
                    """
                    SELECT column_name
                    FROM information_schema.columns
                    WHERE table_schema = 'public' AND table_name = %s
                    ORDER BY ordinal_position;
                    """,
                    (table,),
                )
                cols = [r[0] for r in cur.fetchall()]
                if not cols:
                    continue
                order_col = "id" if "id" in cols else cols[0]
                col_sql = ", ".join(f'"{c}"' for c in cols)
                cur.execute(f'SELECT {col_sql} FROM "{table}" ORDER BY "{order_col}";')
                rows = [dict(zip(cols, r)) for r in cur.fetchall()]
                tables_data[table] = {"columns": cols, "rows": rows}

                if "id" in cols:
                    cur.execute(
                        "SELECT pg_get_serial_sequence(%s, 'id');",
                        (f'public."{table}"',),
                    )
                    seq_row = cur.fetchone()
                    seq_name = seq_row[0] if seq_row else None
                    if seq_name:
                        cur.execute(f"SELECT last_value, is_called FROM {seq_name};")
                        last_value, is_called = cur.fetchone()
                        sequences.append(
                            {
                                "table": table,
                                "sequence": seq_name,
                                "last_value": int(last_value),
                                "is_called": bool(is_called),
                            }
                        )

            cur.execute(
                """
                SELECT to_regclass('public.django_migrations') IS NOT NULL;
                """
            )
            if cur.fetchone()[0]:
                cur.execute(
                    "SELECT id, app, name, applied FROM django_migrations ORDER BY id;"
                )
                migrations = [
                    {"id": r[0], "app": r[1], "name": r[2], "applied": r[3]}
                    for r in cur.fetchall()
                ]

    return tables_data, sequences, migrations


def list_cloudinary_media(cloud_name: str, api_key: str, api_secret: str) -> list[dict]:
    cloudinary.config(cloud_name=cloud_name, api_key=api_key, api_secret=api_secret)
    collected: list[dict] = []
    seen: set[tuple[str, str]] = set()

    for rtype in ("image", "raw", "video"):
        next_cursor = None
        while True:
            kwargs = {
                "type": "upload",
                "resource_type": rtype,
                "prefix": "media/",
                "max_results": 500,
            }
            if next_cursor:
                kwargs["next_cursor"] = next_cursor
            res = cloudinary.api.resources(**kwargs)
            for item in res.get("resources", []):
                key = (item.get("resource_type", rtype), item.get("public_id", ""))
                if key in seen or not key[1]:
                    continue
                seen.add(key)
                collected.append(
                    {
                        "public_id": item.get("public_id"),
                        "resource_type": item.get("resource_type", rtype),
                        "format": item.get("format") or "",
                        "bytes": int(item.get("bytes") or 0),
                        "etag": item.get("etag"),
                        "created_at": item.get("created_at"),
                        "secure_url": item.get("secure_url"),
                    }
                )
            next_cursor = res.get("next_cursor")
            if not next_cursor:
                break

    collected.sort(key=lambda x: str(x.get("public_id") or ""))
    return collected


def compute_drive_relative_path(public_id: str, asset_format: str) -> str:
    rel = str(public_id or "").replace("\\", "/").lstrip("/")
    if rel.startswith("media/"):
        rel = rel[len("media/") :]
    rel = rel.strip("/")
    fmt = str(asset_format or "").strip().lstrip(".").lower()
    if fmt and not rel.lower().endswith(f".{fmt}"):
        rel = f"{rel}.{fmt}"
    if not rel:
        raise ValueError(f"Caminho relativo inválido para public_id={public_id!r}")
    return rel


def build_db_zip(
    tables_data: dict[str, dict],
    sequences: list[dict],
    migrations: list[dict],
    media_manifest: list[dict],
    created_at: datetime,
) -> tuple[str, bytes]:
    stamp = created_at.strftime("%Y-%m-%d_%H%M%S_UTC")
    zip_name = f"backup_db_{stamp}.zip"

    db_payload = {
        "backup_created_at_utc": created_at.isoformat(),
        "table_counts": {k: len(v["rows"]) for k, v in tables_data.items()},
        "sequences": sequences,
        "django_migrations": migrations,
        "tables": {k: v["rows"] for k, v in tables_data.items()},
    }
    sql_text = build_restore_sql(tables_data, sequences)
    manifest_payload = {
        "backup_created_at_utc": created_at.isoformat(),
        "media_count": len(media_manifest),
        "total_bytes": sum(int(m.get("bytes") or 0) for m in media_manifest),
        "assets": media_manifest,
    }

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr(
            "database_full.json",
            json.dumps(db_payload, ensure_ascii=False, indent=2, default=str) + "\n",
        )
        zf.writestr("database_full.sql", sql_text)
        zf.writestr(
            "cloudinary_manifest.json",
            json.dumps(manifest_payload, ensure_ascii=False, indent=2, default=str) + "\n",
        )
    return zip_name, buf.getvalue()


def call_drive_webhook(
    webhook_url: str,
    webhook_secret: str,
    payload: dict,
    timeout: int = 120,
) -> dict:
    body = {**payload, "secret": webhook_secret}
    last_err: Exception | None = None
    for attempt, delay in enumerate(RETRY_DELAYS, 1):
        if delay:
            time.sleep(delay)
        try:
            resp = requests.post(
                webhook_url,
                json=body,
                timeout=timeout,
                allow_redirects=True,
            )
            if resp.status_code in {408, 429, 500, 502, 503, 504}:
                last_err = RuntimeError(
                    f"HTTP {resp.status_code} no webhook (tentativa {attempt})"
                )
                continue
            if resp.status_code < 200 or resp.status_code >= 300:
                raise RuntimeError(
                    f"Webhook retornou HTTP {resp.status_code} para action={payload.get('action')}"
                )
            try:
                data = resp.json()
            except ValueError as exc:
                raise RuntimeError(
                    f"Resposta não-JSON do webhook para action={payload.get('action')}"
                ) from exc
            if not isinstance(data, dict) or data.get("ok") is not True:
                err_msg = data.get("error") if isinstance(data, dict) else "resposta inválida"
                raise RuntimeError(
                    f"Webhook recusou action={payload.get('action')}: {err_msg}"
                )
            return data
        except requests.RequestException as exc:
            last_err = RuntimeError(f"Falha de rede no webhook ({type(exc).__name__})")
    raise RuntimeError(f"Webhook falhou após tentativas: {last_err}")


def download_bytes(url: str, timeout: int = 60) -> tuple[bytes, str]:
    last_err: Exception | None = None
    for delay in RETRY_DELAYS:
        if delay:
            time.sleep(delay)
        try:
            resp = requests.get(url, timeout=timeout)
            if resp.status_code in {408, 429, 500, 502, 503, 504}:
                last_err = RuntimeError(f"HTTP {resp.status_code}")
                continue
            resp.raise_for_status()
            ctype = resp.headers.get("Content-Type", "application/octet-stream").split(";", 1)[0]
            return resp.content, ctype
        except requests.RequestException as exc:
            last_err = RuntimeError(f"{type(exc).__name__}")
    raise RuntimeError(f"Falha ao baixar mídia ({last_err})")


def sync_cloudinary_media_to_drive(
    webhook_url: str,
    webhook_secret: str,
    media_manifest: list[dict],
    webhook_fn=call_drive_webhook,
    download_fn=download_bytes,
) -> dict[str, int]:
    listed = webhook_fn(webhook_url, webhook_secret, {"action": "list_media"})
    existing_files = listed.get("files") or {}
    if not isinstance(existing_files, dict):
        raise RuntimeError("list_media não retornou um dicionário de arquivos")

    uploaded = 0
    skipped = 0
    failed = 0

    for item in media_manifest:
        rel_path = compute_drive_relative_path(
            str(item.get("public_id") or ""),
            str(item.get("format") or ""),
        )
        expected_size = int(item.get("bytes") or 0)
        if expected_size > 0 and existing_files.get(rel_path) == expected_size:
            skipped += 1
            continue

        secure_url = str(item.get("secure_url") or "")
        if not secure_url:
            log(f"AVISO: mídia sem secure_url ignorada: {rel_path}")
            failed += 1
            continue

        try:
            content, content_type = download_fn(secure_url)
            if len(content) > MAX_MEDIA_UPLOAD_BYTES:
                log(
                    f"AVISO: mídia excede {MAX_MEDIA_UPLOAD_BYTES // (1024 * 1024)} MB ({rel_path}: {len(content)} bytes)"
                )
                failed += 1
                continue
            webhook_fn(
                webhook_url,
                webhook_secret,
                {
                    "action": "upload_media",
                    "relative_path": rel_path,
                    "content_type": content_type,
                    "content_base64": base64.b64encode(content).decode("ascii"),
                },
            )
            uploaded += 1
            log(f"  [MEDIA OK] {rel_path} ({len(content):,} bytes)")
        except Exception as exc:
            failed += 1
            log(f"  [MEDIA ERRO] {rel_path}: {exc}")

    return {"total": len(media_manifest), "uploaded": uploaded, "skipped": skipped, "failed": failed}


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Backup completo do Neon + Cloudinary para o Google Drive."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Gera e valida o pacote em memória sem enviar para o Google Drive.",
    )
    parser.add_argument(
        "--skip-media",
        action="store_true",
        help="Envia apenas o pacote do banco de dados (.zip), pulando a cópia das mídias.",
    )
    args = parser.parse_args()

    database_url = get_env("BACKUP_DATABASE_URL", "DATABASE_URL")
    cloud_name = get_env("BACKUP_CLOUDINARY_CLOUD_NAME", "CLOUDINARY_CLOUD_NAME")
    api_key = get_env("BACKUP_CLOUDINARY_API_KEY", "CLOUDINARY_API_KEY")
    api_secret = get_env("BACKUP_CLOUDINARY_API_SECRET", "CLOUDINARY_API_SECRET")
    max_keep = int(os.environ.get("BACKUP_MAX_KEEP", "12") or "12")

    log("1/4 Exportando tabelas do PostgreSQL (Neon)...")
    tables_data, sequences, migrations = export_database(database_url)
    for table, info in tables_data.items():
        log(f"  - {table}: {len(info['rows'])} registro(s)")

    log("2/4 Listando mídias do Cloudinary (prefix=media/)...")
    media_manifest = list_cloudinary_media(cloud_name, api_key, api_secret)
    total_media_bytes = sum(int(m.get("bytes") or 0) for m in media_manifest)
    log(f"  - {len(media_manifest)} arquivo(s) encontrado(s) ({total_media_bytes:,} bytes)")

    log("3/4 Empacotando backup completo do banco em ZIP...")
    created_at = datetime.now(timezone.utc)
    zip_name, zip_bytes = build_db_zip(
        tables_data, sequences, migrations, media_manifest, created_at
    )
    log(f"  - Pacote gerado: {zip_name} ({len(zip_bytes):,} bytes)")

    if args.dry_run:
        log("4/4 Modo --dry-run ativo: envio ao Google Drive ignorado.")
        return 0

    webhook_url = get_env("BACKUP_DRIVE_WEBHOOK_URL")
    webhook_secret = get_env("BACKUP_DRIVE_WEBHOOK_SECRET")

    log("4/4 Enviando backup para o Google Drive...")
    ping_res = call_drive_webhook(webhook_url, webhook_secret, {"action": "ping"})
    log(f"  - Pasta no Drive validada: {ping_res.get('folder')}")

    db_res = call_drive_webhook(
        webhook_url,
        webhook_secret,
        {
            "action": "upload_db",
            "filename": zip_name,
            "max_keep": max_keep,
            "content_base64": base64.b64encode(zip_bytes).decode("ascii"),
        },
    )
    log(
        f"  - Banco salvo no Drive: {db_res.get('name')} ({db_res.get('bytes')} bytes, removidos antigos={db_res.get('trashed_old', 0)})"
    )

    if args.skip_media:
        log("Sincronização de mídias pulada por --skip-media.")
        return 0

    stats = sync_cloudinary_media_to_drive(webhook_url, webhook_secret, media_manifest)
    log(
        "  - Mídias no Drive: "
        f"total={stats['total']}, enviadas={stats['uploaded']}, "
        f"ja_atualizadas={stats['skipped']}, falhas={stats['failed']}"
    )
    if stats["failed"] > 0:
        log("ERRO: uma ou mais mídias falharam durante a sincronização.")
        return 1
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
