import hashlib
import logging
import secrets
from datetime import timedelta
import requests
from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework.exceptions import APIException
from .models import AccountToken

logger = logging.getLogger(__name__)


class MailUnavailable(APIException):
    status_code = 503
    default_detail = 'Não foi possível enviar o e-mail. Tente novamente mais tarde.'


def _deliver_via_webhook(subject, body, recipient, webhook_url, webhook_secret):
    response = requests.post(
        webhook_url,
        json={
            'secret': webhook_secret,
            'to': recipient,
            'subject': subject,
            'body': body,
            'sender_name': 'PET-Saúde GT 03',
        },
        timeout=getattr(settings, 'EMAIL_TIMEOUT', 15),
    )
    if 200 <= response.status_code < 300:
        try:
            data = response.json()
            if isinstance(data, dict) and data.get('ok') is True:
                return True
        except ValueError:
            pass
    logger.error('Falha no envio de e-mail via webhook. status=%s', response.status_code)
    return False


def _deliver_via_resend(subject, body, recipient, api_key):
    api_url = getattr(settings, 'RESEND_API_URL', 'https://api.resend.com/emails')
    response = requests.post(
        api_url,
        headers={
            'Authorization': f'Bearer {api_key}',
            'Content-Type': 'application/json',
        },
        json={
            'from': settings.DEFAULT_FROM_EMAIL,
            'to': [recipient],
            'subject': subject,
            'text': body,
        },
        timeout=getattr(settings, 'EMAIL_TIMEOUT', 15),
    )
    if 200 <= response.status_code < 300:
        return True
    logger.error('Falha no envio de e-mail via Resend. status=%s', response.status_code)
    return False


def deliver(subject, body, recipient):
    if not recipient:
        return False

    if settings.EMAIL_BACKEND != 'django.core.mail.backends.locmem.EmailBackend':
        webhook_url = getattr(settings, 'MAIL_WEBHOOK_URL', '')
        if webhook_url:
            try:
                webhook_secret = getattr(settings, 'MAIL_WEBHOOK_SECRET', '')
                return _deliver_via_webhook(subject, body, recipient, webhook_url, webhook_secret)
            except Exception as error:
                logger.error('Falha no envio de e-mail via webhook. tipo=%s', type(error).__name__)
                return False

        resend_api_key = getattr(settings, 'RESEND_API_KEY', '')
        if resend_api_key:
            try:
                return _deliver_via_resend(subject, body, recipient, resend_api_key)
            except Exception as error:
                logger.error('Falha no envio de e-mail via Resend. tipo=%s', type(error).__name__)
                return False

    # Never report a console/dummy delivery as success in production.
    if not settings.DEBUG and settings.EMAIL_BACKEND in (
        'django.core.mail.backends.console.EmailBackend', 'django.core.mail.backends.dummy.EmailBackend',
    ):
        logger.error('SMTP não configurado para envio em produção.')
        return False
    try:
        return send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [recipient], fail_silently=False) == 1
    except Exception as error:
        # Keep the diagnostic useful without logging credentials or message contents.
        logger.error('Falha no envio de e-mail. tipo=%s', type(error).__name__)
        return False


def send_account_link(user, purpose):
    raw = secrets.token_urlsafe(32)
    hours = 24 if purpose == 'confirm' else 1
    AccountToken.objects.filter(user=user, purpose=purpose).delete()
    AccountToken.objects.create(user=user, purpose=purpose,
        digest=hashlib.sha256(raw.encode()).hexdigest(), expires_at=timezone.now() + timedelta(hours=hours))
    route = 'confirmar-email' if purpose == 'confirm' else 'redefinir-senha'
    title = 'Confirme seu e-mail' if purpose == 'confirm' else 'Redefina sua senha'
    link = f'{settings.FRONTEND_URL.rstrip("/")}/{route}?token={raw}'
    if not deliver(f'{title} | PET-Saúde GT 03',
        f'Olá {user.first_name},\n\n{title}: {link}\n\nEste link vale por {hours} hora(s) e só pode ser usado uma vez.\nSe não solicitou, ignore este e-mail.', user.email):
        raise MailUnavailable()
