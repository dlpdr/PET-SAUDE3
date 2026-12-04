import logging
from rest_framework import generics
from rest_framework.permissions import AllowAny
from .models import User
from .serializers import RegisterSerializer
from django.db import transaction
from .mail import send_account_link, deliver
from .token_views import AccountThrottle

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer
    authentication_classes = []
    throttle_classes = [AccountThrottle]

    @transaction.atomic
    def perform_create(self, serializer):
        user = serializer.save()
        send_account_link(user, 'confirm')

import secrets
from django.core.mail import send_mail
from django.conf import settings
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests
from google.auth.exceptions import TransportError
from .permissions import IsAdminRole
from .serializers import MonitorSerializer

logger = logging.getLogger(__name__)

class MonitorListCreateView(generics.ListCreateAPIView):
    serializer_class = MonitorSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        return User.objects.filter(role='monitor')

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        temp_password = serializer.validated_data.pop('password', None) or secrets.token_urlsafe(16)
        user = serializer.save(
            role='monitor',
            criado_por=self.request.user
        )
        user.set_password(temp_password)
        user.save()

        email_sent = deliver('Sua conta de Monitor no PET-Saúde GT 03',
            f'Olá {user.first_name},\n\nSua conta de monitor foi criada.\nUsuário: {user.username}\nSenha temporária: {temp_password}\n\nEntre em {settings.FRONTEND_URL}/login e altere sua senha.', user.email)

        headers = self.get_success_headers(serializer.data)
        response_data = serializer.data
        response_data['temp_password'] = temp_password
        response_data['email_sent'] = email_sent
        return Response(response_data, status=201, headers=headers)

class GoogleLoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AccountThrottle]

    def post(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response({'detail': 'Login Google não configurado.'}, status=503)
        token = request.data.get('id_token')
        if not token:
            return Response({'error': 'id_token is required'}, status=400)
        try:
            idinfo = id_token.verify_oauth2_token(
                token, google_requests.Request(), settings.GOOGLE_CLIENT_ID, clock_skew_in_seconds=10
            )
            if not idinfo.get('email_verified'):
                return Response({'detail': 'O e-mail Google precisa estar verificado.'}, status=400)
            email = idinfo['email']
            first_name = idinfo.get('given_name', '')
            last_name = idinfo.get('family_name', '')
            username = 'google_' + secrets.token_hex(12)

            subject = idinfo.get('sub')
            if not subject:
                return Response({'detail': 'Identidade Google inválida.'}, status=400)
            user = User.objects.filter(google_subject=subject).first()
            created = user is None
            if created:
                if User.objects.filter(email__iexact=email).exists():
                    return Response({'detail': 'Já existe uma conta com este e-mail. Entre com sua senha ou use a recuperação de acesso.'}, status=409)
                user = User.objects.create_user(username=username, email=email, first_name=first_name,
                    last_name=last_name, role='visitante_registrado', google_subject=subject)
            if not user.is_active:
                return Response({'detail': 'Conta inativa.'}, status=403)
            if created:
                user.set_unusable_password()
                user.save(update_fields=['password'])

            refresh = RefreshToken.for_user(user)
            return Response({
                'refresh': str(refresh),
                'access': str(refresh.access_token),
                'user': {
                    'id': user.id,
                    'username': user.username,
                    'email': user.email,
                    'role': user.role,
                },
                'role': user.role,
            })
        except ValueError:
            return Response({'detail': 'O token do Google é inválido ou expirou.'}, status=400)
        except TransportError as error:
            # Record only the exception type. Transport exception text may include request details.
            logger.error('Falha de comunicação com a validação do Google. tipo=%s', type(error).__name__)
            return Response({'detail': 'Não foi possível validar o login com o Google agora. Tente novamente.'}, status=503)
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import update_session_auth_hash
from .serializers import ChangePasswordSerializer

class ChangePasswordView(generics.UpdateAPIView):
    serializer_class = ChangePasswordSerializer
    permission_classes = (IsAuthenticated,)

    def get_object(self, queryset=None):
        return self.request.user

    def update(self, request, *args, **kwargs):
        self.object = self.get_object()
        serializer = self.get_serializer(data=request.data)

        if serializer.is_valid():
            # Check old password
            if not self.object.check_password(serializer.validated_data["old_password"]):
                return Response({"old_password": ["Senha atual incorreta."]}, status=status.HTTP_400_BAD_REQUEST)

            # set_password also hashes the password that the user will get
            self.object.set_password(serializer.validated_data["new_password"])
            self.object.save()
            update_session_auth_hash(request, self.object)
            return Response({"message": "Senha atualizada com sucesso!"}, status=status.HTTP_200_OK)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


from .serializers import AdminUserSerializer, CurrentUserSerializer
from rest_framework.exceptions import ValidationError


class UserListView(generics.ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all().order_by('first_name', 'id')


from rest_framework.parsers import MultiPartParser, FormParser, JSONParser


class CurrentUserView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = CurrentUserSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_object(self):
        return self.request.user


class CurrentUserActivityView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from publications.models import Comment, Like

        user = request.user
        comments_qs = (
            Comment.objects.filter(autor=user, ativo=True, publicacao__status='publicado')
            .select_related('publicacao')
            .order_by('-criado_em')
        )
        likes_qs = (
            Like.objects.filter(usuario=user, publicacao__status='publicado')
            .select_related('publicacao')
            .order_by('-criado_em')
        )

        recent_comments = [
            {
                'id': comment.id,
                'texto': comment.texto,
                'criado_em': comment.criado_em,
                'publication_id': comment.publicacao_id,
                'publication_titulo': comment.publicacao.titulo,
                'publication_categoria': comment.publicacao.categoria,
            }
            for comment in comments_qs[:20]
        ]

        liked_publications = [
            {
                'id': like.publicacao_id,
                'titulo': like.publicacao.titulo,
                'categoria': like.publicacao.categoria,
                'data_publicacao': like.publicacao.data_publicacao,
                'curtido_em': like.criado_em,
            }
            for like in likes_qs[:20]
        ]

        return Response({
            'user': CurrentUserSerializer(user).data,
            'stats': {
                'comments_count': comments_qs.count(),
                'likes_count': likes_qs.count(),
            },
            'recent_comments': recent_comments,
            'liked_publications': liked_publications,
        })


class UserDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AdminUserSerializer
    queryset = User.objects.all()

    def perform_update(self, serializer):
        if self.get_object() == self.request.user and serializer.validated_data.get('role', 'admin') != 'admin':
            raise ValidationError({'role': 'Você não pode remover seu próprio acesso de administrador.'})
        serializer.save()

    def perform_destroy(self, instance):
        if instance == self.request.user:
            raise ValidationError({'detail': 'Você não pode excluir sua própria conta de administrador.'})
        instance.delete()
