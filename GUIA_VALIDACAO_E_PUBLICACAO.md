# Guia de Validação e Publicação — PET-Saúde

Este guia descreve como instalar, testar, executar localmente e publicar o portal PET-Saúde. Todos os comandos partem da **raiz do repositório**.

## 1. Instalar e testar o backend

Crie e ative um ambiente virtual Python (3.11 ou 3.12) na raiz do repositório:

```powershell
# Windows (PowerShell)
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Instale e verifique as dependências:

```powershell
python -m pip install -r backend/requirements.txt
python -m pip check
```

Resultado esperado: instalação sem erros e `No broken requirements found`.

Execute a suíte de testes do backend (SQLite em memória e e-mail simulado em memória):

```powershell
python backend/manage.py test accounts publications --settings=pet_saude_backend.test_settings
```

Verifique se modelos e migrações estão sincronizados:

```powershell
python backend/manage.py makemigrations --check --dry-run --settings=pet_saude_backend.test_settings
```

Resultado esperado: `OK` nos testes e `No changes detected` nas migrações.

Para testar também os scripts de backup completo:

```powershell
python -m unittest discover -s tests
```

## 2. Validar o frontend

```powershell
cd frontend
npm ci
npm run lint
npm test
npx tsc --noEmit
npm run build
```

> Em Windows PowerShell com política restrita a scripts `.ps1`, use `npm.cmd` e `npx.cmd`.

Resultado esperado: ESLint sem erros, testes unitários aprovados (`tests/media-url.test.cjs` e `tests/session.test.cjs`), verificação TypeScript sem erros e build concluído.

## 3. Executar localmente

Você pode rodar o backend de duas formas:

### Opção A — Modo rápido (SQLite + e-mail no console)

Não exige PostgreSQL nem servidor SMTP. Ideal para desenvolvimento e testes iniciais:

```powershell
python backend/manage.py migrate --settings=pet_saude_backend.development_settings
python backend/manage.py createsuperuser --settings=pet_saude_backend.development_settings
python backend/manage.py runserver 127.0.0.1:8000 --settings=pet_saude_backend.development_settings
```

Os e-mails de confirmação e redefinição de senha são impressos diretamente no terminal do Django. Não utilize `development_settings` em produção.

### Opção B — Modo integrado com PostgreSQL

1. Copie [`backend/.env.example`](backend/.env.example) para `backend/.env` e configure `DATABASE_URL` **ou** `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` e `DB_PORT`, além de `DEBUG=True` e `FRONTEND_URL=http://localhost:3000`.
2. Antes de migrar um banco que já possua usuários, verifique duplicidade de e-mails: a migração `accounts/0002_accounttoken.py` adiciona uma restrição única para e-mails não vazios (ignorando maiúsculas/minúsculas). Não remova contas automaticamente.
3. Execute as migrações e suba o servidor:

```powershell
python backend/manage.py migrate
python backend/manage.py createsuperuser
python backend/manage.py runserver 127.0.0.1:8000
```

> **Atenção:** no Django Admin, atribua `role=admin` à conta administradora de teste — os campos `is_superuser` e `role` são distintos. Use essa conta para criar monitores pelo painel ou pelo Admin.

### Subir o frontend

Em outro terminal, configure `frontend/.env.local` a partir de [`frontend/.env.example`](frontend/.env.example) (use `BACKEND_API_URL=http://127.0.0.1:8000/api/` e `SITE_URL=http://localhost:3000`) e inicie o servidor:

```powershell
cd frontend
npm run dev
```

Acesse `http://localhost:3000`.

## 4. Roteiro de teste manual no navegador

Use apenas contas e conteúdo de teste:

1. Cadastre visitante; confirme que não entra antes de confirmar o e-mail. No ambiente local, copie o link do terminal do backend, abra e clique em confirmar. O segundo uso deve falhar.
2. Solicite reenvio e recuperação de senha. Confira link expirado, senha fraca e confirmação diferente. A nova senha deve funcionar e a antiga não.
3. Entre por nome de usuário e por e-mail. Saia e confira que o painel protegido volta ao login.
4. Como monitor, crie rascunho com imagens e descrições. Edite e envie para análise. Confira a data da atividade e o limite de cinco imagens.
5. Como admin, revise o conteúdo, rejeite com motivo e confira o aviso no painel do monitor. Corrija, reenvie e aprove. Confira as notificações de e-mail e o aviso quando o envio falha.
6. Como visitante, confira que rascunhos/pendentes não aparecem no acervo e não podem ser abertos por ID. Tente acessar os painéis: o acesso deve ser negado.
7. Curta, recarregue, descurta e comente. Os números devem persistir e o autor/data devem aparecer corretamente.
8. Confira busca, categorias e paginação com mais de nove publicações. Confira estatísticas do administrador.
9. Teste no celular ou em largura de 375px; confira menu, formulários, teclado, foco, imagens, mensagens de erro e compartilhamento.
10. Se Google OAuth estiver configurado, teste primeira entrada, nova entrada na mesma conta e conta inativa. Contas locais existentes não são vinculadas automaticamente pelo e-mail.

## 5. Configurar e-mail e Google OAuth

### Envio de e-mail (backend)

O envio em [`backend/accounts/mail.py`](backend/accounts/mail.py) segue esta ordem de prioridade em produção:

