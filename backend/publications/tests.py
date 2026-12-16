from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase
from .models import Publication
from unittest.mock import patch


class PublicationFlowTests(APITestCase):
    def setUp(self):
        users = get_user_model()
        self.monitor = users.objects.create_user(username='monitor', role='monitor')
        self.visitor = users.objects.create_user(username='visitor', role='visitante_registrado')
        self.admin = users.objects.create_user(username='admin', role='admin')
        self.draft = Publication.objects.create(titulo='Rascunho', texto='Texto', autor=self.monitor)
        self.published = Publication.objects.create(titulo='Atividade', texto='Texto',
            categoria='Ação Comunitária', autor=self.monitor, status='publicado', data_publicacao=timezone.now())

    def test_visitor_cannot_create_publication(self):
        self.client.force_authenticate(self.visitor)
        response = self.client.post('/api/publications/manage/', {
            'titulo': 'Tentativa', 'texto': 'Texto', 'categoria': 'Artigo Acadêmico'})
        self.assertEqual(response.status_code, 403)

    def test_monitor_cannot_self_approve(self):
        self.client.force_authenticate(self.monitor)
        response = self.client.patch(f'/api/publications/manage/{self.draft.id}/', {'status': 'publicado'})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.post(f'/api/publications/manage/{self.draft.id}/approve/').status_code, 403)

    def test_public_list_excludes_drafts_even_for_admin(self):
        self.client.force_authenticate(self.admin)
        response = self.client.get('/api/publications/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['count'], 1)
        self.assertEqual(response.data['results'][0]['id'], self.published.id)
        self.assertEqual(self.client.get(f'/api/publications/{self.draft.id}/').status_code, 200)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(f'/api/publications/{self.draft.id}/').status_code, 404)

    def test_pagination_and_search(self):
        for index in range(10):
            Publication.objects.create(titulo=f'Cartilha {index}', texto='Texto', autor=self.monitor,
                status='publicado', categoria='Cartilha Educativa', data_publicacao=timezone.now())
        response = self.client.get('/api/publications/', {'categoria': 'Cartilha Educativa'})
        self.assertEqual(response.data['count'], 10)
        self.assertEqual(len(response.data['results']), 9)
        response = self.client.get('/api/publications/', {'categoria': 'Cartilha Educativa', 'page': 2})
        self.assertEqual(len(response.data['results']), 1)
        self.assertEqual(self.client.get('/api/publications/', {'search': 'Atividade'}).data['count'], 1)

    def test_rejection_and_resubmission(self):
        self.client.force_authenticate(self.admin)
        url = f'/api/publications/manage/{self.draft.id}/reject/'
        self.assertEqual(self.client.post(url, {'motivo': '  '}).status_code, 400)
        self.assertEqual(self.client.post(url, {'motivo': 'Rever texto'}).status_code, 200)
        self.client.force_authenticate(self.monitor)
        response = self.client.patch(f'/api/publications/manage/{self.draft.id}/', {'texto': 'Corrigido', 'status': 'pendente'})
        self.assertEqual(response.status_code, 200)
        self.draft.refresh_from_db()
        self.assertEqual(self.draft.status, 'pendente')
        self.assertIsNone(self.draft.motivo_rejeicao)

    def test_comment_shape_and_like_persistence(self):
        self.client.force_authenticate(self.visitor)
        url = f'/api/publications/{self.published.id}/'
        self.assertEqual(self.client.post(url + 'comments/', {'texto': '   '}).status_code, 400)
        response = self.client.post(url + 'comments/', {'texto': 'Comentário real'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['autor']['id'], self.visitor.id)
        self.assertIn('criado_em', response.data)
        self.assertEqual(self.client.post(url + 'like/').status_code, 200)
        detail = self.client.get(url).data
        self.assertTrue(detail['is_liked'])
        self.assertEqual(detail['likes_count'], 1)
        self.assertEqual(detail['comments_count'], 1)
        self.assertEqual(self.client.post(url + 'unlike/').status_code, 200)
        self.assertEqual(self.client.get(url).data['likes_count'], 0)

    def test_stats_require_admin(self):
        self.client.force_authenticate(self.monitor)
        self.assertEqual(self.client.get('/api/publications/manage/stats/').status_code, 403)
        self.client.force_authenticate(self.admin)
        response = self.client.get('/api/publications/manage/stats/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['total_publicadas'], 1)
        self.assertEqual(response.data['total_usuarios'], 3)

    @patch('publications.views.deliver', return_value=True)
    def test_approval_sends_email(self, deliver):
        self.client.force_authenticate(self.admin)
        response = self.client.post(f'/api/publications/manage/{self.draft.id}/approve/')
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['email_sent'])
        self.assertIn(self.draft.titulo, deliver.call_args.args[1])

    @patch('publications.views.deliver', return_value=False)
    def test_failed_notification_does_not_hide_rejection(self, deliver):
        self.client.force_authenticate(self.admin)
        response = self.client.post(f'/api/publications/manage/{self.draft.id}/reject/', {'motivo': 'Corrigir conteúdo'})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data['email_sent'])
        self.draft.refresh_from_db()
        self.assertEqual(self.draft.status, 'rejeitado')
        self.assertIn('Corrigir conteúdo', deliver.call_args.args[1])

    def test_monitor_editing_published_returns_to_pending_queue(self):
        self.client.force_authenticate(self.monitor)
        response = self.client.patch(
            f'/api/publications/manage/{self.published.id}/',
            {'titulo': 'Atividade Editada', 'texto': 'Texto revisado'},
        )
        self.assertEqual(response.status_code, 200)
        self.published.refresh_from_db()
        self.assertEqual(self.published.titulo, 'Atividade Editada')
        self.assertEqual(self.published.status, 'pendente')

    def test_admin_can_edit_before_and_after_approval(self):
        original_date = self.published.data_publicacao
        self.client.force_authenticate(self.admin)

        # Edit already published without taking it offline or losing publication date
        resp_pub = self.client.patch(
            f'/api/publications/manage/{self.published.id}/',
            {'titulo': 'Atividade Ajustada pelo Admin', 'categoria': 'Notícias gerais'},
        )
        self.assertEqual(resp_pub.status_code, 200)
        self.published.refresh_from_db()
        self.assertEqual(self.published.status, 'publicado')
        self.assertEqual(self.published.titulo, 'Atividade Ajustada pelo Admin')
        self.assertEqual(self.published.categoria, 'Notícias gerais')
        self.assertEqual(self.published.data_publicacao, original_date)

        # Edit pending publication keeping status or publishing immediately
        pending = Publication.objects.create(
            titulo='Pendente', texto='Inicial', categoria='Ação educativa', autor=self.monitor, status='pendente'
        )
        resp_pend = self.client.patch(
            f'/api/publications/manage/{pending.id}/',
            {'texto': '<p>Texto revisado</p>', 'status': 'pendente'},
        )
        self.assertEqual(resp_pend.status_code, 200)
        pending.refresh_from_db()
        self.assertEqual(pending.status, 'pendente')

        resp_approve_edit = self.client.patch(
            f'/api/publications/manage/{pending.id}/',
            {'titulo': 'Pendente Aprovada', 'status': 'publicado'},
        )
        self.assertEqual(resp_approve_edit.status_code, 200)
        pending.refresh_from_db()
        self.assertEqual(pending.status, 'publicado')
        self.assertIsNotNone(pending.data_publicacao)
        self.assertEqual(pending.aprovado_por, self.admin)

    def test_html_sanitization_preserves_safe_formatting_and_legacy_text(self):
        self.client.force_authenticate(self.admin)
        rich_html = (
            '<p style="text-align: center"><strong style="color: #E85D22">Título</strong> '
            '<span style="font-family: Georgia, serif">Texto</span></p>'
            '<p>[[imagem:1]]</p>'
            '<script>alert(1)</script><p onclick="steal()">Limpo</p>'
            '<a href="javascript:alert(1)">Ruim</a><a href="https://afranio.pe.gov.br">Bom</a>'
        )
        resp = self.client.patch(
            f'/api/publications/manage/{self.draft.id}/',
            {'texto': rich_html},
        )
        self.assertEqual(resp.status_code, 200)
        self.draft.refresh_from_db()
        self.assertNotIn('<script>', self.draft.texto)
        self.assertNotIn('onclick', self.draft.texto)
        self.assertNotIn('javascript:', self.draft.texto)
        self.assertIn('[[imagem:1]]', self.draft.texto)
        self.assertIn('https://afranio.pe.gov.br', self.draft.texto)
        self.assertIn('font-family: Georgia, serif', self.draft.texto)

        # Plain text without HTML stays intact
        resp_plain = self.client.patch(
            f'/api/publications/manage/{self.draft.id}/',
            {'texto': 'Texto simples 100% preservado.\nSegunda linha.'},
        )
        self.assertEqual(resp_plain.status_code, 200)
        self.draft.refresh_from_db()
        self.assertEqual(self.draft.texto, 'Texto simples 100% preservado.\nSegunda linha.')

    def test_replace_cover_and_remove_extra_image_on_edit(self):
        import tempfile
        from io import BytesIO
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        from .models import PublicationImage

        def make_img(name, color):
            buf = BytesIO()
            Image.new('RGB', (32, 32), color=color).save(buf, format='JPEG')
            buf.seek(0)
            return SimpleUploadedFile(name, buf.read(), content_type='image/jpeg')

        self.client.force_authenticate(self.admin)
        with tempfile.TemporaryDirectory() as tmpdir:
            with override_settings(MEDIA_ROOT=tmpdir):
                cover = PublicationImage.objects.create(
                    publicacao=self.draft, imagem=make_img('capa1.jpg', 'blue'), descricao_acessivel='Imagem de capa'
                )
                extra = PublicationImage.objects.create(
                    publicacao=self.draft, imagem=make_img('extra1.jpg', 'red'), descricao_acessivel='Extra 1'
                )
                resp = self.client.patch(
                    f'/api/publications/manage/{self.draft.id}/',
                    {
                        'imagem_capa': make_img('capa2.jpg', 'green'),
                        'remover_imagens_ids': [extra.id],
                    },
                    format='multipart',
                )
                self.assertEqual(resp.status_code, 200)
                imgs = list(self.draft.imagens.order_by('id'))
                self.assertEqual(len(imgs), 1)
                self.assertEqual(imgs[0].id, cover.id)
                self.assertIn('capa2', imgs[0].imagem.name)

    def test_admin_save_and_approve_rejected_updates_date_and_ignores_storage_delete_error(self):
        from datetime import timedelta
        from .models import PublicationImage

        old_date = timezone.now() - timedelta(days=15)
        rejected = Publication.objects.create(
            titulo='Rejeitada',
            texto='<p>Inicial</p>',
            categoria='Outro',
            autor=self.monitor,
            status='rejeitado',
            motivo_rejeicao='Faltava imagem',
            data_publicacao=old_date,
            aprovado_por=self.admin,
        )
        img_to_remove = PublicationImage.objects.create(
            publicacao=rejected,
            imagem='publications/fake.jpg',
            descricao_acessivel='Remover',
        )

        self.client.force_authenticate(self.admin)
        with patch('django.db.models.fields.files.FieldFile.delete', side_effect=RuntimeError('Cloudinary timeout')):
            resp = self.client.patch(
                f'/api/publications/manage/{rejected.id}/',
                {
                    'titulo': 'Aprovada na Edição',
                    'categoria': 'Educação permanente',
                    'texto': '<p>Texto corrigido pelo admin</p>',
                    'status': 'publicado',
                    'remover_imagens_ids': [img_to_remove.id],
                },
                format='json',
            )
        self.assertEqual(resp.status_code, 200)
        rejected.refresh_from_db()
        self.assertEqual(rejected.status, 'publicado')
        self.assertIsNone(rejected.motivo_rejeicao)
        self.assertGreater(rejected.data_publicacao, old_date)
        self.assertEqual(rejected.aprovado_por, self.admin)
        self.assertEqual(rejected.imagens.count(), 0)

    def test_public_list_avoids_n_plus_one_and_preserves_counts(self):
        from django.db import connection
        from django.test.utils import CaptureQueriesContext
        from .models import Comment, Like, PublicationImage

        target_pub = None
        for idx in range(9):
            pub = Publication.objects.create(
                titulo=f'Otimizada {idx}',
                texto='<p>Conteúdo</p>',
                categoria='Notícias gerais',
                autor=self.monitor,
                status='publicado',
                data_publicacao=timezone.now(),
            )
            PublicationImage.objects.create(publicacao=pub, imagem=f'publications/c_{idx}.jpg', descricao_acessivel='Capa')
            PublicationImage.objects.create(publicacao=pub, imagem=f'publications/e_{idx}.jpg', descricao_acessivel='Extra')
            if idx == 8:
                target_pub = pub

        Like.objects.create(publicacao=target_pub, usuario=self.visitor)
        Like.objects.create(publicacao=target_pub, usuario=self.admin)
        Comment.objects.create(publicacao=target_pub, autor=self.visitor, texto='Ativo 1', ativo=True)
        Comment.objects.create(publicacao=target_pub, autor=self.admin, texto='Ativo 2', ativo=True)
        Comment.objects.create(publicacao=target_pub, autor=self.monitor, texto='Inativo', ativo=False)

        self.client.force_authenticate(None)
        with CaptureQueriesContext(connection) as anon_ctx:
            anon_resp = self.client.get('/api/publications/', {'ordering': '-data_publicacao'})
        self.assertEqual(anon_resp.status_code, 200)
        self.assertLessEqual(len(anon_ctx), 5)

        first_anon = anon_resp.data['results'][0]
        self.assertEqual(first_anon['id'], target_pub.id)
        self.assertEqual(first_anon['likes_count'], 2)
        self.assertEqual(first_anon['comments_count'], 2)
        self.assertFalse(first_anon['is_liked'])
        self.assertIn('publications/c_8.jpg', first_anon['imagem_capa'])

        self.client.force_authenticate(self.visitor)
        with CaptureQueriesContext(connection) as auth_ctx:
            auth_resp = self.client.get('/api/publications/', {'ordering': '-data_publicacao'})
        self.assertEqual(auth_resp.status_code, 200)
        self.assertLessEqual(len(auth_ctx), 5)
        self.assertTrue(auth_resp.data['results'][0]['is_liked'])
