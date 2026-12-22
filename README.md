# Mordomo Fiel — Finanças da Família

App de finanças para famílias, em modo escuro, que funciona no navegador e no celular.

**Como funciona para quem usa:**

1. Abre o link do app e toca em **Entrar com Google**.
2. Na primeira vez, o app cria sozinho uma planilha **"Mordomo Fiel — Finanças da Família"** no Google Drive da pessoa, com todas as abas prontas.
3. A pessoa lança tudo pelo app (botão **+**): gastos, dinheiro que entrou, contas a pagar, a receber, saldo das contas, cartões, compras do mercado, metas, dívidas, contas fixas, pauta da reunião e pendências.
4. Cada lançamento vai direto para a planilha dela. O painel mostra os números na hora.

Os dados ficam **só no Google Drive de cada pessoa**. O app não tem servidor nem banco de dados, e com a permissão que ele pede (`drive.file`) o Google só deixa o app ver a planilha que ele mesmo criou. Os outros arquivos da pessoa ficam fora do alcance dele.

## O que o painel mostra

- **Início:** saldo, entradas, gastos, contas a pagar, a receber, sobra prevista, momento mais apertado, reserva de emergência, contas dos próximos dias e últimos gastos.
- **Gastos:** por categoria, este mês × mês passado, alimentação, transporte, tipo de gasto, quem pagou, gasto acumulado e receitas × despesas mês a mês.
- **Pagar:** contas em aberto (com o botão **Paguei**, que marca como paga e já lança o gasto), previsão de caixa automática, saldos, cartões, dívidas e contas fixas.
- **Receber:** o que vai entrar (botão **Recebi**) e o que já entrou.
- **Compras:** gasto por produto, onde saiu mais barato e histórico de preço.
- **Reunião:** reunião semanal da família, metas e pendências.

---

## Como publicar (para o dono do repositório, uma vez só)

### 1. Criar o "Client ID" do Google (uns 10 minutos)

É isso que permite o botão "Entrar com Google".

1. Entre em <https://console.cloud.google.com/> e crie um projeto (ex.: "Financas da Familia").
2. **APIs e serviços > Biblioteca:** ative a **Google Sheets API** e a **Google Drive API**.
3. **APIs e serviços > Tela de consentimento OAuth** (ou "Google Auth Platform"):
   - Tipo de usuário: **Externo**.
   - Nome do app, seu e-mail de suporte e de contato.
   - Em **Escopos / Acesso a dados**, adicione só `.../auth/drive.file`. Ele é um escopo "não sensível", então o Google não exige verificação do app.
   - Em **Público**, clique em **Publicar app** (sair do modo "Teste"). Enquanto estiver em teste, só os e-mails que você cadastrar como testadores conseguem entrar (até 100).
4. **Credenciais > Criar credenciais > ID do cliente OAuth:**
   - Tipo: **Aplicativo da Web**.
   - **Origens JavaScript autorizadas:** `https://owellingtonlimagestor-alt.github.io`
   - Salve e copie o **ID do cliente** (termina com `.apps.googleusercontent.com`).
5. Abra o arquivo [`config.js`](config.js) e troque `COLE_AQUI_O_CLIENT_ID.apps.googleusercontent.com` pelo seu ID.

### 2. Ligar o GitHub Pages

No repositório: **Settings > Pages > Build and deployment**:
- Source: **Deploy from a branch**
- Branch: **main** e pasta **/ (root)** > **Save**

Em 1 ou 2 minutos o app fica no ar em:
**https://owellingtonlimagestor-alt.github.io/mordomo-fiel/**

### 3. Compartilhar

Mande esse link. No celular, a pessoa pode tocar em "Adicionar à tela inicial" para o app virar um ícone.

---

## Estrutura

```
index.html            página do app (telas, abas)
config.js             Client ID do Google
css/app.css           visual (modo escuro)
js/google.js          login, criação da planilha modelo, leitura e gravação
js/motor.js           guarda os dados, recalcula e redesenha
js/data.js            transforma as abas em tabelas e calcula os totais
js/ui.js              cartões, gráficos e tabelas
js/app.js             formulários de lançamento, botões Paguei/Recebi/Apagar e início
```

Abas da planilha criada: DESPESAS, RECEITAS, CONTAS A PAGAR, CONTAS A RECEBER, SALDOS, CARTÕES, DÍVIDAS, METAS, CONTAS FIXAS, COMPRAS, REUNIÃO e PENDÊNCIAS. A pessoa pode abrir e editar a planilha à vontade; só precisa manter os nomes das abas e das colunas. Se apagar uma aba, o app recria ela vazia.
