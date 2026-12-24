// Tela pensada para o celular: resumo do Início, abas internas, período compacto e atalhos.
(function () {
  const H = window.UIH;
  const {brl, dtc, num, sit, porVenc} = H;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const rows = (id) => { const s = dash.data(id); return s.status === 'ok' ? s.data || [] : null; };
  const n = (v) => (typeof v === 'number' ? v : 0);
  const mes = () => { const h = new Date(); return {ini: iso(new Date(h.getFullYear(), h.getMonth(), 1)), fim: iso(new Date(h.getFullYear(), h.getMonth() + 1, 0)), hoje: iso(h)}; };
  const ehVale = (r) => /vale|alimenta[cç][aã]o|refei[cç][aã]o/i.test(String(r.Conta || ''));
  const brl0 = (v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL', maximumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2, minimumFractionDigits: Math.abs(v) >= 1000 ? 0 : 2}) : '—');
  const txt = (el, v, cls) => { el.textContent = v; if (cls !== undefined) el.className = cls; };

  // ---------- Saudação ----------
  dash.draw('saudacao', (el) => {
    const h = new Date().getHours();
    const s = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    el.textContent = s + ' · ' + new Date().toLocaleDateString('pt-BR', {weekday: 'long', day: 'numeric', month: 'long'});
  });

  // ---------- Início (sempre o mês atual, não depende do filtro) ----------
  const saldos = () => { const s = rows('saldos'); if (!s) return null; const b = s.filter((r) => r.Conta && !ehVale(r)); return {total: b.reduce((a, r) => a + n(r.Saldo), 0), n: b.length, vale: s.filter(ehVale).reduce((a, r) => a + n(r.Saldo), 0)}; };
  const abertas = () => { const p = rows('pagar'); return p ? p.filter((r) => r.Credor && r['Status do pagamento'] !== 'Pago') : null; };
  const prev = () => { const p = rows('previsao'); return p ? p.filter((r) => typeof r['Saldo depois'] === 'number') : null; };
  dash.draw('i_saldo', (el) => { const s = saldos(); txt(el, s ? brl(s.total) : '—'); el.classList.toggle('fz-neg-t', !!(s && s.total < 0)); });
  dash.draw('i_saldo_sub', (el) => {
    const s = saldos(); if (!s) { el.textContent = ''; return; }
    el.textContent = !s.n ? 'Cadastre o saldo das suas contas pelo botão Lançar.' : s.n + (s.n === 1 ? ' conta' : ' contas') + (s.vale ? ' · vale-alimentação ' + brl(s.vale) : '');
  });
  dash.draw('i_gastos', (el) => { const d = rows('despesas'); if (!d) { el.textContent = '—'; return; } const m = mes(); el.textContent = brl0(d.filter((r) => typeof r['Data para análise'] === 'string' && r['Data para análise'] >= m.ini && r['Data para análise'] <= m.fim).reduce((a, r) => a + n(r.Valor), 0)); });
  dash.draw('i_pagar', (el) => { const a = abertas(); if (!a) { el.textContent = '—'; return; } const m = mes(); el.textContent = brl0(a.filter((r) => !r.Vencimento || r.Vencimento <= m.fim).reduce((x, r) => x + n(r.Valor), 0)); });
  dash.draw('i_sobra', (el) => { const p = prev(); const u = p && p[p.length - 1]; el.textContent = u ? brl0(u['Saldo depois']) : '—'; el.className = u && u['Saldo depois'] < 0 ? 'fz-neg-t' : 'fz-pos-t'; });
  dash.draw('i_alerta', (el) => {
    const a = abertas(); const p = prev(); el.replaceChildren(); el.hidden = true;
    if (!a || !p) return;
    const venc = a.filter((r) => r['Situação'] === 'VENCIDA');
    const msgs = [];
    if (venc.length) msgs.push(['bad', venc.length + (venc.length === 1 ? ' conta vencida' : ' contas vencidas') + ' · ' + brl(venc.reduce((x, r) => x + n(r.Valor), 0))]);
    const sp = p.filter((r) => r.Tipo !== 'Saldo');
    if (sp.length) { const mn = sp.reduce((x, r) => (r['Saldo depois'] < x['Saldo depois'] ? r : x), sp[0]); if (mn['Saldo depois'] < 100) {
      const ent = sp.find((r) => r.Tipo === 'Entra' && r.Data > mn.Data);
      let t;
      if (mn['Saldo depois'] < 0 && ent) t = 'Em ' + dtA(mn.Data) + ' faltam ' + brl(-mn['Saldo depois']) + ': as contas vencem antes de entrar ' + ent.Item + ' (' + dtA(ent.Data) + ')';
      else t = (mn['Saldo depois'] < 0 ? 'O dinheiro não fecha em ' : 'Aperto em ') + dtA(mn.Data) + ': saldo previsto de ' + brl(mn['Saldo depois']);
      msgs.push([mn['Saldo depois'] < 0 ? 'bad' : 'warn', t]);
    } }
    if (!msgs.length) return;
    el.hidden = false;
    msgs.forEach(([c, t]) => { const d = document.createElement('div'); d.className = 'fz-al-' + c + '-t'; d.textContent = t; el.appendChild(d); });
  });
  dash.draw('i_ultimos', (el) => H.tabela(el, 'despesas', (r) => typeof r['Data para análise'] === 'string', [
    {k: 'Descrição', cls: 'fz-desc'}, {k: 'Data para análise', f: dtc, cls: 'fz-mut'}, {k: 'Categoria', cls: 'fz-mut'}, {k: 'Valor', f: brl, cls: 'fz-num fz-neg-t'},
  ], {ordem: (a, b) => String(b['Data para análise']).localeCompare(String(a['Data para análise'])) || b._linha - a._linha, max: 5, vazio: 'Nenhum gasto lançado ainda.', toque: (r) => window.FZ.editar('despesas', r)}));
  dash.draw('ini_contas', (el) => {
    const lim = new Date(); lim.setDate(lim.getDate() + 10); const limIso = iso(lim);
    H.tabela(el, 'pagar', (x) => x.Credor && x['Status do pagamento'] !== 'Pago' && (!x.Vencimento || x.Vencimento <= limIso), [
      {k: 'Credor'}, {k: 'Vencimento', f: (v) => (v ? 'vence ' + dtc(v) : 'sem data')}, {k: 'Valor', f: brl, cls: num}, {k: 'Situação', cls: sit},
    ], {ordem: porVenc, max: 5, vazio: 'Nada vencendo nos próximos 10 dias.', toque: (r) => window.FZ.editar('pagar', r)});
  });

  // Números do topo de Gastos: sem centavos quando passam de mil, para caber no celular.
  [['k_rec', 'receitas'], ['k_des', 'despesas'], ['k_res', 'resultado']].forEach(([nome, campo]) => dash.draw(nome, (el) => {
    const r = H.linha('resumo'); el.textContent = r ? brl0(r[campo]) : '—';
    if (nome === 'k_res') el.className = r && r[campo] < 0 ? 'fz-neg-t' : 'fz-pos-t';
  }));

  // ---------- Contas ----------
  dash.draw('c_aberto', (el) => { const a = abertas(); el.textContent = a ? brl0(a.reduce((x, r) => x + n(r.Valor), 0)) : '—'; });
  dash.draw('c_vencidas', (el) => { const a = abertas(); if (!a) { el.textContent = '—'; return; } const v = a.filter((r) => r['Situação'] === 'VENCIDA').reduce((x, r) => x + n(r.Valor), 0); el.textContent = brl(v); el.className = v > 0 ? 'fz-neg-t' : 'fz-pos-t'; });
  const entradasMes = () => { const r = rows('receitas'); if (!r) return null; const m = mes(); return r.filter((x) => x['Situação'] === 'Recebido' && typeof x['Data para análise'] === 'string' && x['Data para análise'] >= m.ini && x['Data para análise'] <= m.fim); };
  dash.draw('c_entrou_mes', (el) => { const e = entradasMes(); el.textContent = e ? brl0(e.reduce((x, r) => x + n(r['Valor líquido recebido']), 0)) : '—'; });
  dash.draw('t_recebidas', (el) => { const m = mes(); H.tabela(el, 'receitas', (r) => r['Situação'] === 'Recebido' && typeof r['Data para análise'] === 'string' && r['Data para análise'] >= m.ini && r['Data para análise'] <= m.fim, [
    {k: 'Origem', cls: 'fz-desc'}, {k: 'Data para análise', f: dtc}, {k: 'Titular', cls: 'fz-mut'}, {k: 'Conta de destino', cls: 'fz-mut'}, {k: 'Valor líquido recebido', f: brl, cls: 'fz-num fz-pos-t'},
  ], {ordem: (a, b) => String(b['Data para análise']).localeCompare(String(a['Data para análise'])), vazio: 'Nada recebido neste mês ainda.', toque: (r) => window.FZ.editar('receitas', r)}); });
  const dtA = (d) => (typeof d === 'string' && d.slice(0, 4) !== String(new Date().getFullYear()) ? H.dt(d) : dtc(d));
  dash.draw('pv_resumo', (el) => {
    const p = prev(); if (!p || p.length < 2) { el.textContent = 'Saldo de hoje, mais o que vai entrar, menos as contas em aberto.'; return; }
    const u = p[p.length - 1]; const sp = p.filter((r) => r.Tipo !== 'Saldo');
    const mn = sp.reduce((x, r) => (r['Saldo depois'] < x['Saldo depois'] ? r : x), sp[0]);
    el.textContent = 'Até ' + dtA(u.Data) + ', sobram ' + brl(u['Saldo depois']) + '. Mais apertado: ' + dtA(mn.Data) + ' (' + brl(mn['Saldo depois']) + ').';
  });

  // ---------- Reunião ----------
  const cmp = (atual, ant) => { const d = atual - ant; if (!(ant > 0 || atual > 0)) return ['Sem gastos', 'fz-mut']; return [(d <= 0 ? '▼ ' : '▲ ') + brl(Math.abs(d)) + (d <= 0 ? ' a menos' : ' a mais'), d <= 0 ? 'fz-pos-t' : 'fz-neg-t']; };
  dash.draw('reu_sem_v', (el) => { const r = H.linha('reu_num'); el.textContent = r ? brl(r.semana) : '—'; });
  dash.draw('reu_mes_v', (el) => { const r = H.linha('reu_num'); el.textContent = r ? brl(r.mes) : '—'; });
  dash.draw('reu_sem_d', (el) => { const r = H.linha('reu_num'); if (!r) { el.textContent = ''; return; } const [t, c] = cmp(r.semana, r.semana_ant_mesmos); el.textContent = t; el.className = c; });
  dash.draw('reu_mes_d', (el) => { const r = H.linha('reu_num'); if (!r) { el.textContent = ''; return; } const [t, c] = cmp(r.mes, r.mes_ant); el.textContent = t; el.className = c; });

  // ---------- Abas internas ----------
  const ativarSub = (pg, sub) => {
    const seg = document.querySelector('.fz-seg[data-seg="' + pg + '"]'); if (!seg) return;
    const subs = [...seg.querySelectorAll('[data-sub]')].map((b) => b.getAttribute('data-sub'));
    if (!subs.includes(sub)) sub = subs[0];
    seg.querySelectorAll('[data-sub]').forEach((b) => { const on = b.getAttribute('data-sub') === sub; b.classList.toggle('fz-on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); if (on && b.scrollIntoView) b.scrollIntoView({block: 'nearest', inline: 'center'}); });
    document.querySelectorAll('[data-sub-de="' + pg + '"]').forEach((p) => { p.hidden = p.getAttribute('data-sub') !== sub; });
  };
  document.querySelectorAll('.fz-seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sub]'); if (!b) return;
    const pg = seg.getAttribute('data-seg'); const q = {}; q['sub_' + pg] = b.getAttribute('data-sub');
    window.scrollTo(0, 0); dash.setParams(q);
  }));
  dash.onData(() => { const p = dash.params() || {}; document.querySelectorAll('.fz-seg').forEach((seg) => { const pg = seg.getAttribute('data-seg'); ativarSub(pg, p['sub_' + pg]); }); });
  // Antes de os dados chegarem, já deixa as abas certas visíveis.
  { const p = dash.params() || {}; document.querySelectorAll('.fz-seg').forEach((seg) => { const pg = seg.getAttribute('data-seg'); ativarSub(pg, p['sub_' + pg]); }); }

  // ---------- Período compacto ----------
  const btPer = document.getElementById('fz-per-abrir'); const painel = document.getElementById('fz-per-painel');
  if (btPer && painel) {
    btPer.addEventListener('click', () => { painel.hidden = !painel.hidden; btPer.setAttribute('aria-expanded', painel.hidden ? 'false' : 'true'); });
    painel.addEventListener('click', (e) => { const c = e.target.closest('[data-tipo]'); if (c && c.getAttribute('data-tipo') !== 'perso') setTimeout(() => { painel.hidden = true; btPer.setAttribute('aria-expanded', 'false'); }, 120); });
    document.addEventListener('click', (e) => { if (!painel.hidden && !e.target.closest('#periodo')) { painel.hidden = true; btPer.setAttribute('aria-expanded', 'false'); } });
  }

  // ---------- Atalhos do Início ----------
  document.querySelectorAll('[data-atalho]').forEach((b) => b.addEventListener('click', () => {
    const F = window.FZ || {}; const x = F.extras || []; const a = b.getAttribute('data-atalho');
    if (a === 'gasto') F.formulario('gasto');
    else if (a === 'foto' && x[0]) x[0].acao();
    else if (a === 'arquivo' && x[1]) x[1].acao();
    else if (a === 'whats' && x[2]) x[2].acao();
  }));
})();
