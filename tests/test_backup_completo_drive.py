from datetime import datetime, timezone
import io
import json
import unittest
from unittest.mock import patch
import zipfile

import backup_completo_drive as backup


class TestBackupCompletoDrive(unittest.TestCase):
    def test_sql_value_handles_types_and_escaping(self):
        self.assertEqual(backup.sql_value(None), "NULL")
        self.assertEqual(backup.sql_value(True), "TRUE")
        self.assertEqual(backup.sql_value(False), "FALSE")
        self.assertEqual(backup.sql_value(42), "42")
        self.assertEqual(backup.sql_value("O'Reilly\x00"), "'O''Reilly'")

    def test_build_restore_sql_contains_deferred_inserts_and_setval(self):
        tables = {
            "accounts_user": {
                "columns": ["id", "username", "is_active"],
                "rows": [{"id": 7, "username": "maria's", "is_active": True}],
            },
            "publications_like": {
                "columns": ["id", "publicacao_id"],
                "rows": [],
            },
        }
        sequences = [
            {"table": "accounts_user", "sequence": "public.accounts_user_id_seq", "last_value": 7, "is_called": True}
        ]
        sql = backup.build_restore_sql(tables, sequences)
        self.assertIn("SET CONSTRAINTS ALL DEFERRED;", sql)
        self.assertIn('INSERT INTO "accounts_user" ("id", "username", "is_active") VALUES (7, \'maria\'\'s\', TRUE);', sql)
        self.assertNotIn("publications_like", sql)
        self.assertIn("SELECT setval('public.accounts_user_id_seq', 7, true);", sql)

    def test_build_db_zip_contains_expected_files(self):
        tables = {
            "accounts_user": {
                "columns": ["id", "username"],
                "rows": [{"id": 1, "username": "admin"}],
            }
        }
        sequences = [{"table": "accounts_user", "sequence": "public.accounts_user_id_seq", "last_value": 1, "is_called": True}]
        migrations = [{"id": 1, "app": "accounts", "name": "0001_initial", "applied": "2026-12-08"}]
        manifest = [{"public_id": "media/publications/foto_a", "resource_type": "image", "format": "jpg", "bytes": 1234, "secure_url": "https://example.com/a.jpg"}]
        created = datetime(2026, 12, 8, 12, 0, 0, tzinfo=timezone.utc)

        name, raw = backup.build_db_zip(tables, sequences, migrations, manifest, created)
        self.assertEqual(name, "backup_db_2026-12-08_120000_UTC.zip")
        with zipfile.ZipFile(io.BytesIO(raw), "r") as zf:
            self.assertEqual(
                sorted(zf.namelist()),
                ["cloudinary_manifest.json", "database_full.json", "database_full.sql"],
            )
            db_json = json.loads(zf.read("database_full.json").decode("utf-8"))
            self.assertEqual(db_json["table_counts"]["accounts_user"], 1)
            self.assertEqual(len(db_json["tables"]["accounts_user"]), 1)

    def test_compute_drive_relative_path(self):
        self.assertEqual(
            backup.compute_drive_relative_path("media/publications/foto_1", "jpg"),
            "publications/foto_1.jpg",
        )
        self.assertEqual(
            backup.compute_drive_relative_path("media/publications/foto_1.jpg", "jpg"),
            "publications/foto_1.jpg",
        )
        self.assertEqual(
            backup.compute_drive_relative_path("media/avatars/user_21", "PNG"),
            "avatars/user_21.png",
        )
        self.assertEqual(
            backup.compute_drive_relative_path("media/docs/arquivo.pdf", ""),
            "docs/arquivo.pdf",
        )

    def test_sync_cloudinary_media_to_drive_incremental(self):
        manifest = [
            {
                "public_id": "media/publications/ja_existe",
                "format": "jpg",
                "bytes": 100,
                "secure_url": "https://res.cloudinary.com/test/ja_existe.jpg",
            },
            {
                "public_id": "media/avatars/novo_avatar",
                "format": "png",
                "bytes": 250,
                "secure_url": "https://res.cloudinary.com/test/novo_avatar.png",
            },
        ]
        calls = []

        def fake_webhook(url, secret, payload):
            calls.append(payload)
            if payload["action"] == "list_media":
                return {"ok": True, "files": {"publications/ja_existe.jpg": 100}}
            if payload["action"] == "upload_media":
                return {"ok": True, "file_id": "abc", "relative_path": payload["relative_path"], "bytes": 250}
            raise AssertionError(f"Unexpected action {payload['action']}")

        def fake_download(url):
            self.assertEqual(url, "https://res.cloudinary.com/test/novo_avatar.png")
            return b"x" * 250, "image/png"

        stats = backup.sync_cloudinary_media_to_drive(
            "https://script.google.com/macros/s/fake/exec",
            "secret-xyz",
            manifest,
            webhook_fn=fake_webhook,
            download_fn=fake_download,
        )
        self.assertEqual(stats, {"total": 2, "uploaded": 1, "skipped": 1, "failed": 0})
        self.assertEqual([c["action"] for c in calls], ["list_media", "upload_media"])
        self.assertEqual(calls[1]["relative_path"], "avatars/novo_avatar.png")

    def test_call_drive_webhook_does_not_leak_secret_on_error(self):
        class FakeResp:
            status_code = 200

            def json(self):
                return {"ok": False, "error": "Acesso nao autorizado"}

        with patch("backup_completo_drive.requests.post", return_value=FakeResp()):
            with self.assertRaises(RuntimeError) as ctx:
                backup.call_drive_webhook(
                    "https://script.google.com/macros/s/fake/exec",
                    "SUPER_SECRET_SHOULD_NOT_LEAK",
                    {"action": "ping"},
                )
        self.assertNotIn("SUPER_SECRET_SHOULD_NOT_LEAK", str(ctx.exception))
        self.assertIn("Acesso nao autorizado", str(ctx.exception))


if __name__ == "__main__":
    unittest.main()
