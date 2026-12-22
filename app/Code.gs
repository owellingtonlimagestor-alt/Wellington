/**
 * Painel Financeiro da Família — Google Apps Script
 *
 * Este código fica "dentro" da planilha (Extensões > Apps Script).
 * Ele publica o painel como um app da web e lê as abas da própria planilha.
 * Cada família usa a SUA cópia da planilha: os dados nunca saem do Google dela.
 */

// Abas e faixas que o painel lê. O nome à esquerda é usado pelo painel.
var FONTES = {
  receitas:       "RECEITAS!A1:O",
  despesas:       "DESPESAS!A1:Q",
  pagar:          "'CONTAS A PAGAR'!A1:N",
  receber:        "'CONTAS A RECEBER'!A1:K",
  dividas:        "'DÍVIDAS'!A1:O",
  saldos:         "SALDOS!A1:E",
  metas:          "METAS!A1:H",
  fixas:          "'CONTAS FIXAS'!A1:S",
  pendencias:     "'PENDÊNCIAS'!A1:G",
  conciliacao:    "'CONCILIAÇÃO'!A1:K",
  cartao_compras: "'CARTÃO NUBANK'!A10:J",
  cartao_faturas: "'CARTÃO NUBANK'!L10:Q",
  cartao_info:    "'CARTÃO NUBANK'!A3:B7",
  cartoes:        "'CARTÃO NUBANK'!P2:V12",
  alimentacao:    "'ALIMENTAÇÃO'!A1:Q",
  orcamento:      "'ORÇAMENTO'!A3:B19",
  plano:          "'ORÇAMENTO'!A26:R47",
  meditacoes:     "'MEDITAÇÕES'!A1:H400",
  reuniao:        "'REUNIÃO'!A3:F300",
  previsao:       "'PREVISÃO'!A3:G200",
  nomelimpo:      "'NOME LIMPO'!A1:N"
};

/** Abre o painel. */
function doGet() {
  var t = HtmlService.createTemplateFromFile('Index');
  return t.evaluate()
    .setTitle('Painel Financeiro da Família')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}

/** Junta os arquivos HTML (estilo e scripts) dentro do Index. */
function include(nome) {
  return HtmlService.createHtmlOutputFromFile(nome).getContent();
}

/** Lê todas as abas de uma vez e devolve para o painel. */
function getDados() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = { _planilha: ss.getName(), _atualizado: new Date().toISOString() };
  Object.keys(FONTES).forEach(function (id) {
    out[id] = lerFaixa_(ss, FONTES[id]);
  });
  return out;
}

/** Lê uma faixa como texto formatado (R$ 1.234,56 / 01/12/2026), igual ao que aparece na tela. */
function lerFaixa_(ss, a1) {
  var m = a1.match(/^'?(.+?)'?!(.+)$/);
  var aba = ss.getSheetByName(m[1]);
  if (!aba) return { error: 'Aba "' + m[1] + '" não encontrada' };
  try {
    var vals = aba.getRange(m[2]).getDisplayValues();
    // Corta as linhas vazias do fim (faixas como A1:Q pegam a coluna inteira).
    var fim = vals.length;
    while (fim > 1 && vals[fim - 1].join('').trim() === '') fim--;
    return { values: vals.slice(0, fim) };
  } catch (e) {
    return { error: String(e && e.message || e) };
  }
}
