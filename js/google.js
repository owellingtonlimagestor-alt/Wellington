// Login com Google, criação da planilha modelo e leitura/gravação na planilha da pessoa.
// Usa só a permissão "drive.file": o app enxerga apenas a planilha que ele mesmo criou.
window.G = (function () {
  const SCOPE = 'openid email https://www.googleapis.com/auth/drive.file';
  const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
  const DRIVE = 'https://www.googleapis.com/drive/v3/files';

  const DIN = {type: 'CURRENCY', pattern: '"R$" #,##0.00'};
  const DAT = {type: 'DATE', pattern: 'dd/mm/yyyy'};
  // Abas da planilha modelo: nome, colunas, colunas de dinheiro e de data.
  const ABAS = [
    {id: 'despesas', aba: 'DESPESAS', cols: ['ID', 'Data', 'Quem pagou', 'Categoria', 'Subcategoria', 'Descrição', 'Valor', 'Forma de pagamento', 'Tipo', 'Observação'], din: ['Valor'], dat: ['Data']},
    {id: 'receitas', aba: 'RECEITAS', cols: ['ID', 'Data do recebimento', 'Titular', 'Origem', 'Tipo', 'Valor líquido recebido', 'Conta de destino', 'Situação', 'Observação'], din: ['Valor líquido recebido'], dat: ['Data do recebimento']},
    {id: 'pagar', aba: 'CONTAS A PAGAR', cols: ['ID', 'Vencimento', 'Credor', 'Descrição', 'Categoria', 'Valor', 'Status do pagamento', 'Data do pagamento', 'Observação'], din: ['Valor'], dat: ['Vencimento', 'Data do pagamento']},
    {id: 'receber', aba: 'CONTAS A RECEBER', cols: ['ID', 'Data prevista', 'Origem', 'Titular', 'Valor previsto', 'Situação', 'Observação'], din: ['Valor previsto'], dat: ['Data prevista']},
    {id: 'saldos', aba: 'SALDOS', cols: ['Conta', 'Titular', 'Saldo', 'Data do saldo'], din: ['Saldo'], dat: ['Data do saldo']},
    {id: 'cartoes', aba: 'CARTÕES', cols: ['Cartão', 'Limite total', 'Limite disponível', 'Fatura atual (próximo vencimento)', 'Dia de vencimento', 'Data'], din: ['Limite total', 'Limite disponível', 'Fatura atual (próximo vencimento)'], dat: ['Data']},
    {id: 'dividas', aba: 'DÍVIDAS', cols: ['Credor', 'Titular', 'Saldo devedor', 'Valor da parcela', 'Parcelas restantes', 'Estratégia de quitação'], din: ['Saldo devedor', 'Valor da parcela'], dat: []},
    {id: 'metas', aba: 'METAS', cols: ['Meta', 'Valor alvo', 'Valor acumulado', 'Prazo desejado', 'Onde está guardado'], din: ['Valor alvo', 'Valor acumulado'], dat: []},
    {id: 'fixas', aba: 'CONTAS FIXAS', cols: ['Conta', 'Categoria', 'Dia de vencimento', 'Valor', 'Situação'], din: ['Valor'], dat: []},
    {id: 'alimentacao', aba: 'COMPRAS', cols: ['Data', 'Estabelecimento', 'Produto padronizado', 'Marca', 'Categoria', 'Quantidade comprada', 'Unidade de medida', 'Preço total', 'Preço por kg / L / un'], din: ['Preço total', 'Preço por kg / L / un'], dat: ['Data']},
    {id: 'reuniao', aba: 'REUNIÃO', cols: ['Assunto', 'Detalhe', 'Situação'], din: [], dat: []},
    {id: 'pendencias', aba: 'PENDÊNCIAS', cols: ['Pendência', 'O que resolve', 'Situação'], din: [], dat: []},
    {id: 'orcamento', aba: 'ORÇAMENTO', cols: ['Categoria', 'Limite mensal'], din: ['Limite mensal'], dat: []},
  ];

  let token = null; let expira = 0; let planilha = null; let abasInfo = {};
  // O acesso fica guardado no aparelho até vencer (o Google dá 1 hora); o e-mail fica para o "Continuar" com um toque.
  try { const t = JSON.parse(localStorage.getItem('pf-token') || 'null'); if (t && t.expira > Date.now() + 60000) { token = t.token; expira = t.expira; } } catch (e) {}
  let email = null; try { email = localStorage.getItem('pf-email'); } catch (e) {}

  function cfg() { return window.PAINEL_CONFIG || {}; }
  function configurado() { return !!cfg().clientId && !/COLE_AQUI/.test(cfg().clientId); }
  function logado() { return !!token && expira > Date.now() + 60000; }

  // Abre a janela do Google. Com "silencioso", usa a conta já escolhida antes e fecha sozinha.
  function entrar(silencioso) {
    return new Promise((ok, falha) => {
      if (!window.google || !google.accounts || !google.accounts.oauth2) { falha(new Error('O login do Google ainda não carregou. Tente de novo em alguns segundos.')); return; }
      const conf = {
        client_id: cfg().clientId,
        scope: SCOPE,
        callback: async (r) => {
          if (r.error) { falha(new Error(r.error_description || r.error)); return; }
          token = r.access_token; expira = Date.now() + (Number(r.expires_in) || 3600) * 1000;
          try { localStorage.setItem('pf-token', JSON.stringify({token, expira})); } catch (e) {}
          try {
            const u = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {headers: {Authorization: 'Bearer ' + token}}).then((x) => x.json());
            if (u && u.email) { email = u.email; localStorage.setItem('pf-email', email); }
          } catch (e) {}
          ok();
        },
        error_callback: (e) => falha(new Error(e && e.type === 'popup_closed' ? 'A janela do Google foi fechada.' : e && e.type === 'popup_failed_to_open' ? 'bloqueado' : 'Não foi possível entrar com o Google.')),
      };
      if (email) conf.hint = email;
      const cli = google.accounts.oauth2.initTokenClient(conf);
      cli.requestAccessToken(silencioso && email ? {prompt: ''} : {});
    });
  }
  function sair() {
    try { if (token && google.accounts.oauth2.revoke) google.accounts.oauth2.revoke(token, () => {}); } catch (e) {}
    token = null; expira = 0; planilha = null; email = null;
    try { localStorage.removeItem('pf-token'); localStorage.removeItem('pf-email'); sessionStorage.removeItem('pf-token'); } catch (e) {}
  }
  const lembrado = () => email;

  async function api(url, opt) {
    if (!logado()) { const e = new Error('Sessão expirou. Entre de novo.'); e.sessao = true; throw e; }
    const r = await fetch(url, Object.assign({}, opt, {headers: Object.assign({'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json'}, (opt && opt.headers) || {})}));
    if (r.status === 401) { token = null; expira = 0; try { localStorage.removeItem('pf-token'); } catch (x) {} const e = new Error('Sessão expirou. Toque em Continuar.'); e.sessao = true; throw e; }
    const j = r.status === 204 ? {} : await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((j.error && j.error.message) || ('Erro ' + r.status)); e.status = r.status; throw e; }
    return j;
  }

  const letra = (n) => { let s = ''; n++; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const faixa = (a) => "'" + a.aba + "'!A1:" + letra(a.cols.length - 1);

  // Procura a planilha do app; se não houver, cria a planilha modelo.
  async function abrirPlanilha() {
    let id = null;
    try { id = localStorage.getItem('pf-planilha'); } catch (e) {}
    if (id) {
      try { await carregarInfo(id); await completarAbas(); return planilha; } catch (e) { if (e.sessao) throw e; id = null; }
    }
    const q = encodeURIComponent("appProperties has { key='painelFamilia' and value='1' } and trashed=false");
    const r = await api(DRIVE + '?q=' + q + '&fields=files(id,name)&orderBy=createdTime');
    if (r.files && r.files.length) id = r.files[0].id;
    else id = await criarPlanilha();
    try { localStorage.setItem('pf-planilha', id); } catch (e) {}
    await carregarInfo(id);
    await completarAbas();
    return planilha;
  }

  // ---------- Família: a mesma planilha em mais de uma conta ----------
  async function pessoas() {
    const r = await api(DRIVE + '/' + planilha.id + '/permissions?fields=permissions(id,emailAddress,displayName,role,type)');
    return (r.permissions || []).filter((p) => p.type === 'user');
  }
  async function convidar(mail) {
    const msg = 'Você foi convidado(a) para usar o Mordomo Fiel com a família. Abra ' + location.origin + location.pathname + ' no celular, entre com esta conta Google e toque em "Entrar na planilha da família".';
    const corpo = JSON.stringify({role: 'writer', type: 'user', emailAddress: mail});
    await api(DRIVE + '/' + planilha.id + '/permissions?sendNotificationEmail=true&emailMessage=' + encodeURIComponent(msg), {method: 'POST', body: corpo});
    try { const pasta = await pastaComprovantes(); await api(DRIVE + '/' + pasta + '/permissions?sendNotificationEmail=false', {method: 'POST', body: corpo}); } catch (e) {}
  }
  async function remover(pid) { await api(DRIVE + '/' + planilha.id + '/permissions/' + pid, {method: 'DELETE'}); }
  const script = (src) => new Promise((ok, falha) => { if (document.querySelector('script[src="' + src + '"]')) { ok(); return; } const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => falha(new Error('Sem internet para abrir a escolha de arquivos do Google.')); document.head.appendChild(s); });
  // Abre a janela do Google Drive para escolher a planilha que alguém compartilhou.
  async function escolherPlanilha() {
    if (!logado()) { const e = new Error('Sessão expirou. Entre de novo.'); e.sessao = true; throw e; }
    await script('https://apis.google.com/js/api.js');
    await new Promise((ok) => window.gapi.load('picker', ok));
    const P = window.google.picker;
    const id = await new Promise((ok) => {
      const comigo = new P.DocsView(P.ViewId.SPREADSHEETS).setOwnedByMe(false).setMode(P.DocsViewMode.LIST);
      const todas = new P.DocsView(P.ViewId.SPREADSHEETS).setMode(P.DocsViewMode.LIST);
      const b = new P.PickerBuilder().addView(comigo).addView(todas).setOAuthToken(token).setLocale('pt-BR').setTitle('Escolha a planilha "Mordomo Fiel" da família')
        .setCallback((d) => { if (d.action === P.Action.PICKED) ok(d.docs[0].id); else if (d.action === P.Action.CANCEL) ok(null); });
      if (cfg().appId) b.setAppId(cfg().appId);
      if (cfg().apiKey) b.setDeveloperKey(cfg().apiKey);
      b.build().setVisible(true);
    });
    if (!id) return null;
    const antes = planilha;
    await carregarInfo(id);
    if (abasInfo.DESPESAS == null || abasInfo['CONTAS A PAGAR'] == null) { planilha = antes; throw new Error('Essa planilha não é do Mordomo Fiel. Escolha a que se chama "' + (cfg().nomePlanilha || 'Mordomo Fiel') + '".'); }
    try { localStorage.setItem('pf-planilha', id); } catch (e) {}
    await completarAbas();
    return planilha;
  }

  async function carregarInfo(id) {
    const r = await api(SHEETS + '/' + id + '?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties(sheetId,title)');
    planilha = {id: r.spreadsheetId, url: r.spreadsheetUrl, nome: r.properties.title};
    abasInfo = {}; (r.sheets || []).forEach((s) => { abasInfo[s.properties.title] = s.properties.sheetId; });
  }

  function formatos(a, sheetId) {
    const reqs = [];
    a.cols.forEach((c, i) => {
      const nf = a.din.includes(c) ? DIN : a.dat.includes(c) ? DAT : null;
      if (nf) reqs.push({repeatCell: {range: {sheetId, startRowIndex: 1, startColumnIndex: i, endColumnIndex: i + 1}, cell: {userEnteredFormat: {numberFormat: nf}}, fields: 'userEnteredFormat.numberFormat'}});
    });
    reqs.push({autoResizeDimensions: {dimensions: {sheetId, dimension: 'COLUMNS', startIndex: 0, endIndex: a.cols.length}}});
    return reqs;
  }
  function abaNova(a) {
    return {
      properties: {title: a.aba, gridProperties: {frozenRowCount: 1}, tabColor: {red: 0.22, green: 0.74, blue: 0.97}},
      data: [{startRow: 0, startColumn: 0, rowData: [{values: a.cols.map((c) => ({userEnteredValue: {stringValue: c}, userEnteredFormat: {backgroundColor: {red: 0.09, green: 0.13, blue: 0.22}, textFormat: {bold: true, foregroundColor: {red: 0.89, green: 0.91, blue: 0.94}}}}))}]}],
    };
  }

  async function criarPlanilha() {
    const r = await api(SHEETS, {method: 'POST', body: JSON.stringify({
      properties: {title: cfg().nomePlanilha || 'Mordomo Fiel', locale: 'pt_BR', timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo'},
      sheets: ABAS.map(abaNova),
    })});
    const reqs = [];
    r.sheets.forEach((s) => { const a = ABAS.find((x) => x.aba === s.properties.title); if (a) reqs.push(...formatos(a, s.properties.sheetId)); });
    if (reqs.length) await api(SHEETS + '/' + r.spreadsheetId + ':batchUpdate', {method: 'POST', body: JSON.stringify({requests: reqs})});
    await api(DRIVE + '/' + r.spreadsheetId, {method: 'PATCH', body: JSON.stringify({appProperties: {painelFamilia: '1'}, description: 'Planilha criada pelo app Mordomo Fiel. Pode abrir e editar à vontade; mantenha os nomes das abas e das colunas.'})});
    return r.spreadsheetId;
  }

  // Se alguém apagou uma aba, recria só ela.
  async function completarAbas() {
    const falta = ABAS.filter((a) => abasInfo[a.aba] == null);
    if (!falta.length) return;
    const r = await api(SHEETS + '/' + planilha.id + ':batchUpdate', {method: 'POST', body: JSON.stringify({requests: falta.map((a) => ({addSheet: {properties: {title: a.aba, gridProperties: {frozenRowCount: 1}}}}))})});
    (r.replies || []).forEach((rp, i) => { abasInfo[falta[i].aba] = rp.addSheet.properties.sheetId; });
    await api(SHEETS + '/' + planilha.id + '/values:batchUpdate', {method: 'POST', body: JSON.stringify({valueInputOption: 'RAW', data: falta.map((a) => ({range: "'" + a.aba + "'!A1", values: [a.cols]}))})});
    const reqs = []; falta.forEach((a) => reqs.push(...formatos(a, abasInfo[a.aba])));
    await api(SHEETS + '/' + planilha.id + ':batchUpdate', {method: 'POST', body: JSON.stringify({requests: reqs})});
  }

  // Lê todas as abas de uma vez. Datas vêm como dd/mm/aaaa e valores como números.
  async function lerTudo() {
    const qs = ABAS.map((a) => 'ranges=' + encodeURIComponent(faixa(a))).join('&');
    const out = {_planilha: planilha.nome};
    try {
      const r = await api(SHEETS + '/' + planilha.id + '/values:batchGet?' + qs + '&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING');
      ABAS.forEach((a, i) => { out[a.id] = {values: (r.valueRanges[i] && r.valueRanges[i].values) || [a.cols]}; });
    } catch (e) {
      if (e.sessao) throw e;
      await Promise.all(ABAS.map(async (a) => {
        try {
          const r = await api(SHEETS + '/' + planilha.id + '/values/' + encodeURIComponent(faixa(a)) + '?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING');
          out[a.id] = {values: r.values || [a.cols]};
        } catch (e2) { out[a.id] = {error: e2.message}; }
      }));
    }
    return out;
  }

  const abaDe = (id) => ABAS.find((a) => a.id === id);
  // Acrescenta uma linha. "obj" usa os nomes das colunas.
  async function acrescentar(id, obj) {
    const a = abaDe(id);
    const linha = a.cols.map((c) => (obj[c] == null ? '' : obj[c]));
    await api(SHEETS + '/' + planilha.id + '/values/' + encodeURIComponent("'" + a.aba + "'!A1") + ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', {method: 'POST', body: JSON.stringify({values: [linha]})});
  }
  // Muda colunas de uma linha já existente (linha = número da linha na planilha).
  async function alterar(id, linhaN, obj) {
    const a = abaDe(id);
    const data = Object.keys(obj).filter((c) => a.cols.includes(c)).map((c) => ({range: "'" + a.aba + "'!" + letra(a.cols.indexOf(c)) + linhaN, values: [[obj[c] == null ? '' : obj[c]]]}));
    if (data.length) await api(SHEETS + '/' + planilha.id + '/values:batchUpdate', {method: 'POST', body: JSON.stringify({valueInputOption: 'USER_ENTERED', data})});
  }
  async function alterarVarios(id, lista) {
    const a = abaDe(id); const data = [];
    lista.forEach(([linhaN, obj]) => Object.keys(obj).filter((c) => a.cols.includes(c)).forEach((c) => data.push({range: "'" + a.aba + "'!" + letra(a.cols.indexOf(c)) + linhaN, values: [[obj[c] == null ? '' : obj[c]]]})));
    if (data.length) await api(SHEETS + '/' + planilha.id + '/values:batchUpdate', {method: 'POST', body: JSON.stringify({valueInputOption: 'USER_ENTERED', data})});
  }
  async function apagarVarios(id, linhas) {
    const a = abaDe(id); const ls = [...new Set(linhas)].sort((x, y) => y - x);
    if (!ls.length) return;
    await api(SHEETS + '/' + planilha.id + ':batchUpdate', {method: 'POST', body: JSON.stringify({requests: ls.map((l) => ({deleteDimension: {range: {sheetId: abasInfo[a.aba], dimension: 'ROWS', startIndex: l - 1, endIndex: l}}}))})});
  }
  async function apagar(id, linhaN) {
    const a = abaDe(id);
    await api(SHEETS + '/' + planilha.id + ':batchUpdate', {method: 'POST', body: JSON.stringify({requests: [{deleteDimension: {range: {sheetId: abasInfo[a.aba], dimension: 'ROWS', startIndex: linhaN - 1, endIndex: linhaN}}}]})});
  }

  // Acrescenta várias linhas de uma vez.
  async function acrescentarVarios(id, objs) {
    if (!objs.length) return;
    const a = abaDe(id);
    const linhas = objs.map((obj) => a.cols.map((c) => (obj[c] == null ? '' : obj[c])));
    await api(SHEETS + '/' + planilha.id + '/values/' + encodeURIComponent("'" + a.aba + "'!A1") + ':append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS', {method: 'POST', body: JSON.stringify({values: linhas})});
  }
  // Guarda a foto do comprovante numa pasta "Mordomo Fiel - Comprovantes" no Drive da pessoa.
  let pastaId = null;
  async function pastaComprovantes() {
    if (pastaId) return pastaId;
    const q = encodeURIComponent("appProperties has { key='mfPasta' and value='1' } and trashed=false");
    const r = await api(DRIVE + '?q=' + q + '&fields=files(id)');
    if (r.files && r.files.length) { pastaId = r.files[0].id; return pastaId; }
    const c = await api(DRIVE + '?fields=id', {method: 'POST', body: JSON.stringify({name: 'Mordomo Fiel - Comprovantes', mimeType: 'application/vnd.google-apps.folder', appProperties: {mfPasta: '1'}})});
    pastaId = c.id; return pastaId;
  }
  async function enviarArquivo(blob, nome) {
    const pasta = await pastaComprovantes();
    const meta = {name: nome, parents: [pasta]};
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify(meta)], {type: 'application/json'}));
    fd.append('file', blob);
    if (!logado()) { const e = new Error('Sessão expirou. Entre de novo.'); e.sessao = true; throw e; }
    const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {method: 'POST', headers: {'Authorization': 'Bearer ' + token}, body: fd});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((j.error && j.error.message) || ('Erro ' + r.status));
    return j.webViewLink || ('https://drive.google.com/file/d/' + j.id + '/view');
  }

  return {apagarVarios, alterarVarios, pessoas, convidar, remover, escolherPlanilha, email: () => email, lembrado, acrescentarVarios, enviarArquivo, configurado, logado, entrar, sair, abrirPlanilha, lerTudo, acrescentar, alterar, apagar, ABAS, planilha: () => planilha};
})();
