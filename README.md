# Painel Financeiro da Família

Um painel de finanças para famílias, em modo escuro, que funciona em cima de uma **planilha Google**.
Cada família usa a **sua própria cópia** da planilha: os dados ficam só na conta Google de quem usa. Nada vai para servidor de terceiros.

O que o painel mostra:

- **Início:** saldo em conta, o que entrou e saiu no período, contas a pagar, a receber, sobra prevista, reserva de emergência e contas dos próximos dias.
- **Gastos:** plano orçamentário, gastos por categoria, comparação com o mês passado, alimentação, transporte, tipo de gasto, quem pagou, gasto acumulado e receitas x despesas mês a mês.
- **Pagar:** contas em aberto, previsão de caixa, saldos por conta, cartões de crédito, dívidas, nome limpo e contas fixas.
- **Receber:** valores previstos e o que já entrou.
- **Compras:** itens dos cupons fiscais, gasto por produto, onde saiu mais barato e histórico de preço.
- **Reunião:** reunião semanal da família, metas, pendências e conferência dos extratos.

Filtro de período no topo: dia, semana, mês, ano ou datas escolhidas.

---

## Como instalar (uma vez só, uns 10 minutos)

### 1. Tenha a planilha

Faça uma cópia da **planilha modelo** (Arquivo > Fazer uma cópia).
A planilha precisa ter estas abas, com os nomes de coluna na primeira linha:

| Aba | Para quê | Obrigatória? |
|---|---|---|
| `RECEITAS` | Dinheiro que entrou | Sim |
| `DESPESAS` | Cada gasto | Sim |
| `CONTAS A PAGAR` | Contas com vencimento | Sim |
| `CONTAS A RECEBER` | O que ainda vai entrar | Sim |
| `SALDOS` | Saldo de cada conta | Sim |
| `PREVISÃO` | Entradas e saídas futuras (começa na linha 3) | Recomendada |
| `CARTÃO NUBANK` | Compras, faturas e quadro de limites (P2) | Opcional |
| `DÍVIDAS`, `METAS`, `CONTAS FIXAS`, `ORÇAMENTO` | Planejamento | Opcional |
| `ALIMENTAÇÃO` | Itens dos cupons fiscais | Opcional |
| `PENDÊNCIAS`, `REUNIÃO`, `MEDITAÇÕES`, `CONCILIAÇÃO`, `NOME LIMPO` | Extras | Opcional |

Aba que não existir só deixa o quadro dela vazio; o resto funciona.
As faixas lidas estão no começo do arquivo `app/Code.gs` (variável `FONTES`), se quiser mudar.

### 2. Coloque o código na planilha

1. Na sua planilha, abra **Extensões > Apps Script**.
2. No arquivo `Código.gs` que aparece, apague tudo e cole o conteúdo de [`app/Code.gs`](app/Code.gs).
3. Clique em **+ > HTML** e crie estes quatro arquivos, com estes nomes exatos (sem o `.html`), colando o conteúdo de cada um:
   - `Index` ← [`app/Index.html`](app/Index.html)
   - `Shim` ← [`app/Shim.html`](app/Shim.html)
   - `Data` ← [`app/Data.html`](app/Data.html)
   - `UI` ← [`app/UI.html`](app/UI.html)
4. Salve (ícone de disquete).

### 3. Publique como app

1. Clique em **Implantar > Nova implantação**.
2. Em "Tipo", escolha **App da Web**.
3. **Executar como:** Eu. **Quem pode acessar:** Somente eu (ou "Qualquer pessoa com Conta do Google" se quiser abrir no celular do cônjuge — a pessoa também precisa ter acesso à planilha).
4. Clique em **Implantar**, autorize o acesso à planilha e copie o **link do app da Web**.

Pronto. Abra o link no celular e use "Adicionar à tela inicial" para ele virar um ícone, como um aplicativo.

Os números são lidos da planilha toda vez que o painel abre (ou no botão **↻ Atualizar**).

### Atualizar para uma versão nova

Cole os arquivos novos por cima no Apps Script e vá em **Implantar > Gerenciar implantações > ✏️ > Versão: Nova versão > Implantar**. O link continua o mesmo.

---

## Privacidade

- O código roda na conta Google de quem instalou e lê só a planilha onde foi colado.
- Não há banco de dados, servidor nem coleta de dados.
- A única coisa carregada de fora é a biblioteca de gráficos [d3](https://d3js.org) (cdnjs).

## Estrutura

```
app/
  Code.gs     servidor (Apps Script): abre o painel e lê as abas
  Index.html  página, estilo e estrutura das abas
  Shim.html   motor: busca os dados, recalcula e redesenha
  Data.html   transforma as abas em tabelas e calcula os totais
  UI.html     cartões, gráficos e tabelas
```
