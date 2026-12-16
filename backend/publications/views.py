from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Prefetch, Q
from django.utils import timezone
from rest_framework import viewsets, status, filters, pagination
from django.contrib.auth import get_user_model
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django_filters.rest_framework import DjangoFilterBackend
from .models import Publication, PublicationImage, Like, Comment
from .serializers import PublicationSerializer, CommentSerializer
from .permissions import IsAuthorOrAdmin, IsAdminUserRole
from accounts.mail import deliver


def _optimize_publication_read_queryset(queryset, user):
    qs = (
        queryset
        .select_related('autor')
        .prefetch_related(
            Prefetch(
                'imagens',
                queryset=PublicationImage.objects.order_by('id'),
                to_attr='prefetched_imagens',
            )
        )
        .annotate(
            _likes_count=Count('curtidas', distinct=True),
            _comments_count=Count('comentarios', filter=Q(comentarios__ativo=True), distinct=True),
        )
    )
    if user and user.is_authenticated:
        qs = qs.annotate(
            _is_liked=Exists(Like.objects.filter(publicacao_id=OuterRef('pk'), usuario=user))
        )
    return qs

class PublicationViewSet(viewsets.ModelViewSet):
    serializer_class = PublicationSerializer
    permission_classes = [IsAuthenticated, IsAuthorOrAdmin]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['status', 'categoria']
    search_fields = ['titulo', 'texto']
    ordering_fields = ['data_publicacao', 'criado_em']

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        return super().create(request, *args, **kwargs)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        return super().update(request, *args, **kwargs)

    def get_queryset(self):
        user = self.request.user
        queryset = Publication.objects.all()
        if self.action in ('update', 'partial_update'):
            queryset = queryset.select_for_update()
        if user.role != 'admin':
            queryset = queryset.filter(autor=user)
        if self.action in ('list', 'retrieve'):
            queryset = _optimize_publication_read_queryset(queryset, user)
        return queryset

    def perform_create(self, serializer):
        user = self.request.user
        req_status = self.request.data.get('status')
        
        if req_status in ['rascunho', 'pendente']:
            status_inicial = req_status
        else:
            status_inicial = 'pendente' if user.role == 'monitor' else 'publicado'

        data_publicacao = timezone.now() if status_inicial == 'publicado' else None

        serializer.save(
            autor=user,
            status=status_inicial,
            data_publicacao=data_publicacao
        )

    def perform_update(self, serializer):
        user = self.request.user
        instance = self.get_object()
        novo_status = serializer.validated_data.get('status', instance.status)

        if user.role != 'admin':
            if instance.status in ('publicado', 'rejeitado', 'pendente'):
                target_status = 'rascunho' if novo_status == 'rascunho' else 'pendente'
                serializer.save(status=target_status, motivo_rejeicao=None)
                return
            serializer.save()
            return

        save_kwargs = {}
        was_published = instance.status == 'publicado'
        if novo_status == 'publicado':
            save_kwargs['motivo_rejeicao'] = None
            if not was_published:
                save_kwargs['aprovado_por'] = user
                save_kwargs['data_publicacao'] = timezone.now()
            else:
                if not instance.aprovado_por:
                    save_kwargs['aprovado_por'] = user
                if not instance.data_publicacao:
                    save_kwargs['data_publicacao'] = timezone.now()
        elif novo_status == 'pendente':
            save_kwargs['motivo_rejeicao'] = None

        serializer.save(**save_kwargs)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUserRole])
    def approve(self, request, pk=None):
        publication = self.get_object()
        publication.status = 'publicado'
        publication.aprovado_por = request.user
        publication.data_publicacao = timezone.now()
        publication.motivo_rejeicao = None
        publication.save()
        email_sent = deliver('Publicação aprovada | PET-Saúde GT 03',
            f'Sua publicação "{publication.titulo}" foi aprovada e está disponível no portal.', publication.autor.email)
        return Response({'status': 'Publicação aprovada', 'email_sent': email_sent})

    @action(detail=True, methods=['post'], permission_classes=[IsAdminUserRole])
    def reject(self, request, pk=None):
        publication = self.get_object()
        motivo = request.data.get('motivo', '')
        if not isinstance(motivo, str) or not motivo.strip():
            return Response({'motivo': 'Informe o motivo da rejeição.'}, status=status.HTTP_400_BAD_REQUEST)
        motivo = motivo.strip()
        publication.status = 'rejeitado'
        publication.motivo_rejeicao = motivo
        publication.save()
        email_sent = deliver('Publicação precisa de correções | PET-Saúde GT 03',
            f'Sua publicação "{publication.titulo}" foi rejeitada.\n\nMotivo: {motivo}\n\nCorrija o conteúdo e envie novamente pelo painel.', publication.autor.email)
        return Response({'status': 'Publicação rejeitada', 'email_sent': email_sent})

    @action(detail=False, methods=['get'], permission_classes=[IsAdminUserRole])
    def pending(self, request):
        pending_pubs = _optimize_publication_read_queryset(
            Publication.objects.filter(status='pendente').order_by('criado_em'),
            request.user,
        )
        serializer = self.get_serializer(pending_pubs, many=True)
        return Response(serializer.data)

    @action(detail=False, methods=['get'], permission_classes=[IsAdminUserRole])
    def stats(self, request):
        publications = Publication.objects.all()
        users = get_user_model().objects.all()
        return Response({
            'total_publicacoes': publications.count(),
            'total_publicadas': publications.filter(status='publicado').count(),
            'total_pendentes': publications.filter(status='pendente').count(),
            'total_curtidas': Like.objects.count(),
            'total_comentarios': Comment.objects.filter(ativo=True).count(),
            'total_usuarios': users.count(),
            'total_monitores': users.filter(role='monitor', is_active=True).count(),
        })


