# Controle de Cobrança

Aplicação web para acompanhamento de títulos protestados, cobrança interna e externa, histórico por cliente, importação de planilhas e exportação de fechamento.

## Arquivos do projeto

- `worker.js` — Código do Cloudflare Worker com a rota `/api/db`, integração ao Cloudflare KV e interface web.
- `wrangler.jsonc` — Exemplo de configuração de referência para o Cloudflare Worker e binding `KV`.

## Configuração na Cloudflare

1. Crie um **Namespace KV** no painel da Cloudflare.
2. Crie ou abra o projeto em **Workers e Pages** conectado a este repositório do GitHub.
3. Em **Encadernações** (Bindings), adicione um binding do tipo **KV** com o nome `KV` apontando para o namespace criado.
4. Em **Configurações** (Settings) > **Variáveis e segredos**, adicione a variável `SENHA_ACESSO` com a senha de acesso do sistema.
5. Envie as alterações para o ramo principal (`main`) no GitHub para disparar a publicação.
