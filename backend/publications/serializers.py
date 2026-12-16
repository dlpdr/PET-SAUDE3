import logging
from rest_framework import serializers
from .models import Publication, PublicationImage, Comment, Like
from .sanitize import sanitize_publication_html
from django.contrib.auth import get_user_model

User = get_user_model()
logger = logging.getLogger(__name__)


class UserSimpleSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'first_name', 'last_name', 'role', 'foto_perfil']


class CommentSerializer(serializers.ModelSerializer):
    autor = UserSimpleSerializer(read_only=True)

    class Meta:
        model = Comment
        fields = ['id', 'autor', 'texto', 'criado_em', 'ativo']
        read_only_fields = ['ativo']


class PublicationImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicationImage
        fields = ['id', 'imagem', 'descricao_acessivel', 'autorizacao_confirmada']


class PublicationSerializer(serializers.ModelSerializer):
    imagens = serializers.SerializerMethodField()
    autor = UserSimpleSerializer(read_only=True)
    imagem_capa = serializers.ImageField(
        write_only=True,
        required=False
    )
    novas_imagens = serializers.ListField(
        child=serializers.ImageField(),
        write_only=True,
        required=False
    )
    descricoes_imagens = serializers.ListField(
        child=serializers.CharField(max_length=255),
        write_only=True,
        required=False
    )
    remover_imagens_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False
    )

    likes_count = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()
    is_liked = serializers.SerializerMethodField()

    class Meta:
        model = Publication
        fields = [
            'id', 'titulo', 'texto', 'autor', 'status', 'aprovado_por',
            'data_atividade', 'data_publicacao', 'categoria', 'motivo_rejeicao',
            'imagens', 'imagem_capa', 'novas_imagens', 'descricoes_imagens',
            'remover_imagens_ids', 'criado_em', 'atualizado_em',
            'likes_count', 'comments_count', 'is_liked'
        ]
        read_only_fields = ['autor', 'aprovado_por', 'data_publicacao', 'motivo_rejeicao']

    def get_imagens(self, obj):
        ordered = getattr(obj, 'prefetched_imagens', None)
        if ordered is None:
            ordered = obj.imagens.order_by('id')
        return PublicationImageSerializer(ordered, many=True, context=self.context).data

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        prefetched = getattr(instance, 'prefetched_imagens', None)
        if prefetched is not None:
            first_img = prefetched[0] if prefetched else None
        else:
            first_img = instance.imagens.order_by('id').first()
        ret['imagem_capa'] = first_img.imagem.url if first_img and first_img.imagem else None
        return ret

    def get_likes_count(self, obj):
        if hasattr(obj, '_likes_count'):
            return obj._likes_count
        return obj.curtidas.count()

    def validate_texto(self, value):
        return sanitize_publication_html(value)

    def validate_status(self, value):
        request = self.context.get('request')
        if request and request.user.role != 'admin' and value not in ('rascunho', 'pendente'):
            raise serializers.ValidationError('Envie a publicação para aprovação.')
        return value

    def validate(self, attrs):
        remove_ids = set(attrs.get('remover_imagens_ids', []))
        if self.instance:
            existing_ids = list(self.instance.imagens.order_by('id').values_list('id', flat=True))
            valid_remove_ids = remove_ids.intersection(existing_ids)
            remaining_count = len([img_id for img_id in existing_ids if img_id not in valid_remove_ids])
            has_existing_cover = remaining_count > 0
        else:
            remaining_count = 0
            has_existing_cover = False

        has_new_cover = bool(attrs.get('imagem_capa'))
        capa_delta = 1 if (has_new_cover and not has_existing_cover) else 0
        novas_count = len(attrs.get('novas_imagens', []))
        if remaining_count + novas_count + capa_delta > 5:
            raise serializers.ValidationError({'novas_imagens': 'O limite é de cinco imagens por publicação.'})
        return attrs

    def get_comments_count(self, obj):
        if hasattr(obj, '_comments_count'):
            return obj._comments_count
        return obj.comentarios.filter(ativo=True).count()

    def get_is_liked(self, obj):
        if hasattr(obj, '_is_liked'):
            return bool(obj._is_liked)
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            return obj.curtidas.filter(usuario=request.user).exists()
        return False

    def create(self, validated_data):
        imagem_capa = validated_data.pop('imagem_capa', None)
        novas_imagens = validated_data.pop('novas_imagens', [])
        descricoes = validated_data.pop('descricoes_imagens', [])
        validated_data.pop('remover_imagens_ids', None)

        publicacao = super().create(validated_data)

        if imagem_capa:
            PublicationImage.objects.create(
                publicacao=publicacao,
                imagem=imagem_capa,
                descricao_acessivel='Imagem de capa',
                autorizacao_confirmada=True
            )

        for i, imagem in enumerate(novas_imagens):
            descricao = descricoes[i] if i < len(descricoes) else 'Sem descrição'
            PublicationImage.objects.create(
                publicacao=publicacao,
                imagem=imagem,
                descricao_acessivel=descricao,
                autorizacao_confirmada=True
            )

        return publicacao

    def update(self, instance, validated_data):
        imagem_capa = validated_data.pop('imagem_capa', None)
        novas_imagens = validated_data.pop('novas_imagens', [])
        descricoes = validated_data.pop('descricoes_imagens', [])
        remove_ids = validated_data.pop('remover_imagens_ids', [])

        publicacao = super().update(instance, validated_data)

        if remove_ids:
            for img in publicacao.imagens.filter(id__in=remove_ids):
                if img.imagem:
                    try:
                        img.imagem.delete(save=False)
                    except Exception as exc:
                        logger.warning('Falha ao excluir imagem %s do storage: %s', img.id, type(exc).__name__)
                img.delete()

        if imagem_capa:
            first_img = publicacao.imagens.order_by('id').first()
            if first_img:
                if first_img.imagem:
                    try:
                        first_img.imagem.delete(save=False)
                    except Exception as exc:
                        logger.warning('Falha ao excluir capa anterior %s do storage: %s', first_img.id, type(exc).__name__)
                first_img.imagem = imagem_capa
                if not first_img.descricao_acessivel:
                    first_img.descricao_acessivel = 'Imagem de capa'
                first_img.save()
            else:
                PublicationImage.objects.create(
                    publicacao=publicacao,
                    imagem=imagem_capa,
                    descricao_acessivel='Imagem de capa',
                    autorizacao_confirmada=True
                )

        for i, imagem in enumerate(novas_imagens):
            descricao = descricoes[i] if i < len(descricoes) else 'Sem descrição'
            PublicationImage.objects.create(
                publicacao=publicacao,
                imagem=imagem,
                descricao_acessivel=descricao,
                autorizacao_confirmada=True
            )

        return publicacao
