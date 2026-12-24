// Tela: filtros de período, cartões, gráficos, tabelas, meditação e reunião.
(function () {
  const COR = ['#E9B949', '#2DD4BF', '#A78BFA', '#F472B6', '#38BDF8', '#4ADE80', '#FB923C', '#F43F5E', '#A3E635', '#818CF8', '#FACC15', '#94A3B8', '#E879F9', '#22C55E', '#60A5FA', '#FCA5A5'];
  const brl = (v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : '—');
  const pct = (v) => (typeof v === 'number' ? (v * 100).toLocaleString('pt-BR', {maximumFractionDigits: 1, minimumFractionDigits: 0}) + '%' : '—');
  const dt = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : (s == null ? '' : String(s)));
  const dtc = (s) => (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.slice(8, 10) + '/' + s.slice(5, 7) : (s == null ? '' : String(s)));
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const mes = (s) => (typeof s === 'string' && /^\d{4}-\d{2}/.test(s) ? MESES[Number(s.slice(5, 7)) - 1] + '/' + s.slice(2, 4) : (s == null ? '' : String(s)));
  const reduz = window.matchMedia && window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  function estado(id) { return dash.data(id); }
  function linha(id) { const s = dash.data(id); return s.status === 'ok' && Array.isArray(s.data) && s.data[0] ? s.data[0] : null; }
  function vazio(el, txt) { const p = document.createElement('p'); p.className = 'fz-vazio'; p.textContent = txt; el.replaceChildren(p); }
  function falhou(el, id) {
    const s = estado(id);
    if (s.status === 'error') { vazio(el, 'Não carregou.'); return true; }
    if (s.status !== 'ok') { el.replaceChildren(); el.textContent = '—'; return true; }
    return false;
  }
  function dica(el) { const t = document.createElement('div'); t.className = 'fz-tip'; t.hidden = true; el.appendChild(t); return t; }
  function mostra(t, el, ev, linhas) {
    t.replaceChildren(...linhas.map((l, i) => { const d = document.createElement('div'); if (i === 0) d.className = 'fz-tip-t'; d.textContent = l; return d; }));
    t.hidden = false;
    const b = el.getBoundingClientRect();
    let x = ev.clientX - b.left + 12; const y = ev.clientY - b.top + 12;
    if (x + t.offsetWidth > el.clientWidth) x = Math.max(0, ev.clientX - b.left - t.offsetWidth - 12);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }

  // ---------- Período ----------
  const params = () => dash.params() || {};
  const tipoAtual = () => (['dia', 'semana', 'mes', 'ano', 'perso'].includes(params().tipo) ? params().tipo : 'mes');
  const refAtual = () => (typeof params().ref === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params().ref) ? params().ref : iso(new Date()));
  document.querySelectorAll('.fz-chip[data-tipo]').forEach((b) => b.addEventListener('click', () => {
    const t = b.getAttribute('data-tipo');
    const p = {tipo: t};
    if (t === 'perso' && !params().de) { const per = linha('periodo'); if (per) { p.de = per.inicio; p.ate = per.fim; } }
    dash.setParams(p);
  }));
  document.querySelectorAll('.fz-nav-per').forEach((b) => b.addEventListener('click', () => {
    const passo = Number(b.getAttribute('data-passo'));
    const d = new Date(refAtual() + 'T12:00:00');
    const t = tipoAtual();
    if (t === 'dia') d.setDate(d.getDate() + passo);
    else if (t === 'semana') d.setDate(d.getDate() + 7 * passo);
    else if (t === 'ano') d.setFullYear(d.getFullYear() + passo);
    else if (t === 'perso') return;
    else { d.setDate(1); d.setMonth(d.getMonth() + passo); }
    dash.setParams({ref: iso(d)});
  }));
  document.querySelectorAll('.fz-hoje').forEach((b) => b.addEventListener('click', () => dash.setParams({ref: iso(new Date())})));
  const campoData = (sel, nome) => document.querySelectorAll(sel).forEach((inp) => inp.addEventListener('change', () => {
    if (inp.value && inp.validity.valid && Number(inp.value.slice(0, 4)) >= 2020) dash.setParams({[nome]: inp.value});
  }));
  campoData('.fz-ref', 'ref'); campoData('.fz-de', 'de'); campoData('.fz-ate', 'ate');
  dash.onData(() => {
    const t = tipoAtual();
    document.querySelectorAll('.fz-chip[data-tipo]').forEach((b) => { b.className = 'fz-chip' + (b.getAttribute('data-tipo') === t ? ' fz-on' : ''); b.setAttribute('aria-pressed', b.getAttribute('data-tipo') === t ? 'true' : 'false'); });
    document.querySelectorAll('.fz-so-perso').forEach((e) => { e.hidden = t !== 'perso'; });
    document.querySelectorAll('.fz-so-ref').forEach((e) => { e.hidden = t === 'perso'; });
    const per = linha('periodo');
    document.querySelectorAll('.fz-ref').forEach((i) => { if (document.activeElement !== i) i.value = refAtual(); });
    document.querySelectorAll('.fz-de').forEach((i) => { if (document.activeElement !== i) i.value = params().de || (per ? per.inicio : ''); });
    document.querySelectorAll('.fz-ate').forEach((i) => { if (document.activeElement !== i) i.value = params().ate || (per ? per.fim : ''); });
  });
  dash.draw('periodo_txt', (el) => {
    const p = linha('periodo');
    if (!p) { el.textContent = '—'; return; }
    const nomes = {dia: 'Dia', semana: 'Semana', mes: 'Mês', ano: 'Ano', perso: 'Personalizado'};
    const MC = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
    const d1 = new Date(p.inicio + 'T12:00:00'); const d2 = new Date(p.fim + 'T12:00:00');
    const curto = (d) => d.getDate() + ' ' + MC[d.getMonth()].slice(0, 3);
    let t;
    if (p.tipo === 'mes') t = MC[d1.getMonth()].replace(/^./, (c) => c.toUpperCase()) + ' ' + d1.getFullYear();
    else if (p.tipo === 'ano') t = 'Ano de ' + d1.getFullYear();
    else if (p.tipo === 'dia') t = curto(d1) + ' ' + d1.getFullYear();
    else t = curto(d1) + ' a ' + curto(d2) + (d2.getFullYear() !== new Date().getFullYear() ? ' ' + d2.getFullYear() : '');
    el.textContent = t; void nomes;
  });

  // ---------- Cartões de resumo ----------
  const cnt = (v) => (v == null ? '—' : String(v));
  const KPI = [
    ['k_rec', 'receitas', brl], ['k_des', 'despesas', brl], ['k_res', 'resultado', brl], ['k_saldo', 'saldo', brl],
    ['k_pagar', 'a_pagar', brl], ['k_venc', 'vencidas', brl], ['k_receber', 'a_receber', brl], ['k_livre', 'livre', brl],
    ['k_cartao', 'pago_cartao', brl], ['k_diz', 'dizimo', brl], ['k_ess', 'essencial_pct', pct], ['k_ndes', 'n_despesas', cnt],
    ['k_nrec', 'n_receitas', cnt], ['k_pctg', 'pct_gasto', pct], ['k_npagar', 'n_pagar', cnt],
    ['k_nvenc', 'n_vencidas', cnt], ['k_pctc', 'pct_cartao', pct], ['k_cs', 'contas_com_saldo', cnt], ['k_c', 'contas', cnt],
    ['k_vale', 'vale', brl], ['k_dzp', 'dizimo_pago', brl], ['k_dzd', 'dizimo_devido', brl], ['k_sal', 'salario', brl],
  ];
  KPI.forEach(([nome, campo, f]) => dash.draw(nome, (el) => {
    const r = linha('resumo');
    el.textContent = r ? f(r[campo]) : '—';
    if (nome === 'k_res' || nome === 'k_livre') el.classList.toggle('fz-neg', !!(r && r[campo] < 0));
    if (nome === 'k_venc') el.classList.toggle('fz-neg', !!(r && r[campo] > 0));
  }));
  dash.draw('bar_gasto', (el) => {
    const r = linha('resumo');
    const v = r && typeof r.pct_gasto === 'number' ? Math.min(1, r.pct_gasto) : 0;
    const f = document.createElement('div'); f.className = 'fz-bar-f' + (r && r.pct_gasto > 1 ? ' fz-bar-bad' : r && r.pct_gasto > 0.85 ? ' fz-bar-warn' : '');
    f.style.width = (v * 100) + '%';
    el.replaceChildren(f);
  });
  dash.draw('res_txt', (el) => {
    const r = linha('resumo');
    if (!r) { el.textContent = '—'; return; }
    el.textContent = r.resultado >= 0 ? 'Sobrou dinheiro no período' : 'Saiu mais do que entrou no período';
    el.className = 'fz-sub ' + (r.resultado >= 0 ? 'fz-pos-t' : 'fz-neg-t');
  });

  // ---------- Barras horizontais ----------
  function barras(el, id, opt) {
    if (falhou(el, id)) return;
    const rows = (dash.data(id).data || []).filter((r) => r.Valor);
    if (!rows.length) { vazio(el, opt.vazio || 'Nada no período.'); return; }
    const max = Math.max(...rows.map((r) => Math.abs(r.Valor)));
    const lista = document.createElement('div'); lista.className = 'fz-hb';
    rows.forEach((r, i) => {
      const lin = document.createElement('div'); lin.className = 'fz-hb-row';
      const nm = document.createElement('div'); nm.className = 'fz-hb-n'; nm.textContent = r.Nome;
      const tr = document.createElement('div'); tr.className = 'fz-hb-t';
      const fl = document.createElement('div'); fl.className = 'fz-hb-f';
      fl.style.background = opt.cor ? opt.cor(r, i) : COR[i % COR.length];
      fl.style.width = '0%';
      tr.appendChild(fl);
      const vl = document.createElement('div'); vl.className = 'fz-hb-v';
      const vv = document.createElement('span'); vv.textContent = (opt.fmt || brl)(r.Valor);
      vl.appendChild(vv);
      if (opt.parte && typeof r.Parte === 'number') { const pp = document.createElement('small'); pp.textContent = ' ' + pct(r.Parte); vl.appendChild(pp); }
      lin.append(nm, tr, vl);
      lista.appendChild(lin);
      const w = (Math.abs(r.Valor) / max * 100) + '%';
      if (reduz) requestAnimationFrame(() => { fl.style.width = w; }); else fl.style.width = w;
    });
    el.replaceChildren(lista);
  }
  const corTipo = {'Essencial': '#22C55E', 'Necessária': '#2DD4BF', 'Discricionária': '#F59E0B', 'Extraordinária': '#F43F5E', 'Dízimo e ofertas': '#A78BFA', 'A classificar': '#64748B'};
  const corStatus = {'Conciliado': '#22C55E', 'Transferência interna': '#38BDF8', 'Aguardando comprovante': '#F59E0B', 'Aguardando identificação': '#FB923C', 'Divergência de valor': '#F43F5E', 'Possível duplicidade': '#F472B6'};
  dash.draw('g_tipos', (el) => barras(el, 'tipos', {parte: true, cor: (r, i) => corTipo[r.Nome] || COR[i % COR.length]}));
  dash.draw('g_pessoas', (el) => barras(el, 'pessoas', {parte: true, cor: (r, i) => ['#38BDF8', '#F472B6', '#A78BFA'][i % 3]}));
  dash.draw('g_alim', (el) => barras(el, 'alim', {parte: true, vazio: 'Nenhum gasto com alimentação no período.'}));
  dash.draw('g_transp', (el) => barras(el, 'transp', {parte: true, vazio: 'Nenhum gasto com transporte no período.'}));
  dash.draw('g_conc', (el) => barras(el, 'conc_status', {fmt: (v) => v + ' mov.', cor: (r, i) => corStatus[r.Nome] || COR[i % COR.length]}));
  const ST = {estourou: ['Estourou', '#F43F5E'], quase: ['Quase no limite', '#F59E0B'], ritmo: ['No ritmo de passar', '#FB923C'], ok: ['Dentro do teto', '#22C55E']};
  dash.draw('g_orc', (el) => {
    if (falhou(el, 'orc')) return;
    const rows = (dash.data('orc').data || []).filter((r) => r.Tipo === 'Teto');
    if (!rows.length) { vazio(el, 'Não há plano para este mês na aba ORÇAMENTO.'); return; }
    const lista = document.createElement('div'); lista.className = 'fz-hb';
    rows.forEach((r) => {
      const lin = document.createElement('div'); lin.className = 'fz-hb-row' + (r.Item ? ' fz-hb-sub' : '');
      const nm = document.createElement('div'); nm.className = 'fz-hb-n'; nm.textContent = (r.Item ? '↳ ' : '') + r.Nome;
      const tr = document.createElement('div'); tr.className = 'fz-hb-t';
      const fl = document.createElement('div'); fl.className = 'fz-hb-f';
      fl.style.background = ST[r.Situacao] ? ST[r.Situacao][1] : '#22C55E';
      fl.style.width = Math.min(100, (r.Orcado > 0 ? r.Parte : (r.Valor > 0 ? 1 : 0)) * 100) + '%';
      tr.appendChild(fl);
      const vl = document.createElement('div'); vl.className = 'fz-hb-v'; vl.textContent = brl(r.Valor) + ' de ' + brl(r.Orcado);
      lin.append(nm, tr, vl); lista.appendChild(lin);
    });
    el.replaceChildren(lista);
  });
  dash.draw('alertas', (el) => {
    const s = dash.data('orc');
    if (s.status === 'error') { el.hidden = false; vazio(el, 'Não foi possível ler o plano orçamentário.'); return; }
    if (s.status !== 'ok') { el.hidden = true; el.replaceChildren(); return; }
    const all = (s.data || []).filter((r) => r.Tipo === 'Teto');
    el.hidden = false;
    const ordem = {estourou: 0, quase: 1, ritmo: 2};
    const ruins = all.filter((r) => r.Situacao !== 'ok').sort((x, y) => (ordem[x.Situacao] - ordem[y.Situacao]) || y.Parte - x.Parte);
    const mesTxt = all[0] ? all[0].Mes : '';
    const tit = document.createElement('div'); tit.className = 'fz-al-t';
    if (!all.length) { tit.textContent = 'Plano orçamentário: não há plano para este mês.'; el.className = 'fz-alert fz-al-ok'; el.replaceChildren(tit); return; }
    if (!ruins.length) { tit.textContent = '✓ Orçamento de ' + mesTxt + ': tudo dentro do teto.'; el.className = 'fz-alert fz-al-ok'; el.replaceChildren(tit); return; }
    const nE = ruins.filter((r) => r.Situacao === 'estourou').length;
    tit.textContent = (nE ? '⚠ ' : '● ') + 'Orçamento de ' + mesTxt + ': ' + ruins.length + (ruins.length === 1 ? ' item pede atenção' : ' itens pedem atenção');
    el.className = 'fz-alert ' + (nE ? 'fz-al-bad' : 'fz-al-warn');
    const box = document.createElement('div'); box.className = 'fz-al-l';
    ruins.forEach((r) => {
      const it = document.createElement('div'); it.className = 'fz-al-i';
      const tag = document.createElement('span'); tag.className = 'fz-al-tag'; tag.style.background = ST[r.Situacao][1]; tag.textContent = ST[r.Situacao][0];
      const n = document.createElement('b'); n.textContent = r.Nome;
      const d = document.createElement('span'); d.className = 'fz-mut';
      if (r.Situacao === 'estourou') d.textContent = brl(r.Valor) + ' de ' + brl(r.Orcado) + ' · passou ' + brl(r.Valor - r.Orcado);
      else if (r.Situacao === 'quase') d.textContent = brl(r.Valor) + ' de ' + brl(r.Orcado) + ' · restam ' + brl(r.Falta);
      else d.textContent = brl(r.Valor) + ' de ' + brl(r.Orcado) + ' · nesse ritmo fecha o mês em ~' + brl(r.Projecao);
      it.append(tag, n, d); box.appendChild(it);
    });
    el.replaceChildren(tit, box);
  });

  // ---------- Categorias ----------
  dash.draw('g_cat', (el) => {
    if (falhou(el, 'categorias')) return;
    const rows = (dash.data('categorias').data || []).filter((r) => r.Valor > 0);
    const total = rows.reduce((s, r) => s + r.Valor, 0);
    barras(el, 'categorias', {parte: true, vazio: 'Nenhuma despesa no período.'});
    if (rows.length) { const t = document.createElement('div'); t.className = 'fz-sub'; t.style.marginTop = '10px'; t.textContent = 'Total do período: ' + brl(total); el.appendChild(t); }
  });

  // ---------- Barras mês a mês ----------
  dash.draw('g_mensal', (el) => {
    if (falhou(el, 'mensal')) return;
    const rows = dash.data('mensal').data || [];
    el.replaceChildren();
    const W = Math.max(300, el.clientWidth); const H = 240; const m = {t: 12, r: 8, b: 28, l: 64};
    const x0 = d3.scaleBand().domain(rows.map((r) => r.Mes)).range([m.l, W - m.r]).padding(0.25);
    const x1 = d3.scaleBand().domain(['Receitas', 'Despesas']).range([0, x0.bandwidth()]).padding(0.08);
    const max = d3.max(rows, (r) => Math.max(r.Receitas, r.Despesas)) || 1;
    const y = d3.scaleLinear().domain([0, max]).nice().range([H - m.b, m.t]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', 'Barras com receitas e despesas de cada mês do ano');
    svg.append('g').attr('class', 'fz-grid').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => 'R$ ' + d3.format(',.0f')(v).replace(/,/g, '.')))
      .call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'fz-ax').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x0).tickFormat((s) => MESES[Number(s.slice(5, 7)) - 1]).tickSize(0))
      .call((g) => g.select('.domain').remove());
    const t = dica(el);
    const cores = {Receitas: '#22C55E', Despesas: '#F43F5E'};
    svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r) => `translate(${x0(r.Mes)},0)`)
      .selectAll('rect').data((r) => ['Receitas', 'Despesas'].map((k) => ({k, v: r[k], r}))).join('rect')
      .attr('x', (d) => x1(d.k)).attr('width', x1.bandwidth()).attr('rx', 3)
      .attr('y', (d) => y(d.v)).attr('height', (d) => Math.max(0, y(0) - y(d.v))).attr('fill', (d) => cores[d.k])
      .on('mousemove', (ev, d) => mostra(t, el, ev, [mes(d.r.Mes), 'Receitas: ' + brl(d.r.Receitas), 'Despesas: ' + brl(d.r.Despesas), 'Resultado: ' + brl(d.r.Resultado)]))
      .on('mouseleave', () => { t.hidden = true; });
    el.insertBefore(svg.node(), t);
  });

  // ---------- Gasto acumulado ----------
  dash.draw('g_diario', (el) => {
    if (falhou(el, 'diario')) return;
    const rows = dash.data('diario').data || [];
    if (rows.length < 2) { vazio(el, rows.length ? 'Gasto do dia: ' + brl(rows[0].Gasto) : 'Sem dias no período.'); return; }
    el.replaceChildren();
    const W = Math.max(300, el.clientWidth); const H = 240; const m = {t: 12, r: 12, b: 28, l: 64};
    const x = d3.scaleUtc().domain([new Date(rows[0].Dia + 'T00:00:00Z'), new Date(rows[rows.length - 1].Dia + 'T00:00:00Z')]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.Acumulado) || 1]).nice().range([H - m.b, m.t]);
    const yb = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.Gasto) || 1]).range([H - m.b, H - m.b - 70]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', 'Linha com o gasto acumulado dia a dia no período');
    svg.append('g').attr('class', 'fz-grid').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => 'R$ ' + d3.format(',.0f')(v).replace(/,/g, '.')))
      .call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'fz-ax').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).ticks(Math.min(6, rows.length)).tickFormat(d3.utcFormat('%d/%m')).tickSize(0)).call((g) => g.select('.domain').remove());
    const bw = Math.max(1, (W - m.l - m.r) / rows.length - 2);
    svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', (r) => x(new Date(r.Dia + 'T00:00:00Z')) - bw / 2).attr('width', bw)
      .attr('y', (r) => yb(r.Gasto)).attr('height', (r) => (H - m.b) - yb(r.Gasto)).attr('fill', '#38BDF8').attr('opacity', 0.25);
    const grad = svg.append('defs').append('linearGradient').attr('id', 'fzArea').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    grad.append('stop').attr('offset', '0%').attr('stop-color', '#F43F5E').attr('stop-opacity', 0.35);
    grad.append('stop').attr('offset', '100%').attr('stop-color', '#F43F5E').attr('stop-opacity', 0);
    const xd = (r) => x(new Date(r.Dia + 'T00:00:00Z'));
    svg.append('path').datum(rows).attr('fill', 'url(#fzArea)').attr('d', d3.area().x(xd).y0(H - m.b).y1((r) => y(r.Acumulado)));
    svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', '#F43F5E').attr('stroke-width', 2.2).attr('d', d3.line().x(xd).y((r) => y(r.Acumulado)));
    const ponto = svg.append('circle').attr('r', 4).attr('fill', '#F43F5E').attr('stroke', '#0B1220').attr('stroke-width', 2).attr('opacity', 0);
    const t = dica(el);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev) => {
        const [px] = d3.pointer(ev);
        const d0 = x.invert(px); let best = rows[0];
        for (const r of rows) if (Math.abs(new Date(r.Dia + 'T00:00:00Z') - d0) < Math.abs(new Date(best.Dia + 'T00:00:00Z') - d0)) best = r;
        ponto.attr('cx', xd(best)).attr('cy', y(best.Acumulado)).attr('opacity', 1);
        mostra(t, el, ev, [dt(best.Dia), 'Gasto no dia: ' + brl(best.Gasto), 'Acumulado: ' + brl(best.Acumulado)]);
      })
      .on('mouseleave', () => { t.hidden = true; ponto.attr('opacity', 0); });
    el.insertBefore(svg.node(), t);
  });

  // ---------- Tabelas ----------
  function tabela(el, id, filtro, cols, opt) {
    const s = dash.data(id);
    if (s.status === 'error') { el.replaceChildren(); const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols.length; td.className = 'fz-vazio'; td.textContent = 'Não carregou: ' + (s.error || ''); tr.appendChild(td); el.appendChild(tr); return; }
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    let rows = (s.data || []).filter(filtro);
    if (opt && opt.ordem) rows = rows.slice().sort(opt.ordem);
    if (opt && opt.max) rows = rows.slice(0, opt.max);
    const tab = el.closest('table');
    const rotulos = tab ? [...tab.querySelectorAll('thead th')].map((th) => th.textContent.trim()) : [];
    el.replaceChildren(...(rows.length ? rows.map((r) => {
      const tr = document.createElement('tr');
      cols.forEach((c, ci) => {
        const td = document.createElement('td');
        td.setAttribute('data-label', rotulos[ci] || '');
        const v = r[c.k];
        td.textContent = c.f ? c.f(v, r) : (v == null ? '' : String(v));
        if (c.cls) td.className = typeof c.cls === 'function' ? c.cls(v, r) : c.cls;
        tr.appendChild(td);
      });
      // No celular: título e valor na primeira linha; o resto numa linha pequena embaixo.
      const tds = [...tr.children];
      const principal = tds.find((t, i) => i > 0 && /\bfz-num\b/.test(t.className));
      if (principal) principal.classList.add('fz-main');
      const sub = document.createElement('td'); sub.className = 'fz-msub';
      tds.forEach((t, i) => {
        if (i === 0 || t === principal || !t.textContent.trim()) return;
        const sp = document.createElement('span'); sp.textContent = t.textContent;
        if (/fz-pill/.test(t.className)) sp.className = 'fz-mpill ' + t.className.replace(/fz-pill|fz-num/g, '').trim();
        else if (/fz-neg-t|fz-pos-t/.test(t.className)) sp.className = (t.className.match(/fz-(neg|pos)-t/) || [''])[0];
        sub.appendChild(sp);
      });
      tr.appendChild(sub);
      if (opt && opt.toque) { tr.classList.add('fz-toque'); tr.tabIndex = 0; tr.addEventListener('click', () => opt.toque(r)); tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') opt.toque(r); }); }
      if (opt && opt.acoes) {
        const td = document.createElement('td'); td.className = 'fz-acoes'; td.setAttribute('data-label', '');
        opt.acoes(r).forEach((a) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'fz-acao' + (a.cls ? ' ' + a.cls : ''); if (a.ic && window.IC) { b.appendChild(window.IC(a.ic)); if (a.txt) b.appendChild(document.createTextNode(a.txt)); } else b.textContent = a.txt; b.setAttribute('aria-label', a.title || a.txt); b.title = a.title || a.txt; b.addEventListener('click', (ev) => { ev.stopPropagation(); a.fn(r, b); }); td.appendChild(b); });
        tr.appendChild(td);
      }
      return tr;
    }) : [(() => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols.length + (opt && opt.acoes ? 1 : 0); td.className = 'fz-vazio'; td.textContent = (opt && opt.vazio) || 'Nada para mostrar.'; tr.appendChild(td); return tr; })()]));
  }
  const num = 'fz-num';
  const sit = (v) => 'fz-pill ' + (v === 'VENCIDA' ? 'fz-p-bad' : v === 'A vencer' ? 'fz-p-warn' : v === 'Paga' ? 'fz-p-ok' : 'fz-p-mut');
  const porVenc = (a, b) => String(a.Vencimento || '9999').localeCompare(String(b.Vencimento || '9999'));
  dash.draw('t_pagar', (el) => tabela(el, 'pagar', (r) => r.Credor && r['Status do pagamento'] !== 'Pago', [
    {k: 'Credor'}, {k: 'Vencimento', f: (v) => dt(v) || 'sem data'}, {k: 'Descrição', cls: 'fz-desc fz-mut'}, {k: 'Valor', f: brl, cls: num}, {k: 'Situação', cls: sit},
  ], {ordem: porVenc, vazio: 'Nenhuma conta em aberto.'}));
  const porPrev = (a, b) => String(a['Data prevista'] || '9999').localeCompare(String(b['Data prevista'] || '9999'));
  dash.draw('t_receber', (el) => tabela(el, 'receber', (r) => r.Origem && r['Situação'] !== 'Recebido', [
    {k: 'Origem'}, {k: 'Data prevista', f: (v) => dt(v) || 'sem data'}, {k: 'Titular'}, {k: 'Valor previsto', f: brl, cls: num},
  ], {ordem: porPrev, vazio: 'Nada a receber no momento.'}));
  dash.draw('ini_rec_prox', (el) => {
    const s = dash.data('receber');
    if (s.status !== 'ok') { el.textContent = ''; return; }
    const ab = (s.data || []).filter((r) => r.Origem && r['Situação'] !== 'Recebido').sort(porPrev);
    if (!ab.length) { el.textContent = 'Nada previsto para entrar.'; return; }
    const p = ab[0];
    const nome = String(p.Origem || '').replace(/ \(.*\)$/, '').replace(/ Ltda.*$/i, '');
    el.textContent = 'Próximo: ' + nome + ' · ' + brl(p['Valor previsto']) + (p['Data prevista'] ? ' em ' + dtc(p['Data prevista']) : '') + (ab.length > 1 ? ' · +' + (ab.length - 1) + ' previsto(s)' : '');
  });
  dash.draw('t_recebidas', (el) => {
    const p = linha('periodo');
    tabela(el, 'receitas', (r) => r.ID && r['Situação'] === 'Recebido' && p && typeof r['Data para análise'] === 'string' && r['Data para análise'] >= p.inicio && r['Data para análise'] <= p.fim, [
      {k: 'Origem', cls: 'fz-desc'}, {k: 'Data para análise', f: dtc}, {k: 'Titular', cls: 'fz-mut'}, {k: 'Conta de destino', cls: 'fz-mut'}, {k: 'Valor líquido recebido', f: brl, cls: 'fz-num fz-pos-t'},
    ], {ordem: (a, b) => String(b['Data para análise']).localeCompare(String(a['Data para análise'])), vazio: 'Nada recebido neste período.'});
  });
  dash.draw('t_dividas', (el) => tabela(el, 'dividas', (r) => r.Credor, [
    {k: 'Credor', cls: 'fz-desc'}, {k: 'Titular'}, {k: 'Saldo devedor', f: (v) => (v == null ? 'a levantar' : brl(v)), cls: num},
    {k: 'Valor da parcela', f: (v) => (v == null ? '' : brl(v)), cls: num}, {k: 'Parcelas restantes', cls: num},
    {k: 'Estratégia de quitação', f: (v) => v || '', cls: (v) => (v && /Quitada/i.test(v) ? 'fz-pill fz-p-ok' : 'fz-mut')},
  ], {vazio: 'Nenhuma dívida cadastrada.'}));
  dash.draw('t_fixas', (el) => {
    const s = dash.data('fixas');
    if (s.status === 'error') { vazio(el, 'Não carregou.'); return; }
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    const h = new Date(); const meses = [];
    for (let i = 2; i >= 0; i--) { const d = new Date(h.getFullYear(), h.getMonth() - i, 1); meses.push(pad(d.getMonth() + 1) + '/' + d.getFullYear()); }
    const rotMes = (k) => MESES[Number(k.slice(0, 2)) - 1] + '/' + k.slice(5, 7);
    const cols = [
      {k: 'Conta', r: 'Conta'}, {k: 'Situação', r: 'Situação', cls: 'fz-mut'}, {k: 'Dia de vencimento', r: 'Dia', cls: num},
      ...meses.map((m) => ({k: m, r: rotMes(m), f: (v) => (typeof v === 'number' ? brl(v) : ''), cls: num})),
      {k: 'Média', r: 'Média', f: (v) => (typeof v === 'number' ? brl(v) : ''), cls: num},
    ];
    const tab = document.createElement('table');
    const th = document.createElement('thead'); const trh = document.createElement('tr');
    cols.forEach((c) => { const e = document.createElement('th'); e.textContent = c.r; if (c.cls === num) e.className = num; trh.appendChild(e); });
    th.appendChild(trh);
    const tb = document.createElement('tbody');
    const rows = (s.data || []).filter((r) => r.Conta);
    if (!rows.length) { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols.length; td.className = 'fz-vazio'; td.textContent = 'Nenhuma conta fixa cadastrada.'; tr.appendChild(td); tb.appendChild(tr); }
    rows.forEach((r) => {
      const tr = document.createElement('tr');
      cols.forEach((c) => { const td = document.createElement('td'); td.setAttribute('data-label', c.r); const v = r[c.k]; td.textContent = c.f ? c.f(v) : (v == null ? '' : String(v)); if (c.cls) td.className = c.cls; tr.appendChild(td); });
      tb.appendChild(tr);
    });
    tab.append(th, tb); el.replaceChildren(tab);
  });

  // ---------- Nome limpo (separado do orçamento) ----------
  const nlRows = () => { const s = dash.data('nomelimpo'); return s.status === 'ok' ? (s.data || []).filter((r) => r.ID && r.Credor) : null; };
  const nlQuitada = (r) => /quitad|pag[ao]$/i.test(String(r['Situação'] || ''));
  const nlOferta = (r) => {
    if (typeof r['Oferta à vista'] === 'number') return {v: r['Oferta à vista'], txt: brl(r['Oferta à vista']) + ' à vista'};
    const p = String(r['Parcelamento oferecido'] || '');
    const m = p.match(/(\d+)\s*x\s*R\$\s*([\d.]+,\d{2})/i);
    if (m) { const v = Number(m[1]) * Number(m[2].replace(/\./g, '').replace(',', '.')); return {v, txt: m[1] + 'x R$ ' + m[2] + ' (' + brl(v) + ')'}; }
    return {v: null, txt: 'a levantar'};
  };
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  dash.draw('nl_resumo', (el) => {
    const s = dash.data('nomelimpo');
    if (s.status === 'error') { vazio(el, 'Aba NOME LIMPO não encontrada (opcional).'); return; }
    const rows = nlRows(); if (!rows) { el.replaceChildren(); return; }
    if (!rows.length) { vazio(el, 'Nenhuma dívida cadastrada.'); return; }
    const ab = rows.filter((r) => !nlQuitada(r));
    const n = (v) => (typeof v === 'number' ? v : 0);
    const emAberto = ab.reduce((a, r) => a + n(r['Valor atual (em aberto)']), 0);
    const ofertas = ab.reduce((a, r) => a + n(nlOferta(r).v), 0);
    const semOferta = ab.filter((r) => nlOferta(r).v == null).length;
    const neg = ab.filter((r) => /negativad/i.test(String(r['Situação'] || '')));
    const pago = rows.reduce((a, r) => a + n(r['Valor pago']), 0);
    const quit = rows.length - ab.length;
    const card = (acc, rot, val, sub) => { const c = mk('div', 'fz-card'); c.style.setProperty('--acc', acc); c.append(mk('div', 'fz-k-l', rot), mk('div', 'fz-k-s', val)); if (sub) c.appendChild(mk('div', 'fz-sub', sub)); return c; };
    const g = mk('div', 'fz-grid4');
    g.append(
      card('#F43F5E', 'Em aberto (valor cheio)', brl(emAberto), ab.length + (ab.length === 1 ? ' dívida' : ' dívidas') + ' sem quitar'),
      card('#22C55E', 'Pelas ofertas de hoje', brl(ofertas), 'economia de ' + brl(emAberto - ofertas) + (semOferta ? ' · ' + semOferta + ' sem oferta' : '')),
      card('#A78BFA', 'Negativadas (pesam no score)', String(neg.length), neg.length ? neg.map((r) => String(r.Credor).replace(/ \(.*\)$/, '')).join(' · ') : 'nenhuma'),
      card('#38BDF8', 'Já quitado', quit + ' de ' + rows.length, 'pago até agora: ' + brl(pago)),
    );
    const tr = mk('div', 'fz-uso'); const f = mk('div', 'fz-uso-f'); f.style.background = '#22C55E'; f.style.width = (rows.length ? quit / rows.length * 100 : 0) + '%'; tr.appendChild(f);
    tr.style.marginBottom = '12px';
    el.replaceChildren(g, tr);
  });
  dash.draw('t_nomelimpo', (el) => tabela(el, 'nomelimpo', (r) => r.ID && r.Credor, [
    {k: 'Prioridade', f: (v) => (v == null ? '—' : String(v)), cls: num}, {k: 'Credor', cls: 'fz-desc'},
    {k: 'Situação', cls: (v) => 'fz-pill ' + (/quitad/i.test(String(v || '')) ? 'fz-p-ok' : /negativad/i.test(String(v || '')) ? 'fz-p-bad' : 'fz-p-warn')},
    {k: 'Valor atual (em aberto)', f: (v) => (typeof v === 'number' ? brl(v) : 'a levantar'), cls: num},
    {k: 'Oferta à vista', f: (v, r) => nlOferta(r).txt, cls: 'fz-num fz-pos-t'},
  ], {ordem: (a, b) => (typeof a.Prioridade === 'number' ? a.Prioridade : 99) - (typeof b.Prioridade === 'number' ? b.Prioridade : 99), vazio: 'Nenhuma dívida cadastrada.'}));
  dash.draw('t_pend', (el) => tabela(el, 'pendencias', (r) => r['Pendência'] && r['Situação'] === 'Aberta', [
    {k: 'Pendência', cls: 'fz-desc'}, {k: 'Nº', cls: num}, {k: 'O que resolve', cls: 'fz-mut'},
  ], {vazio: 'Nenhuma pendência aberta.'}));
  dash.draw('t_ult', (el) => {
    const p = linha('periodo');
    tabela(el, 'despesas', (r) => r.ID && p && typeof r['Data para análise'] === 'string' && r['Data para análise'] >= p.inicio && r['Data para análise'] <= p.fim, [
      {k: 'Descrição', cls: 'fz-desc'}, {k: 'Data para análise', f: dtc}, {k: 'Categoria', cls: 'fz-mut'}, {k: 'Quem pagou', cls: 'fz-mut'}, {k: 'Valor', f: brl, cls: 'fz-num fz-neg-t'},
    ], {ordem: (a, b) => String(b['Data para análise']).localeCompare(String(a['Data para análise'])) || String(b.ID).localeCompare(String(a.ID)), max: 15, vazio: 'Nenhuma despesa no período.'});
  });
  dash.draw('t_fat', (el) => tabela(el, 'cartao_faturas', (r) => r['Mês da fatura'], [
    {k: 'Mês da fatura', f: mes}, {k: 'Valor da fatura', f: brl, cls: num}, {k: 'Valor pago', f: brl, cls: num}, {k: 'Data do pagamento', f: dt},
  ], {vazio: 'Nenhuma fatura lançada.'}));
  dash.draw('t_compras', (el) => tabela(el, 'cartao_compras', (r) => r['Descrição'], [
    {k: 'Descrição', cls: 'fz-desc'}, {k: 'Data da compra', f: dtc}, {k: 'Valor total', f: brl, cls: num},
  ], {ordem: (a, b) => String(b['Data da compra']).localeCompare(String(a['Data da compra'])), vazio: 'Nenhuma compra lançada.'}));

  // ---------- Preços por grupo ----------
  const GRUPOS = [
    ['todos', 'Todos', null],
    ['alim', 'Alimentação', ['Hortifruti', 'Alimentos básicos', 'Laticínios', 'Carnes e proteínas', 'Bebidas', 'Lanches e guloseimas']],
    ['saude', 'Saúde', ['Saúde']],
    ['hig', 'Higiene', ['Higiene pessoal']],
    ['limp', 'Limpeza', ['Produtos de limpeza']],
    ['esc', 'Material escolar', ['Material escolar']],
    ['out', 'Outros', null],
  ];
  const conhecidas = GRUPOS.filter((g) => g[2]).flatMap((g) => g[2]);
  const grupoAtual = () => (GRUPOS.some((g) => g[0] === params().pgrupo) ? params().pgrupo : 'todos');
  const noGrupo = (r, id) => {
    if (id === 'todos') return true;
    if (id === 'out') return !conhecidas.includes(r.Categoria);
    return GRUPOS.find((x) => x[0] === id)[2].includes(r.Categoria);
  };
  const itensPreco = () => { const s = dash.data('alimentacao'); return s.status === 'ok' ? (s.data || []).filter((r) => r['Produto padronizado'] || r['Descrição no cupom']) : []; };
  const nnum = (v) => (typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(,\d+)?$/.test(v.trim()) ? Number(v.trim().replace(',', '.')) : null));
  const nomeItem = (r) => String(r.Item || r['Produto padronizado'] || r['Descrição no cupom'] || '');
  const FRUTAS = /^(banana|maçã|uva|laranja|limão|abacate|mamão|melancia|melão|abacaxi|manga|pera|goiaba|morango|tangerina|kiwi|caju|acerola|maracujá|ameixa|coco)/i;
  const subgrupo = (r) => (r.Categoria === 'Hortifruti' ? (FRUTAS.test(nomeItem(r)) ? 'Frutas' : 'Verduras e legumes') : (r.Categoria || 'Sem categoria'));
  const mesDe = (r) => (typeof r['Mês de referência'] === 'string' && /^\d{4}-\d{2}$/.test(r['Mês de referência']) ? r['Mês de referência'] : (typeof r.Data === 'string' && /^\d{4}-\d{2}/.test(r.Data) ? r.Data.slice(0, 7) : ''));
  const dataRef = (r) => { const d = typeof r.Data === 'string' ? r.Data : ''; const mr = mesDe(r); return mr && d && d.slice(0, 7) !== mr ? mr + '-01' : d; };
  const noMes = (r) => { const p = linha('periodo'); const d = dataRef(r); return !p || (d !== '' && d >= p.inicio && d <= p.fim); };
  const qtdTxt = (q, u) => {
    const f = (x, d) => x.toLocaleString('pt-BR', {maximumFractionDigits: d});
    if (u === 'kg') return q < 1 ? f(q * 1000, 0) + ' g' : f(q, 2) + ' kg';
    if (u === 'L') return q < 1 ? f(q * 1000, 0) + ' ml' : f(q, 2) + ' L';
    return f(q, 1) + ' ' + (u || 'un');
  };
  const pgCompras = document.getElementById('pg-compras');
  if (pgCompras) pgCompras.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-pgrupo]');
    if (b) dash.setParams({pgrupo: b.getAttribute('data-pgrupo')});
  });
  dash.draw('f_precos', (el) => {
    const s = dash.data('alimentacao');
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    const rows = itensPreco(); const atual = grupoAtual();
    el.replaceChildren(...GRUPOS.map(([id, nome]) => {
      const sel = rows.filter((r) => noGrupo(r, id) && noMes(r));
      if (id !== 'todos' && id !== atual && !sel.length) return null;
      const tot = sel.reduce((a, r) => a + (typeof r['Preço total'] === 'number' ? r['Preço total'] : 0), 0);
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'fz-chip' + (id === atual ? ' fz-on' : ''); b.setAttribute('aria-pressed', id === atual ? 'true' : 'false');
      b.setAttribute('data-pgrupo', id);
      const n = document.createElement('span'); n.textContent = nome;
      const v = document.createElement('small'); v.className = 'fz-chip-v'; v.textContent = ' ' + brl(tot);
      b.append(n, v); return b;
    }).filter(Boolean));
  });
  dash.draw('t_precos', (el) => tabela(el, 'alimentacao', (r) => (r['Produto padronizado'] || r['Descrição no cupom']) && noGrupo(r, grupoAtual()) && noMes(r), [
    {k: 'Produto padronizado', f: (v, r) => v || r['Descrição no cupom'] || ''}, {k: 'Data', f: dtc}, {k: 'Estabelecimento', f: (v) => String(v || '').replace(/ \(.*\)$/, ''), cls: 'fz-mut'},
    {k: 'Marca', f: (v) => v || '', cls: 'fz-mut'}, {k: 'Categoria', cls: 'fz-mut'},
    {k: 'Preço total', f: brl, cls: num}, {k: 'Preço por kg / L / un', f: (v, r) => (typeof v === 'number' ? brl(v) + (r['Unidade de medida'] ? '/' + r['Unidade de medida'] : '') : ''), cls: num},
  ], {ordem: (a, b) => String(b.Data).localeCompare(String(a.Data)) || String(a.Categoria).localeCompare(String(b.Categoria)), max: 200, vazio: grupoAtual() === 'todos' ? 'Ainda não há cupom fiscal lançado.' : 'Nenhum item desse grupo ainda.'}));

  dash.draw('g_produtos', (el) => {
    const s = dash.data('alimentacao');
    if (s.status === 'error') { vazio(el, 'Não carregou.'); return; }
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    const g = grupoAtual();
    const rows = itensPreco().filter((r) => noGrupo(r, g) && noMes(r));
    if (!rows.length) { vazio(el, 'Nenhuma compra com cupom nesse período e grupo.'); return; }
    const val = (r) => (typeof r['Preço total'] === 'number' ? r['Preço total'] : 0);
    const mapa = new Map();
    rows.forEach((r) => {
      const sg = subgrupo(r); const it = nomeItem(r);
      if (!mapa.has(sg)) mapa.set(sg, new Map());
      const gm = mapa.get(sg); if (!gm.has(it)) gm.set(it, []); gm.get(it).push(r);
    });
    const resumo = (nome, lista) => {
      const q = {}; const menor = {}; const lojas = new Set();
      lista.forEach((r) => {
        const u = String(r['Unidade de medida'] || 'un');
        const qt = nnum(r['Quantidade comprada']); const ct = nnum(r['Conteúdo por item (kg, L ou un)']);
        if (qt != null) q[u] = (q[u] || 0) + (ct ? qt * ct : qt);
        const loja = String(r.Estabelecimento || '').replace(/ \(.*\)$/, '');
        if (loja) lojas.add(loja);
        const pu = r['Preço por kg / L / un'];
        if (typeof pu === 'number' && (!menor[u] || pu < menor[u].p)) menor[u] = {p: pu, loja};
      });
      const us = Object.keys(q);
      const tot = lista.reduce((a, r) => a + val(r), 0);
      return {nome, tot, n: lista.length, q, us, menor, lojas, medio: us.length === 1 && q[us[0]] > 0 ? {p: tot / q[us[0]], u: us[0]} : null};
    };
    const grupos = [...mapa].map(([sg, gm]) => {
      const itens = [...gm].map(([it, lista]) => resumo(it, lista)).sort((a, b) => b.tot - a.tot);
      return {sg, itens, tot: itens.reduce((a, x) => a + x.tot, 0)};
    }).sort((a, b) => b.tot - a.tot);
    const geral = grupos.reduce((a, x) => a + x.tot, 0);
    const maxIt = Math.max(...grupos.flatMap((x) => x.itens.map((i) => i.tot)), 0.01);
    el.replaceChildren(...grupos.map((gr, gi) => {
      const cor = COR[gi % COR.length];
      const box = mk('div', 'fz-pg');
      const h = mk('div', 'fz-pg-h');
      const hn = mk('span', null, gr.sg); hn.style.borderLeftColor = cor;
      const hv = mk('b', null, brl(gr.tot)); hv.appendChild(mk('small', null, ' ' + pct(geral ? gr.tot / geral : 0)));
      h.append(hn, hv); box.appendChild(h);
      gr.itens.forEach((x) => {
        const it = mk('div', 'fz-pi');
        const n = mk('div', 'fz-pi-n', x.nome);
        const qtd = x.us.map((u) => qtdTxt(x.q[u], u)).join(' + ');
        n.appendChild(mk('small', null, (qtd ? qtd + ' · ' : '') + x.n + (x.n === 1 ? ' compra' : ' compras')));
        const v = mk('div', 'fz-pi-v', brl(x.tot));
        if (x.medio && x.n > 1) v.appendChild(mk('small', null, 'média ' + brl(x.medio.p) + '/' + x.medio.u));
        else if (x.medio) v.appendChild(mk('small', null, brl(x.medio.p) + '/' + x.medio.u));
        const t = mk('div', 'fz-pi-t'); const f = mk('div', 'fz-pi-f'); f.style.background = cor; f.style.width = (x.tot / maxIt * 100) + '%'; t.appendChild(f);
        it.append(n, v, t);
        if (x.lojas.size > 1) {
          const u = x.medio ? x.medio.u : (['kg', 'L'].find((k) => x.us.includes(k)) || x.us[0]);
          const mn = x.menor[u];
          if (mn) it.appendChild(mk('div', 'fz-pi-x', 'Mais barato: ' + brl(mn.p) + '/' + u + ' em ' + mn.loja));
        } else if (x.lojas.size === 1) it.appendChild(mk('div', 'fz-pi-o', 'Comprado só em ' + [...x.lojas][0]));
        box.appendChild(it);
      });
      return box;
    }));
  });

  // ---------- Histórico de preço ----------
  const itensHist = () => {
    const m = new Map();
    itensPreco().forEach((r) => { if (typeof r['Preço por kg / L / un'] !== 'number' || typeof r.Data !== 'string') return; const k = nomeItem(r); m.set(k, (m.get(k) || 0) + 1); });
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pt-BR'));
  };
  const itemAtualH = () => { const l = itensHist(); const p = params().pitem; return l.some((x) => x[0] === p) ? p : (l[0] ? l[0][0] : ''); };
  if (pgCompras) pgCompras.addEventListener('change', (ev) => { const sx = ev.target.closest('[data-pitem]'); if (sx) dash.setParams({pitem: sx.value}); });
  dash.draw('f_hist', (el) => {
    const s = dash.data('alimentacao');
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    const l = itensHist(); const at = itemAtualH();
    if (!l.length) { el.replaceChildren(); return; }
    const lab = mk('label', 'fz-sel-l');
    const sel = mk('select', 'fz-sel'); sel.setAttribute('data-pitem', '');
    l.forEach(([n, c]) => { const o = document.createElement('option'); o.value = n; o.textContent = n + ' (' + c + (c === 1 ? ' compra)' : ' compras)'); if (n === at) o.selected = true; sel.appendChild(o); });
    lab.append(mk('span', null, 'Produto'), sel); el.replaceChildren(lab);
  });
  dash.draw('g_hist', (el) => {
    if (falhou(el, 'alimentacao')) return;
    const it = itemAtualH();
    let rows = itensPreco().filter((r) => nomeItem(r) === it && typeof r['Preço por kg / L / un'] === 'number' && typeof r.Data === 'string');
    if (!rows.length) { vazio(el, 'Ainda não há preços para mostrar.'); return; }
    const cont = {}; rows.forEach((r) => { const u0 = String(r['Unidade de medida'] || 'un'); cont[u0] = (cont[u0] || 0) + 1; });
    const u = Object.keys(cont).sort((a, b) => cont[b] - cont[a])[0];
    rows = rows.filter((r) => String(r['Unidade de medida'] || 'un') === u).sort((a, b) => a.Data.localeCompare(b.Data));
    const loja = (r) => String(r.Estabelecimento || '?').replace(/ \(.*\)$/, '');
    const lojas = [...new Set(rows.map(loja))];
    const cor = (l) => COR[lojas.indexOf(l) % COR.length];
    const pv = (r) => r['Preço por kg / L / un'];
    el.replaceChildren();
    const W = Math.max(300, el.clientWidth); const H = 220; const m = {t: 14, r: 14, b: 28, l: 72};
    const d0 = new Date(rows[0].Data + 'T00:00:00Z'); const d1 = new Date(rows[rows.length - 1].Data + 'T00:00:00Z');
    const x = d3.scaleUtc().domain(+d0 === +d1 ? [new Date(+d0 - 864e5 * 3), new Date(+d1 + 864e5 * 3)] : [d0, d1]).range([m.l + 8, W - m.r - 8]);
    const y = d3.scaleLinear().domain([0, d3.max(rows, pv) * 1.15]).nice().range([H - m.b, m.t]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', 'Preço de ' + it + ' em cada compra, por loja');
    svg.append('g').attr('class', 'fz-grid').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => brl(v))).call((g) => g.select('.domain').remove());
    svg.append('g').attr('class', 'fz-ax').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.min(6, rows.length)).tickFormat(d3.utcFormat('%d/%m')).tickSize(0)).call((g) => g.select('.domain').remove());
    const xd = (r) => x(new Date(r.Data + 'T00:00:00Z'));
    svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', '#475569').attr('stroke-width', 1.5).attr('stroke-dasharray', '3 3').attr('d', d3.line().x(xd).y((r) => y(pv(r))));
    const t = dica(el);
    svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', xd).attr('cy', (r) => y(pv(r))).attr('r', 5.5).attr('fill', (r) => cor(loja(r))).attr('stroke', '#0B1220').attr('stroke-width', 1.5)
      .on('mousemove', (ev, r) => mostra(t, el, ev, [dt(r.Data) + ' · ' + loja(r), String(r['Produto padronizado'] || it), brl(pv(r)) + '/' + u]))
      .on('mouseleave', () => { t.hidden = true; });
    el.insertBefore(svg.node(), t);
    const leg = mk('div', 'fz-hleg');
    lojas.forEach((l) => { const sp = document.createElement('span'); const i = document.createElement('i'); i.style.background = cor(l); sp.append(i, document.createTextNode(l)); leg.appendChild(sp); });
    const mn = rows.reduce((a, r) => (pv(r) < pv(a) ? r : a), rows[0]);
    const ult = rows[rows.length - 1];
    const res = mk('div', 'fz-sub', 'Menor preço: ' + brl(pv(mn)) + '/' + u + ' em ' + loja(mn) + ' (' + dtc(mn.Data) + '). Última compra: ' + brl(pv(ult)) + '/' + u + ' em ' + loja(ult) + ' (' + dtc(ult.Data) + ').');
    el.append(leg, res);
  });

  // ---------- Categorias: este mês x mês passado ----------
  dash.draw('g_catmes', (el) => {
    if (falhou(el, 'cat_mes')) return;
    const rows = dash.data('cat_mes').data || [];
    if (!rows.length) { vazio(el, 'Sem gastos nos dois meses.'); return; }
    const max = Math.max(...rows.map((r) => Math.max(r.Atual, r.Anterior)), 0.01);
    const lista = mk('div', 'fz-cm');
    rows.forEach((r) => {
      const lin = mk('div', 'fz-cm-r');
      const top = mk('div', 'fz-cm-top');
      const d = mk('span', 'fz-num ' + (r.Dif > 0.005 ? 'fz-neg-t' : r.Dif < -0.005 ? 'fz-pos-t' : 'fz-mut'), (r.Dif > 0.005 ? '▲ ' : r.Dif < -0.005 ? '▼ ' : '') + brl(Math.abs(r.Dif)));
      top.append(mk('span', null, r.Nome), d);
      const b = (v, cls, txt) => { const w = mk('div', 'fz-cm-b'); const tr = mk('div', 'fz-cm-t'); const f = mk('div', 'fz-cm-f ' + cls); f.style.width = (v / max * 100) + '%'; tr.appendChild(f); w.append(tr, mk('small', null, txt + ' ' + brl(v))); return w; };
      lin.append(top, b(r.Atual, 'fz-cm-a', r.RotA + ':'), b(r.Anterior, 'fz-cm-p', r.RotP + ':'));
      lista.appendChild(lin);
    });
    el.replaceChildren(lista);
  });

  // ---------- Reserva de emergência ----------
  dash.draw('ini_reserva', (el) => {
    const s = dash.data('metas');
    if (s.status === 'error') { vazio(el, 'Não carregou.'); return; }
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    const r = (s.data || []).find((x) => /reserva/i.test(String(x.Meta || '')));
    if (!r) { vazio(el, 'Cadastre uma meta com "Reserva" no nome, na aba METAS.'); return; }
    const alvo = typeof r['Valor alvo'] === 'number' ? r['Valor alvo'] : 0; const acc = typeof r['Valor acumulado'] === 'number' ? r['Valor acumulado'] : 0;
    const v = mk('div', 'fz-k-v', brl(acc));
    const tr = mk('div', 'fz-uso'); const f = mk('div', 'fz-uso-f'); f.style.background = '#2DD4BF'; f.style.width = (alvo > 0 ? Math.min(100, acc / alvo * 100) : 0) + '%'; tr.appendChild(f);
    const sub = mk('div', 'fz-sub', 'de ' + brl(alvo) + (r['Prazo desejado'] ? ' · meta até ' + mes(r['Prazo desejado']) : '') + ' · falta ' + brl(Math.max(0, alvo - acc)));
    const onde = r['Onde está guardado'];
    if (onde) { const o = mk('div', 'fz-sub', onde); o.style.color = '#2DD4BF'; el.replaceChildren(v, o, tr, sub); return; }
    el.replaceChildren(v, tr, sub);
  });

  // ---------- Saldos e cartões ----------
  dash.draw('l_saldos', (el) => {
    const s = dash.data('saldos');
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    el.replaceChildren(...(s.data || []).filter((r) => r.Conta).map((r) => {
      const c = mk('div', 'fz-acc');
      const v = mk('div', 'fz-acc-v' + (typeof r.Saldo === 'number' ? '' : ' fz-mut'), typeof r.Saldo === 'number' ? brl(r.Saldo) : 'sem saldo informado');
      c.append(mk('div', 'fz-acc-n', r.Conta), mk('div', 'fz-acc-t', (r.Titular || '') + (r['Data do saldo'] ? ' · ' + dtc(r['Data do saldo']) : '')), v);
      editavel(c, 'saldos', r); return c;
    }));
  });
  const editavel = (el, id, r) => { el.classList.add('fz-toque'); el.tabIndex = 0; el.setAttribute('role', 'button'); el.addEventListener('click', () => window.FZ && window.FZ.editar(id, r)); };
  const kv = (k, v) => { const d = mk('div', 'fz-kv'); d.append(mk('span', null, k), mk('b', null, v)); return d; };
  const barraUso = (lim, uso) => {
    const tr = mk('div', 'fz-uso'); const f = mk('div', 'fz-uso-f');
    const p = typeof lim === 'number' && lim > 0 && typeof uso === 'number' ? Math.min(1, uso / lim) : 0;
    f.style.width = (p * 100) + '%'; f.style.background = p > 0.8 ? '#F43F5E' : p > 0.5 ? '#F59E0B' : '#A78BFA';
    tr.appendChild(f); return tr;
  };
  const cartoesTodos = (el, data) => {
    const rows = data.filter((r) => r['Cartão']);
    const out = rows.map((r) => {
      const box = mk('div', 'fz-cc'); box.style.marginBottom = '14px';
      const lim = r['Limite total']; const disp = r['Limite disponível'];
      const uso = typeof r['Limite usado'] === 'number' ? r['Limite usado'] : (typeof lim === 'number' && typeof disp === 'number' ? lim - disp : null);
      const t = mk('div', 'fz-acc-n', String(r['Cartão'])); t.style.marginBottom = '6px';
      const fat = r['Fatura atual (próximo vencimento)'];
      box.append(t, kv('Limite total', typeof lim === 'number' ? brl(lim) : 'a confirmar'), kv('Usado', typeof uso === 'number' ? brl(uso) : '—'),
        kv('Disponível', typeof disp === 'number' ? brl(disp) : '—'), kv('Fatura atual', typeof fat === 'number' ? brl(fat) : 'a informar'), barraUso(lim, uso));
      if (r.Data) box.appendChild(mk('div', 'fz-sub', 'Atualizado em ' + dt(r.Data)));
      editavel(box, 'cartoes', r); return box;
    });
    const soma = rows.reduce((a, r) => a + (typeof r['Limite disponível'] === 'number' ? r['Limite disponível'] : 0), 0);
    el.replaceChildren(...out, mk('div', 'fz-sub', 'Disponível somando os cartões: ' + brl(soma)));
  };
  dash.draw('l_cartao', (el) => {
    const sc = dash.data('cartoes');
    if (sc.status === 'ok' && Array.isArray(sc.data) && sc.data.some((r) => r && r['Cartão'])) { cartoesTodos(el, sc.data); return; }
    const s = dash.data('cartao_info');
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    const by = {}; (s.data || []).forEach((r) => { by[r.Campo] = r.Valor; });
    const lim = by['Limite total']; const uso = by['Limite utilizado (conforme o app)'];
    const box = mk('div', 'fz-cc');
    box.append(kv('Limite total', typeof lim === 'number' ? brl(lim) : 'não informado'), kv('Limite usado', typeof uso === 'number' ? brl(uso) : 'não informado'),
      kv('Disponível', typeof by['Limite disponível'] === 'number' ? brl(by['Limite disponível']) : 'não informado'),
      kv('Fechamento / vencimento', by['Dia de fechamento'] ? 'dia ' + by['Dia de fechamento'] + ' / dia ' + (by['Dia de vencimento'] || '?') : 'não informado'), barraUso(lim, uso));
    el.replaceChildren(box);
  });

  // ---------- Metas ----------
  dash.draw('l_metas', (el) => {
    const s = dash.data('metas');
    if (s.status !== 'ok') { el.replaceChildren(); return; }
    el.replaceChildren(...(s.data || []).filter((r) => r.Meta).map((r, i) => {
      const c = mk('div', 'fz-meta');
      const top = mk('div', 'fz-meta-top');
      top.append(mk('span', null, r.Meta), mk('span', 'fz-mut', typeof r['Valor alvo'] === 'number' ? brl(r['Valor acumulado'] || 0) + ' de ' + brl(r['Valor alvo']) : 'defina o valor alvo'));
      const tr = mk('div', 'fz-uso'); const f = mk('div', 'fz-uso-f'); f.style.background = COR[(i + 1) % COR.length];
      f.style.width = (typeof r['% concluído'] === 'number' ? Math.min(100, r['% concluído'] * 100) : 0) + '%';
      tr.appendChild(f);
      c.append(top, tr); editavel(c, 'metas', r); return c;
    }));
  });

  // ---------- Meditação do dia ----------
  dash.draw('medit', (el) => {
    const s = dash.data('meditacoes');
    if (s.status !== 'ok') { el.hidden = true; return; }
    const hoje = iso(new Date());
    const rows = (s.data || []).filter((r) => typeof r.Data === 'string' && r['Título']).sort((a, b) => a.Data.localeCompare(b.Data));
    const passadas = rows.filter((r) => r.Data <= hoje);
    const m = passadas.length ? passadas[passadas.length - 1] : rows[0];
    if (!m) { el.hidden = true; return; }
    el.hidden = false;
    const top = mk('div', 'fz-md-top');
    top.append(mk('span', 'fz-md-k', m.Data === hoje ? 'Meditação de hoje' : 'Meditação de ' + dt(m.Data)), mk('span', 'fz-md-ref', m['Texto bíblico'] || ''));
    const vs = mk('blockquote', 'fz-md-v', '“' + String(m['Versículo-chave'] || '').replace(/^["“]|["”]$/g, '') + '”');
    const det = mk('details', 'fz-md-d');
    det.appendChild(mk('summary', null, 'Ler a meditação'));
    String(m['Meditação'] || '').split(/\n\s*\n/).forEach((p) => det.appendChild(mk('p', null, p.trim())));
    const bloco = (rot, txt, cls) => { if (!txt) return; const b = mk('div', 'fz-md-b ' + (cls || '')); b.append(mk('div', 'fz-md-bl', rot), mk('div', null, txt)); det.appendChild(b); };
    bloco('Para aplicar hoje', m['Para aplicar hoje'], 'fz-md-ap');
    bloco('Com Ellen White', m['Com Ellen White']);
    bloco('Oração', m['Oração'], 'fz-md-or');
    el.replaceChildren(top, mk('div', 'fz-md-t', m['Título']), vs, det);
  });

  // ---------- Reunião de domingo ----------
  dash.draw('reu_head', (el) => {
    const r = linha('reu_num');
    if (!r) { el.textContent = '—'; return; }
    el.textContent = r.prox === r.hoje ? 'Hoje é dia de reunião (domingo).' : 'Próxima reunião: domingo, ' + dt(r.prox) + '.';
  });
  const cmp = (el, atual, ant, rotAnt) => {
    const box = mk('div', 'fz-cmp');
    const d = mk('div', 'fz-cmp-d');
    const dif = atual - ant;
    if (ant > 0 || atual > 0) {
      const p = ant > 0 ? dif / ant : null;
      d.textContent = (dif <= 0 ? '▼ ' : '▲ ') + brl(Math.abs(dif)) + (p != null ? ' (' + pct(Math.abs(p)) + ')' : '') + (dif <= 0 ? ' a menos que ' : ' a mais que ') + rotAnt + ' (' + brl(ant) + ')';
      d.classList.add(dif <= 0 ? 'fz-pos-t' : 'fz-neg-t');
    } else d.textContent = 'Sem gastos nos dois períodos.';
    box.append(mk('div', 'fz-cmp-v', brl(atual)), d); el.replaceChildren(box);
  };
  dash.draw('reu_sem', (el) => { const r = linha('reu_num'); if (!r) { el.textContent = '—'; return; } cmp(el, r.semana, r.semana_ant_mesmos, 'a semana passada nos mesmos dias'); });
  dash.draw('reu_mes', (el) => { const r = linha('reu_num'); if (!r) { el.textContent = '—'; return; } cmp(el, r.mes, r.mes_ant, 'o mês passado nos mesmos dias'); });
  dash.draw('reu_semtxt', (el) => { const r = linha('reu_num'); el.textContent = r ? dtc(r.seg) + ' a ' + dtc(r.hoje) + ' (semana passada inteira: ' + brl(r.semana_ant) + ')' : ''; });
  dash.draw('reu_mestxt', (el) => { const r = linha('reu_num'); el.textContent = r ? dtc(r.ini) + ' a ' + dtc(r.hoje) + ' contra ' + dtc(r.iniAnt) + ' a ' + dtc(r.fimAnt) : ''; });
  dash.draw('reu_cat', (el) => tabela(el, 'reu_cat', () => true, [
    {k: 'Nome'}, {k: 'Semana', f: brl, cls: num}, {k: 'Anterior', f: brl, cls: 'fz-num fz-mut'},
    {k: 'Dif', f: (v) => (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + brl(Math.abs(v)), cls: (v) => 'fz-num ' + (v > 0 ? 'fz-neg-t' : v < 0 ? 'fz-pos-t' : 'fz-mut')},
  ], {vazio: 'Nenhum gasto do dia a dia nesta semana nem na passada.'}));
  const contasProx = (el) => {
    const lim = new Date(); lim.setHours(12, 0, 0, 0); lim.setDate(lim.getDate() + 10); const limIso = iso(lim);
    tabela(el, 'pagar', (x) => x.Credor && x['Status do pagamento'] !== 'Pago' && (!x.Vencimento || x.Vencimento <= limIso), [
      {k: 'Credor'}, {k: 'Vencimento', f: (v) => dt(v) || 'sem data'}, {k: 'Valor', f: brl, cls: num}, {k: 'Situação', cls: sit},
    ], {ordem: porVenc, vazio: 'Nenhuma conta para os próximos dias.'});
  };
  dash.draw('reu_contas', contasProx);
  dash.draw('ini_contas', contasProx);
  dash.draw('t_pauta', (el) => tabela(el, 'reuniao', (x) => x.Assunto && x['Situação'] !== 'Conversado', [
    {k: 'Assunto', cls: 'fz-desc'}, {k: 'Detalhe', cls: 'fz-mut'}, {k: 'Situação', cls: (v) => 'fz-pill ' + (v === 'Adiado' ? 'fz-p-warn' : 'fz-p-mut')},
  ], {vazio: 'Pauta vazia. Tudo conversado!'}));

  // ---------- Previsão de caixa ----------
  const prevRows = () => { const s = dash.data('previsao'); return s.status === 'ok' ? (s.data || []).filter((r) => r.Item && r.Tipo !== 'Pago' && r.Tipo !== 'Pausado' && typeof r['Saldo depois'] === 'number') : null; };
  dash.draw('pv_fim', (el) => {
    const rows = prevRows(); if (!rows) { el.textContent = '—'; return; }
    const u = rows[rows.length - 1];
    el.textContent = u ? brl(u['Saldo depois']) : '—';
    el.classList.toggle('fz-neg', !!(u && u['Saldo depois'] < 0));
  });
  dash.draw('pv_fimtxt', (el) => { const rows = prevRows(); const u = rows && rows[rows.length - 1]; el.textContent = u ? 'em ' + dt(u.Data) + ' (fim da previsão), depois de todas as contas' : ''; });
  const semSaldo = (rows) => (rows ? (rows.some((r) => r.Tipo !== 'Saldo') ? rows.filter((r) => r.Tipo !== 'Saldo') : rows) : rows);
  const minimo = (rows) => rows.reduce((a, r) => (r['Saldo depois'] < a['Saldo depois'] ? r : a), rows[0]);
  dash.draw('pv_min', (el) => {
    const rows = semSaldo(prevRows()); if (!rows || !rows.length) { el.textContent = '—'; return; }
    const m = minimo(rows);
    el.textContent = brl(m['Saldo depois']);
    el.classList.toggle('fz-neg', m['Saldo depois'] < 100);
  });
  dash.draw('pv_mintxt', (el) => {
    const rows = semSaldo(prevRows()); if (!rows || !rows.length) { el.textContent = ''; return; }
    const m = minimo(rows);
    el.textContent = 'em ' + dt(m.Data) + ', depois de: ' + m.Item;
  });
  dash.draw('g_prev', (el) => {
    const rows = prevRows();
    if (!rows) { if (dash.data('previsao').status === 'error') vazio(el, 'Não carregou.'); else el.replaceChildren(); return; }
    if (rows.length < 2) { vazio(el, 'Previsão sem dados.'); return; }
    el.replaceChildren();
    const W = Math.max(300, el.clientWidth); const H = 220; const m = {t: 12, r: 12, b: 28, l: 70};
    const x = d3.scaleLinear().domain([0, rows.length - 1]).range([m.l, W - m.r]);
    const ext = d3.extent(rows, (r) => r['Saldo depois']);
    const y = d3.scaleLinear().domain([Math.min(0, ext[0]), ext[1]]).nice().range([H - m.b, m.t]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', 'Linha com o saldo previsto depois de cada entrada e saída');
    svg.append('g').attr('class', 'fz-grid').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(4).tickSize(-(W - m.l - m.r)).tickFormat((v) => 'R$ ' + d3.format(',.0f')(v).replace(/,/g, '.')))
      .call((g) => g.select('.domain').remove());
    const idx = rows.map((r, i) => i).filter((i, k, a) => k === 0 || k === a.length - 1 || String(rows[i].Data).slice(5, 7) !== String(rows[i - 1].Data).slice(5, 7) || k % 6 === 0);
    svg.append('g').attr('class', 'fz-ax').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).tickValues(idx).tickFormat((i) => dtc(rows[i].Data)).tickSize(0)).call((g) => g.select('.domain').remove());
    svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(100)).attr('y2', y(100)).attr('stroke', '#F43F5E').attr('stroke-dasharray', '4 4').attr('opacity', 0.6);
    svg.append('path').datum(rows).attr('fill', 'none').attr('stroke', '#2DD4BF').attr('stroke-width', 2.2).attr('d', d3.line().x((r, i) => x(i)).y((r) => y(r['Saldo depois'])).curve(d3.curveStepAfter));
    const t = dica(el);
    svg.append('g').selectAll('circle').data(rows).join('circle').attr('cx', (r, i) => x(i)).attr('cy', (r) => y(r['Saldo depois'])).attr('r', 3.5)
      .attr('fill', (r) => (r.Tipo === 'Entra' ? '#22C55E' : r['Saldo depois'] < 100 ? '#F43F5E' : '#2DD4BF'))
      .on('mousemove', (ev, r) => mostra(t, el, ev, [dt(r.Data), r.Item, (r.Tipo === 'Entra' ? '+ ' : r.Tipo === 'Sai' ? '− ' : '') + brl(r.Valor), 'Saldo depois: ' + brl(r['Saldo depois'])]))
      .on('mouseleave', () => { t.hidden = true; });
    el.insertBefore(svg.node(), t);
  });
  dash.draw('t_prev', (el) => tabela(el, 'previsao', (r) => r.Item && r.Tipo !== 'Pago' && r.Tipo !== 'Pausado', [
    {k: 'Item', cls: 'fz-desc'}, {k: 'Data', f: dtc},
    {k: 'Valor', f: (v, r) => (r.Tipo === 'Entra' ? '+ ' : r.Tipo === 'Sai' ? '− ' : '') + brl(v), cls: (v, r) => 'fz-num ' + (r.Tipo === 'Entra' ? 'fz-pos-t' : r.Tipo === 'Sai' ? '' : 'fz-mut')},
    {k: 'Saldo depois', f: brl, cls: (v) => 'fz-num ' + (typeof v === 'number' && v < 100 ? 'fz-neg-t' : '')},
    {k: 'Situação', cls: 'fz-mut'},
  ], {vazio: 'Nenhuma previsão cadastrada.'}));

  // ---------- Abas ----------
  const abrir = (alvo) => {
    const pags = [...document.querySelectorAll('.fz-page')];
    if (!pags.some((p) => p.id === alvo)) return;
    pags.forEach((p) => { p.hidden = p.id !== alvo; });
    document.querySelectorAll('.fz-tab').forEach((t) => {
      const pgT = t.getAttribute('data-page');
      const on = pgT === alvo || (['pg-compras', 'pg-reuniao', 'pg-familia'].includes(alvo) && pgT === 'pg-mais');
      t.classList.toggle('fz-on', on); t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('.fz-bar-per').forEach((b) => { b.hidden = !(alvo === 'pg-gastos' || alvo === 'pg-compras'); });
    window.scrollTo(0, 0);
    dash.setParams({aba: alvo});
    document.dispatchEvent(new CustomEvent('fz-pagina', {detail: alvo}));
  };
  document.addEventListener('click', (e) => { const b = e.target.closest('.fz-tab, [data-goto]'); if (!b) return; const sub = b.getAttribute('data-sub-ir'); const alvo = b.getAttribute('data-page') || b.getAttribute('data-goto'); if (sub) { const q = {}; q['sub_' + alvo] = sub; dash.setParams(q); } abrir(alvo); });
  if (params().aba && params().aba !== 'pg-familia') abrir(params().aba);
  window.UIH = {tabela, brl, dt, dtc, sit, porVenc, porPrev, linha, vazio, mk, num, abrir};
})();
