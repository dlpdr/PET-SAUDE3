# PET-Saúde — Portal Institucional (GT 03)

Portal oficial do **PET-Saúde GT 03** (Informação e Saúde Digital), parceria entre a **UNIVASF** e a **Prefeitura Municipal de Afrânio**, para divulgação de ações comunitárias, cartilhas educativas e produção científica em saúde digital.

O projeto foi estruturado de forma desacoplada (frontend em Next.js e API REST em Django) para que outros Grupos de Trabalho (GTs) possam cloná-lo e adaptá-lo à própria identidade institucional e infraestrutura.

## Arquitetura e Estrutura do Repositório

- [`frontend/`](frontend/): Aplicação web em **Next.js 16**, **React 19**, **Tailwind CSS 4** e **TipTap** (deploy na **Vercel**). Utiliza os Route Handlers internos `/api/[...slug]` e `/media/[...path]` como proxy no mesmo domínio do frontend.
- [`backend/`](backend/): API REST em **Django 5.2**, **Django REST Framework** e **SimpleJWT** (deploy no **Render**, banco **PostgreSQL / Neon** e mídias no **Cloudinary**). Há [`Procfile`](Procfile) e [`build.sh`](build.sh) tanto na raiz quanto em [`backend/`](backend/) para suportar deploy com *Root Directory* na raiz ou em `backend/`.
- [`.github/workflows/`](.github/workflows/):
  - [`validate.yml`](.github/workflows/validate.yml) — CI de validação (backend em SQLite e PostgreSQL 16 + frontend).
  - [`deploy.yml`](.github/workflows/deploy.yml) — deploy do backend no Render.
  - [`deploy-frontend.yml`](.github/workflows/deploy-frontend.yml) — validação e deploy do frontend na Vercel.
  - [`backup-producao.yml`](.github/workflows/backup-producao.yml) — backup semanal das publicações públicas.
  - [`backup-completo-drive.yml`](.github/workflows/backup-completo-drive.yml) — backup semanal completo (banco + Cloudinary) no Google Drive.
- [`backup_producao.py`](backup_producao.py), [`backup_completo_drive.py`](backup_completo_drive.py), [`scripts/google_apps_script_drive_backup.gs`](scripts/google_apps_script_drive_backup.gs) e [`tests/`](tests/): scripts e testes automatizados das rotinas de backup.

## Executar e Validar Localmente

Consulte o passo a passo completo em [`GUIA_VALIDACAO_E_PUBLICACAO.md`](GUIA_VALIDACAO_E_PUBLICACAO.md).

Resumo rápido a partir da raiz do repositório (com ambiente virtual Python ativado):

```powershell
# Backend local sem banco externo (SQLite + e-mails no console)
python backend/manage.py migrate --settings=pet_saude_backend.development_settings
python backend/manage.py runserver 127.0.0.1:8000 --settings=pet_saude_backend.development_settings

# Testes do backend e verificação de migrações
python backend/manage.py test accounts publications --settings=pet_saude_backend.test_settings
python backend/manage.py makemigrations --check --dry-run --settings=pet_saude_backend.test_settings

# Testes dos scripts de backup
python -m unittest discover -s tests

# Frontend
cd frontend
npm ci
npm run dev

# Validação do frontend
npm run lint
npm test
npx tsc --noEmit
npm run build
```

## Como Clonar e Adaptar para Outro GT

Ao reutilizar este repositório para outro Grupo de Trabalho, revise os três pontos abaixo:

### 1. Variáveis de ambiente (`.env` / Render / Vercel)

Copie [`backend/.env.example`](backend/.env.example) para `backend/.env` e [`frontend/.env.example`](frontend/.env.example) para `frontend/.env.local` (sem nunca commitar arquivos `.env`). Configure:

- **Backend:** `SECRET_KEY` (forte, mínimo 50 caracteres), `DEBUG=False` em produção, `DATABASE_URL` (PostgreSQL/Neon) ou variáveis `DB_*`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL` (HTTPS em produção).
- **Frontend:** `BACKEND_API_URL` (ex.: `https://sua-api.onrender.com/api/`), `SITE_URL` (origem pública HTTPS), `NEXT_PUBLIC_CONTACT_EMAIL` (opcional).
- **Google OAuth (opcional):** `GOOGLE_CLIENT_ID` (backend) e `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (frontend) com o mesmo *Web Client ID*.
- **E-mail transacional (backend):** defina **um** dos provedores abaixo (em ordem de prioridade):
  1. `MAIL_WEBHOOK_URL` e `MAIL_WEBHOOK_SECRET` (webhook HTTPS, ex.: Google Apps Script + Gmail);
  2. `RESEND_API_KEY` (API HTTPS do Resend, recomendada em planos sem saída SMTP);
  3. `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_SSL` **ou** `EMAIL_USE_TLS`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` e `DEFAULT_FROM_EMAIL`.

### 2. Identidade visual e textos institucionais (GT 03 / Afrânio / UNIVASF)

Substitua as marcas, cores e textos específicos do GT 03 nos arquivos abaixo:

- **Logos e paleta:**
  - `frontend/public/logos/` (`petsaude.png`, `afranio.png`, `univasf.png`)
  - `frontend/src/app/globals.css` (variáveis `--color-brand-*`)