1. **Webhook HTTPS (`MAIL_WEBHOOK_URL` + `MAIL_WEBHOOK_SECRET`):** permite envio gratuito via HTTPS (ex.: Google Apps Script + Gmail) para qualquer destinatário.
2. **Resend API (`RESEND_API_KEY`):** envio via API HTTPS do Resend (recomendado em planos como o Render Free, onde portas SMTP são bloqueadas).
3. **SMTP tradicional:** preencha `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` e `DEFAULT_FROM_EMAIL`. Para porta `465`, use `EMAIL_USE_SSL=True` e `EMAIL_USE_TLS=False`; para porta `587`, normalmente `EMAIL_USE_SSL=False` e `EMAIL_USE_TLS=True`. **Nunca** habilite SSL e STARTTLS simultaneamente.

Em produção, `FRONTEND_URL` deve ser a URL HTTPS pública do portal, pois os links de confirmação e redefinição de senha usam essa variável. Sem provedor configurado, `DEBUG=False` impede que o console seja tratado como envio bem-sucedido e o cadastro falha com mensagem clara.

### Google OAuth (opcional)

1. Crie um cliente OAuth do tipo **Web** no Google Cloud e autorize as origens JavaScript (`http://localhost:3000` em dev e o domínio HTTPS em produção).
2. Configure o **mesmo** Web Client ID em `GOOGLE_CLIENT_ID` (backend) e `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (frontend). Não coloque *client secret* no frontend.
3. Como variáveis `NEXT_PUBLIC_*` são embutidas no build do Next.js, reinicie `npm run dev` localmente ou faça novo deploy após alterá-las.

## 6. Publicação em produção (Render + Neon + Cloudinary + Vercel)

Esta é a topologia usada por padrão no repositório:

1. **Banco e mídias:** crie um banco PostgreSQL gerenciado (ex.: Neon) e obtenha `DATABASE_URL`; crie uma conta no Cloudinary e obtenha `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` e `CLOUDINARY_API_SECRET`.
2. **Backend no Render:** crie o Web Service conectado ao repositório (o [`build.sh`](build.sh) e o [`Procfile`](Procfile) funcionam tanto com *Root Directory* na raiz quanto em `backend/`). Configure as variáveis:
   - `DEBUG=False`
   - `SECRET_KEY` (mínimo 50 caracteres aleatórios)
   - `DATABASE_URL`
   - `ALLOWED_HOSTS` e `CORS_ALLOWED_ORIGINS` (incluindo o domínio da Vercel)
   - `FRONTEND_URL` (URL HTTPS pública do frontend)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - Provedor de e-mail (`MAIL_WEBHOOK_URL`/`MAIL_WEBHOOK_SECRET`, `RESEND_API_KEY` ou SMTP) e `DEFAULT_FROM_EMAIL`
   - `GOOGLE_CLIENT_ID` (se usar login com Google)
3. **Pré-verificações antes de liberar um novo ambiente ou migração:**
   - Execute `python backend/manage.py check_release` (valida configurações críticas e e-mails duplicados sem alterar dados).
   - Execute `python backend/manage.py check --deploy` e revise os avisos.
   - Revise `python backend/manage.py migrate --plan` antes de aplicar migrações em um banco com dados existentes.
4. **Frontend na Vercel:** importe o repositório apontando *Root Directory* para `frontend` e configure:
   - `BACKEND_API_URL=https://DOMINIO-DO-BACKEND/api/`
   - `SITE_URL=https://DOMINIO-DO-FRONTEND`
   - `NEXT_PUBLIC_CONTACT_EMAIL` (opcional)
   - `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (opcional)
5. **Secrets opcionais no GitHub Actions:**
   - `RENDER_DEPLOY_HOOK_URL` (usado por [`deploy.yml`](.github/workflows/deploy.yml) quando não depender apenas do auto-deploy do Render).
   - `VERCEL_TOKEN`, `VERCEL_ORG_ID` e `VERCEL_PROJECT_ID` (usados por [`deploy-frontend.yml`](.github/workflows/deploy-frontend.yml) para publicar via GitHub Actions). Atualize também `PRODUCTION_URL` no workflow para o domínio do novo GT.
6. **Publicação coordenada e homologação:** sempre publique novas migrações e endpoints do backend antes do frontend que depende deles. Depois, valide HTTPS, imagens no Cloudinary, metadados de compartilhamento (Open Graph), envio de e-mails e ausência de tracebacks públicos.

> **Alternativa (VPS própria):** caso o outro GT prefira hospedar o backend em VPS com NGINX + Gunicorn, configure `TRUST_PROXY_HTTPS=True` apenas se o proxy sobrescrever o cabeçalho `X-Forwarded-Proto`, e valide o redirecionamento antes de ativar `SECURE_SSL_REDIRECT=True`.

## Referências técnicas

- [Versões suportadas do Django (5.2 LTS)](https://www.djangoproject.com/download/)
- [Django REST Framework 3.16](https://www.django-rest-framework.org/community/3.16-announcement/)
- [Configurações do Simple JWT](https://django-rest-framework-simplejwt.readthedocs.io/en/stable/settings.html)
- [Google Identity Services](https://developers.google.com/identity/gsi/web/reference/js-reference)
