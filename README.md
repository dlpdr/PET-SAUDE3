# PET-SAUDE3

## Backup das Publicações em Produção

O workflow **Backup das publicações em produção** consulta a API pública semanalmente, toda segunda-feira às 03:00 UTC, e também pode ser iniciado manualmente. Para baixar o resultado, abra a aba **Actions**, selecione a execução do workflow e baixe o artifact `backup-pet-saude-<número da execução>`. Para iniciar uma execução manual, abra o workflow e clique em **Run workflow**. Os artifacts ficam disponíveis por 90 dias.

Para executar localmente, use Python 3.11 ou superior; o script usa apenas a biblioteca padrão, sem dependências adicionais:

```powershell
python .\backup_producao.py
```

A primeira chamada pode demorar cerca de 50 segundos enquanto o serviço Render sai do cold start. O script tenta novamente em caso de indisponibilidade. Ele gera `backup_publicacoes.json` com os registros e metadados expostos publicamente, `backup_publicacoes.sql` com INSERTs para publicações, imagens e comentários retornados pela API, e `backup_midias/` com as mídias encontradas. Como a API é pública, o backup não inclui rascunhos, publicações pendentes/rejeitadas ou dados privados de contas; as curtidas são exportadas apenas como contagem. O SQL também depende dos usuários referenciados já existirem no banco de destino.

Repositório principal do projeto PET Saúde.

## Estrutura
- `/frontend`: Aplicação Next.js (Vercel)
- `/backend`: API Django (AWS EC2)

## Executar e validar

Consulte [GUIA_VALIDACAO_E_PUBLICACAO.md](GUIA_VALIDACAO_E_PUBLICACAO.md) para instalar dependências, executar os testes e configurar o ambiente. O modo `pet_saude_backend.development_settings` permite desenvolvimento com SQLite e e-mails no console, sem banco externo.

O andamento, as validações realizadas e as pendências estão em [TASKS_STATUS.md](TASKS_STATUS.md).

## Publicação

O workflow `Validate project` verifica frontend e backend, incluindo testes com SQLite e PostgreSQL. O deploy do backend é manual em GitHub Actions, exige testes aprovados e confirmação de backup. Configure o ambiente GitHub `production` e os secrets necessários antes de acioná-lo. A integração do frontend com Vercel deve ser configurada no serviço.