- **Textos, links institucionais e metadados no frontend:**
  - `frontend/src/app/layout.tsx`
  - `frontend/src/app/page.tsx`
  - `frontend/src/app/sobre/page.tsx`
  - `frontend/src/app/login/page.tsx`
  - `frontend/src/app/register/page.tsx`
  - `frontend/src/app/perfil/page.tsx`
  - `frontend/src/app/publicacoes/layout.tsx`
  - `frontend/src/app/publicacoes/page.tsx`
  - `frontend/src/app/publicacoes/[id]/layout.tsx`
  - `frontend/src/app/dashboard/layout.tsx`
  - `frontend/src/app/dashboard/admin/page.tsx`
  - `frontend/src/app/dashboard/admin/monitores/page.tsx`
  - `frontend/src/app/dashboard/monitor/page.tsx`
  - `frontend/src/app/dashboard/monitor/nova-publicacao/page.tsx`
  - `frontend/src/components/BrandLockup.tsx`
  - `frontend/src/components/Navbar.tsx`
  - `frontend/src/components/SiteChrome.tsx`
  - `frontend/src/components/AccountAction.tsx`
  - `frontend/src/components/RichTextEditor.tsx`
- **Assuntos e remetentes de e-mail no backend:**
  - `backend/accounts/mail.py`
  - `backend/accounts/views.py`
  - `backend/publications/views.py`
  - `backend/pet_saude_backend/settings.py`
  - `backend/pet_saude_backend/development_settings.py`

### 3. URLs e referências de infraestrutura específicas do GT 03

Atualize antes de ativar deploy e backups no novo repositório:

- [`.github/workflows/deploy-frontend.yml`](.github/workflows/deploy-frontend.yml): `PRODUCTION_URL` e a verificação pós-deploy do HTML da página inicial.
- [`backup_producao.py`](backup_producao.py): constante `API_BASE`.
- [`backend/pet_saude_backend/settings.py`](backend/pet_saude_backend/settings.py): fallback padrão de `CORS_ALLOWED_ORIGINS`.
- [`scripts/google_apps_script_drive_backup.gs`](scripts/google_apps_script_drive_backup.gs): conta/pasta do Google Drive nos comentários e valor de `BACKUP_SECRET` (configure preferencialmente via *Propriedades do Script*).

## CI/CD e Publicação

- **Validação (`Validate project` — [`validate.yml`](.github/workflows/validate.yml)):** executa em pull requests, pushes na `main` e disparo manual. Valida o backend (`pip check`, `makemigrations --check --dry-run` e testes em SQLite e PostgreSQL 16) e o frontend (`npm run lint`, `npm test` e `npm run build`).
- **Backend (`Deploy Backend to Render` — [`deploy.yml`](.github/workflows/deploy.yml)):** executa em pushes na `main` que alteram `backend/**` ou disparo manual. Depende da aprovação de `validate.yml` e dispara `RENDER_DEPLOY_HOOK_URL` se o secret estiver configurado; caso contrário, utiliza o auto-deploy do Render integrado ao GitHub.
- **Frontend (`Deploy frontend to Vercel` — [`deploy-frontend.yml`](.github/workflows/deploy-frontend.yml)):** executa em pushes na `main` que alteram `frontend/**` ou o próprio workflow, ou disparo manual. Executa `lint`, `test`, `tsc --noEmit` e `build`; quando os secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` e `VERCEL_PROJECT_ID` estão configurados, publica em produção na Vercel e verifica a URL configurada.

## Backups

### Backup das Publicações em Produção

O workflow **Backup das publicações em produção** ([`.github/workflows/backup-producao.yml`](.github/workflows/backup-producao.yml)) consulta a API pública semanalmente (segunda-feira às 03:00 UTC) ou via disparo manual (**Actions → Run workflow**). Os artifacts `backup-pet-saude-<número da execução>` ficam disponíveis por 90 dias.

Para executar localmente (Python 3.11+, apenas biblioteca padrão):

```powershell
python .\backup_producao.py
```

A primeira chamada pode aguardar cerca de 50 segundos durante o *cold start* do Render (há novas tentativas automáticas). O script gera `backup_publicacoes.json`, `backup_publicacoes.sql` e `backup_midias/`. Por consumir apenas a API pública, não inclui rascunhos, publicações pendentes/rejeitadas nem dados privados de contas; curtidas são exportadas apenas como contagem, e o SQL pressupõe a existência dos usuários referenciados no banco de destino.

### Backup Completo no Google Drive (Contas + Todas as Publicações + Mídias)

Para manter uma cópia integral e privada (incluindo contas de usuários, hashes de senha, rascunhos, pendentes, rejeitadas, curtidas, comentários e todas as mídias do Cloudinary), utilize o workflow **Backup completo para Google Drive** ([`.github/workflows/backup-completo-drive.yml`](.github/workflows/backup-completo-drive.yml)) em conjunto com [`backup_completo_drive.py`](backup_completo_drive.py):

- **Destino privado:** envia os arquivos diretamente para a pasta `PET-Saude-Backups/` no Google Drive da conta oficial via Web App do Google Apps Script ([`scripts/google_apps_script_drive_backup.gs`](scripts/google_apps_script_drive_backup.gs)), sem gerar artifacts públicos no GitHub.
- **Banco de dados (`banco_de_dados/`):** gera um `.zip` semanal (segunda-feira às 04:00 UTC ou disparo manual) com `database_full.json`, `database_full.sql` e `cloudinary_manifest.json`, mantendo os 12 snapshots mais recentes.
- **Mídias (`midias_cloudinary/`):** sincroniza de forma incremental os arquivos `media/` do Cloudinary sem duplicar arquivos já salvos.
- **Secrets necessários no GitHub (`Settings → Secrets and variables → Actions`):**
  - `BACKUP_DATABASE_URL`
  - `BACKUP_CLOUDINARY_CLOUD_NAME`
  - `BACKUP_CLOUDINARY_API_KEY`
  - `BACKUP_CLOUDINARY_API_SECRET`
  - `BACKUP_DRIVE_WEBHOOK_URL`
  - `BACKUP_DRIVE_WEBHOOK_SECRET`
