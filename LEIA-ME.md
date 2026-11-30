# Agenda da Equipe · 045nafoto

PWA para organizar os eventos e a escala dos fotógrafos.
O app fica no GitHub Pages e os dados ficam numa Planilha Google (Apps Script por baixo).

## Como funciona

**Administrador (você)**
- Calendário mensal completo, com navegação mês a mês. Toque num dia para ver os eventos dele.
- Eventos com nome, local, data, hora de início, hora de fim e uma breve descrição.
- **Repetir toda semana**: escolha os dias (ex.: domingo) e até quando. O app cria uma cópia igual para cada data.
  Na hora de editar ou excluir, dá para mudar "só este" ou "este e os próximos da série".
- **Aberto para inscrição**
  - Ligado: todos os fotógrafos veem o evento e podem pedir para participar.
  - Desligado: só quem você escalar vê o evento.
- Escala de cada evento: para cada fotógrafo, marque — / Inscrito / Confirmado.
- Aba **Próximos** com filtros (inscritos aguardando, sem equipe, abertos).
- **Admin delegado**: no cadastro do fotógrafo, ligue "Acesso de administrador". Ele entra com o mesmo e-mail e código, ganha o painel completo e uma aba "Minha agenda". Só o administrador principal dá/tira esse acesso, e admins delegados não veem o código nem editam outros admins.
- Aba **Equipe**: nome + e-mail. Cada pessoa recebe um código de 6 dígitos, e "Enviar acesso" monta a mensagem para o WhatsApp.

**Fotógrafo**
- Entra com o e-mail e o código.
- Vê uma lista por dia (sem o calendário completo), só com:
  - 🟢 **Confirmado**: está escalado e vê quem mais vai.
  - 🟠 **Aguardando**: se inscreveu e espera a sua decisão. Pode cancelar a inscrição.
  - 🔵 **Disponível**: o evento está aberto e ele toca em "Quero participar".
- Eventos fechados em que ele não está escalado não aparecem.

## Testar agora (modo demonstração)

Com `API_URL` vazio em `js/config.js`, o app usa dados de exemplo salvos no navegador.
- Admin: `admin@demo.com` / senha `admin`
- Fotógrafa: `ana@demo.com` / código `111111`

Para abrir no computador, rode isto dentro da pasta `agenda-045` e acesse http://localhost:8045:

```bash
python3 -m http.server 8045
```

## Colocar no ar

### 1. Planilha + Apps Script
1. Crie uma Planilha Google nova (ex.: "Agenda 045nafoto").
2. Menu **Extensões → Apps Script**. Apague o que estiver lá e cole o conteúdo inteiro de `apps-script/Code.gs`.
3. Crie um segundo arquivo de script chamado **Config** e cole `apps-script/Config.gs`, trocando e-mail, senha e nome do administrador principal.
4. Em **Configurações do projeto** (engrenagem), defina o fuso horário como `America/Sao_Paulo`.
5. Selecione a função `configurar` e clique em **Executar**. Autorize o acesso quando ele pedir.
   Isso cria as abas **Membros**, **Eventos** e **Escalas**.
6. **Implantar → Nova implantação → App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
7. Copie a URL que termina em `/exec`.

### 2. App no GitHub Pages
1. Cole a URL em `js/config.js` → `API_URL: 'https://script.google.com/macros/s/.../exec'`.
2. Crie um repositório no GitHub e envie todos os arquivos da pasta `agenda-045`.
3. Vá em **Settings → Pages → Branch: main / (root)** e salve.
4. O app vai ficar em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.
5. No celular, abra o link e escolha **Adicionar à tela inicial**. Ele passa a abrir como um aplicativo.

### Atualizações
- Se mudar `js/core.js` (as regras), rode `sh apps-script/gerar-code-gs.sh`.
  Depois cole o novo `Code.gs` (o arquivo Config fica como está) e faça **Implantar → Gerenciar implantações → Editar → Nova versão**.
  A URL não muda.
- Ao publicar uma versão nova do app, aumente `VERSAO` em `sw.js` para os celulares atualizarem o cache.

## Segurança (importante saber)
- O login do fotógrafo é e-mail + código. Quem tiver os dois consegue ver a agenda dele.
  Se alguém sair da equipe, desligue "Acesso ativo" ou gere um código novo.
- A senha do admin fica no Apps Script, que só a sua conta Google vê. Use uma senha que você não usa em outro lugar.
- A planilha não precisa ser compartilhada com ninguém. O app fala com ela pelo Apps Script.
- Você pode editar a planilha à mão, mas mantenha os títulos das colunas e os formatos (datas `AAAA-MM-DD`, horas `HH:MM`).

## Arquivos
| Arquivo | Para quê |
|---|---|
| `index.html`, `css/`, `js/app.js` | Interface |
| `js/core.js` | Regras (quem vê o quê, recorrência, inscrição). Usado no app demo e no Apps Script |
| `js/api.js` | Conversa com a planilha (ou com o modo demonstração) |
| `js/config.js` | URL da API |
| `apps-script/Code.gs` | Arquivo pronto para colar no Apps Script |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA (instalar no celular, ícone 045nafoto) |
