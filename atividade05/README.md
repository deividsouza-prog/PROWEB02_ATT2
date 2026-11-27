# Atividade 05 — Upload de arquivos (Supabase Storage) e e-mail (Resend)

Parte da **Atividade 04** (NestJS + TypeORM + JWT em cookie httpOnly, Tarefas e Projetos) e segue o
**Roteiro da Aula 06/11**: anexar arquivo a uma tarefa, guardar no bucket do Supabase e enviar
e-mail ao criar a tarefa.

## Como rodar

```bash
# 1) Postgres + frontend (porta 5173)
docker compose up --build -d

# 2) Backend (porta 3000)
cd backend-final
cp .env.example .env        # depois preencha as chaves (veja abaixo)
npm install
npm run migration:run       # cria usuarios/projetos/tarefas e a coluna anexoUrl
npm run start:dev
```

> Se o banco de outra atividade ainda estiver rodando (container `web2-todo-db`), pare-o:
> `docker rm -f web2-todo-db`.

### Configurando o `.env`

| Variável | Para quê |
|---|---|
| `JWT_SECRET` | assinatura do token (qualquer texto) |
| `SUPABASE_URL` | URL do projeto (Project Settings → API) |
| `SUPABASE_SERVICE_KEY` | **service_role key** — segredo, só no backend |
| `SUPABASE_BUCKET` | nome do bucket (padrão `anexos`) — crie-o como **público** no Supabase |
| `RESEND_API_KEY` | API key do Resend |
| `MAIL_FROM` | remetente (`Tarefas <onboarding@resend.dev>`) |

- O `.env` está no `.gitignore`. Nunca coloque a `service_role` no frontend.
- Sem as chaves do Supabase a API sobe normalmente; só o upload responde **500** com mensagem clara.
- Sem `RESEND_API_KEY` a API só registra um aviso e **não** envia e-mail.
- Sem domínio próprio, o Resend só envia de `onboarding@resend.dev` para o **e-mail da sua conta**.
  Para ver o e-mail chegar, cadastre-se no sistema com o mesmo e-mail da sua conta Resend.

## O que foi acrescentado em relação à Atividade 04

**Backend**
- `storage/` — `StorageService.enviar()`: cliente Supabase criado sob demanda, nome do arquivo
  aleatório (`tarefas/<uuid>.<ext>`, nunca o nome original), devolve a URL pública.
- `mail/` — `MailService.tarefaCriada()`: cliente Resend criado sob demanda; título escapado no HTML.
- `Tarefa.anexoUrl` (coluna nullable) + migration `AddAnexoUrl`.
- `POST /api/tarefas/:id/anexo` (multipart, campo `arquivo`): `FileInterceptor` em memória +
  `ParseFilePipe` com `MaxFileSizeValidator` (5 MB) e `FileTypeValidator` (png, jpg, webp, gif, pdf).
- `POST /api/tarefas` agora repassa o e-mail do JWT (`req.user.email`) ao service, que dispara o e-mail
  **sem `await`** (`.catch` só registra a falha) — a resposta não espera o Resend.
- `main.ts` e `data-source.ts` carregam o `.env` com `dotenv`.

**Frontend**
- `enviarAnexo()` em `api.js` (envia `FormData`, sem definir `Content-Type`).
- Botão 📎 em cada tarefa e link “ver anexo” quando há `anexoUrl`.
- `nginx.conf` com `client_max_body_size 6m` (o padrão de 1 MB barraria anexos de até 5 MB).

## Testar

**Automático** (API rodando):
```bash
cd backend-final
npm run test:api                  # sem Supabase: confere validações e o 500 "Supabase não configurado"
TEST_SUPABASE=1 npm run test:api  # com o .env preenchido: exige o upload real (201 + anexoUrl)
```

**curl** (cookie jar: `-c` grava, `-b` envia):
```bash
curl -i -X POST http://localhost:3000/api/auth/register -H "Content-Type: application/json" \
  -d '{"email":"prof@uncisal.edu.br","senha":"senha123"}'
curl -i -c cookies.txt -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"prof@uncisal.edu.br","senha":"senha123"}'
curl -i -b cookies.txt -X POST http://localhost:3000/api/tarefas -H "Content-Type: application/json" \
  -d '{"titulo":"Tarefa com anexo"}'                       # dispara o e-mail
curl -i -b cookies.txt -X POST http://localhost:3000/api/tarefas/1/anexo \
  -F "arquivo=@/caminho/para/imagem.png"                   # NÃO defina Content-Type na mão
curl -s -b cookies.txt http://localhost:3000/api/tarefas   # tarefa vem com anexoUrl
```
No Postman: Body → form-data, chave `arquivo` do tipo **File**.

**Erros esperados:** sem cookie → 401 · arquivo > 5 MB ou tipo não permitido → 400 ·
tarefa inexistente → 404 · sem o `.env` do Supabase → 500 com mensagem clara.

**No navegador:** http://localhost:5173 → login → clipe 📎 numa tarefa → “ver anexo”.

## Decisões de implementação

- O interceptor tem um limite de 10 MB só como trava de memória; a regra de 5 MB é do
  `ParseFilePipe`, que devolve **400** (como no roteiro).
- O SDK do Resend devolve `{ error }` em vez de lançar exceção; o `MailService` converte em
  exceção para o `.catch` do service registrar.
- Reenviar um anexo substitui a `anexoUrl`; o arquivo antigo permanece no bucket (limpeza fora do escopo).

## Checklist do roteiro
1. Tipo e tamanho validados ✔ · 2. Nome aleatório ✔ · 3. Bucket (produção) ✔ · 4. Segredos no `.env` ✔ ·
5. E-mail via API sem bloquear ✔ · 6. Remetente fixo (domínio verificado só em produção) ✔