class PublicPagination(pagination.PageNumberPagination):
    page_size = 9


class PublicPublicationViewSet(viewsets.ReadOnlyModelViewSet):
    pagination_class = PublicPagination
    serializer_class = PublicationSerializer
    permission_classes = [AllowAny]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['categoria']
    search_fields = ['titulo', 'texto', 'autor__first_name', 'autor__last_name']
    ordering_fields = ['data_publicacao']
    
    def get_queryset(self):
        user = self.request.user
        if self.action == 'list':
            qs = Publication.objects.filter(status='publicado').order_by('-data_publicacao', '-id')
        elif user.is_authenticated:
            if user.role == 'admin':
                qs = Publication.objects.all().order_by('-data_publicacao')
            else:
                qs = Publication.objects.filter(Q(status='publicado') | Q(autor=user)).order_by('-data_publicacao')
        else:
            qs = Publication.objects.filter(status='publicado').order_by('-data_publicacao')

        if self.action in ('list', 'retrieve'):
            return _optimize_publication_read_queryset(qs, user)
        return qs
        
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def like(self, request, pk=None):
        publication = self.get_object()
        like, created = Like.objects.get_or_create(publicacao=publication, usuario=request.user)
        if not created:
            return Response({'status': 'Você já curtiu esta publicação.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'status': 'Curtida adicionada.'})

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def unlike(self, request, pk=None):
        publication = self.get_object()
        try:
            like = Like.objects.get(publicacao=publication, usuario=request.user)
            like.delete()
            return Response({'status': 'Curtida removida.'})
        except Like.DoesNotExist:
            return Response({'status': 'Curtida não encontrada.'}, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['get', 'post'], permission_classes=[AllowAny])
    def comments(self, request, pk=None):
        publication = self.get_object()
        
        if request.method == 'GET':
            comments = publication.comentarios.filter(ativo=True).order_by('-criado_em')
            serializer = CommentSerializer(comments, many=True)
            return Response(serializer.data)
            
        elif request.method == 'POST':
            if not request.user.is_authenticated:
                return Response({'error': 'Você precisa estar logado para comentar.'}, status=status.HTTP_401_UNAUTHORIZED)
                
            texto = request.data.get('texto')
            if not isinstance(texto, str) or not texto.strip():
                return Response({'error': 'O texto do comentário é obrigatório.'}, status=status.HTTP_400_BAD_REQUEST)
                
            comment = Comment.objects.create(
                publicacao=publication,
                autor=request.user,
                texto=texto.strip()
            )
            serializer = CommentSerializer(comment)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
