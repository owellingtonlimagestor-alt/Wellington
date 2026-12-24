// Orçamento por categoria, contas fixas que se lançam sozinhas, família, lembretes e tour de boas-vindas.
(function () {
  const H = window.UIH; const {brl, dtc, mk} = H;
  const F = () => window.FZ || {};
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const rows = (id) => { const s = dash.data(id); return s.status === 'ok' ? s.data || [] : []; };
  const n = (v) => (typeof v === 'number' ? v : 0);
  const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const ls = {get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};

  // ---------- Orçamento do mês ----------
  // Mês do filtro quando o filtro é "Mês"; senão, o mês atual.
  const mesOrc = () => {
    const p = H.linha('periodo'); const hoje = new Date();
    const ref = p && p.tipo === 'mes' ? new Date(p.inicio + 'T12:00:00') : hoje;
    const ini = new Date(ref.getFullYear(), ref.getMonth(), 1); const fim = new Date(ref.getFullYear(), ref.getMonth() + 1, 0);
    const atual = ini.getMonth() === hoje.getMonth() && ini.getFullYear() === hoje.getFullYear();
    return {ini: iso(ini), fim: iso(fim), dias: fim.getDate(), dia: atual ? hoje.getDate() : fim.getDate(), atual, nome: MESES[ini.getMonth()]};
  };
  function orcamento() {
    const m = mesOrc();
    const gasto = {};
    rows('despesas').forEach((r) => { const d = r['Data para análise']; if (typeof d === 'string' && d >= m.ini && d <= m.fim) { const k = sem(r.Categoria || 'Outros'); gasto[k] = (gasto[k] || 0) + n(r.Valor); } });
    return {m, itens: rows('orcamento').filter((r) => r.Categoria && n(r['Limite mensal']) > 0).map((r) => {
      const lim = n(r['Limite mensal']); const g = gasto[sem(r.Categoria)] || 0; const p = g / lim;
      const proj = m.atual && m.dia >= 5 ? g / m.dia * m.dias : g;
      const sit = p > 1 ? 'passou' : p >= 0.8 ? 'quase' : proj > lim * 1.05 ? 'ritmo' : 'ok';
      return {r, cat: r.Categoria, lim, g, p, proj, sit};
    }).sort((a, b) => b.p - a.p)};
  }
  window.MF_ORC = orcamento;
  const COR_SIT = {passou: 'var(--bad)', quase: 'var(--warn)', ritmo: 'var(--warn)', ok: 'var(--ok)'};
  dash.draw('g_orc', (el) => {
    if (dash.data('orcamento').status !== 'ok') { el.textContent = '—'; return; }
    const {m, itens} = orcamento();
    if (!itens.length) {
      const p = mk('p', 'fz-vazio', 'Defina quanto pode ir para cada categoria no mês. O mordomo avisa quando estiver chegando perto.');
      el.replaceChildren(p); return;
    }
    const totL = itens.reduce((a, x) => a + x.lim, 0); const totG = itens.reduce((a, x) => a + x.g, 0);
    const topo = mk('div', 'fz-orc-tot'); topo.append(mk('span', null, 'Total de ' + m.nome), mk('b', null, brl(totG) + ' de ' + brl(totL)));
    const lista = mk('div', 'fz-orc');
    itens.forEach((x) => {
      const it = mk('button', 'fz-orc-i'); it.type = 'button';
      const l1 = mk('div', 'fz-orc-l1'); l1.append(mk('span', null, x.cat), mk('b', null, brl(x.g) + ' de ' + brl(x.lim)));
      const tr = mk('div', 'fz-orc-t'); const f = mk('div', 'fz-orc-f'); f.style.width = Math.min(100, x.p * 100) + '%'; f.style.background = COR_SIT[x.sit]; tr.appendChild(f);
      let txt;
      if (x.sit === 'passou') txt = 'Passou ' + brl(x.g - x.lim) + ' do limite';
      else if (x.sit === 'ritmo') txt = 'Restam ' + brl(x.lim - x.g) + ' · nesse ritmo fecha em ' + brl(x.proj);
      else txt = 'Restam ' + brl(x.lim - x.g) + (m.atual && m.dias > m.dia ? ' · ' + brl((x.lim - x.g) / (m.dias - m.dia + 1)) + ' por dia' : '');
      const l2 = mk('div', 'fz-orc-l2 fz-orc-' + x.sit, txt);
      it.append(l1, tr, l2);
      it.onclick = () => F().formulario('orcamento', {cat: x.cat, lim: x.lim.toFixed(2).replace('.', ',')});
      lista.appendChild(it);
    });
    el.replaceChildren(topo, lista);
  });

  // ---------- Como fica o mês (este e os próximos) ----------
  const FIXAS_CAT = ['Moradia', 'Contas da casa', 'Impostos e taxas', 'Dívidas e parcelas', 'Dízimo e ofertas', 'Assinaturas'];
  const ehVale = (r) => /vale|alimenta[cç][aã]o|refei[cç][aã]o/i.test(String(r.Conta || ''));
  function meses() {
    const h = new Date(); const hoje = iso(h);
    const saldo = rows('saldos').filter((r) => r.Conta && !ehVale(r)).reduce((a, r) => a + n(r.Saldo), 0);
    const rec = rows('receber').filter((r) => r['Situação'] !== 'Recebido' && typeof r['Valor previsto'] === 'number');
    const pag = rows('pagar').filter((r) => r['Status do pagamento'] !== 'Pago' && typeof r.Valor === 'number');
    // Gasto do dia a dia: média dos últimos 3 meses fechados (sem contas fixas e parcelas).
    const tot = [1, 2, 3].map((k) => { const a = iso(new Date(h.getFullYear(), h.getMonth() - k, 1)); const b = iso(new Date(h.getFullYear(), h.getMonth() - k + 1, 0)); return rows('despesas').filter((r) => typeof r['Data para análise'] === 'string' && r['Data para análise'] >= a && r['Data para análise'] <= b && !FIXAS_CAT.includes(r.Categoria) && !/conta a pagar|paguei/i.test(String(r['Observação'] || ''))).reduce((x, r) => x + n(r.Valor), 0); }).filter((v) => v > 0);
    const dia = tot.length ? tot.reduce((a, b) => a + b, 0) / tot.length : 0;
    const out = []; let comeca = saldo;
    for (let k = 0; k < 3; k++) {
      const ini = k === 0 ? '' : iso(new Date(h.getFullYear(), h.getMonth() + k, 1));
      const fimD = new Date(h.getFullYear(), h.getMonth() + k + 1, 0); const fim = iso(fimD);
      const dentro = (d) => (k === 0 ? !d || d <= fim : typeof d === 'string' && d >= ini && d <= fim);
      const ent = rec.filter((r) => dentro(r['Data prevista'])); const sai = pag.filter((r) => dentro(r.Vencimento));
      const entra = ent.reduce((a, r) => a + r['Valor previsto'], 0); const paga = sai.reduce((a, r) => a + r.Valor, 0);
      const dd = k === 0 ? dia * (fimD.getDate() - h.getDate() + 1) / fimD.getDate() : dia;
      const sobra = comeca + entra - paga - dd;
      out.push({k, nome: MESES[fimD.getMonth()], ano: fimD.getFullYear(), comeca, entra, paga, dd, sobra, contas: sai.slice().sort((a, b) => b.Valor - a.Valor), hoje});
      comeca = sobra;
    }
    return {out, temHist: tot.length > 0};
  }
  window.MF_MESES = meses;
  const desenharMes = (el) => {
    if (['saldos', 'pagar', 'receber', 'despesas'].some((id) => dash.data(id).status !== 'ok')) return;
    const {out, temHist} = meses();
    if (!out.some((m) => m.entra || m.paga) && !out[0].comeca) { el.hidden = true; return; }
    el.hidden = false;
    const gs = ls.get('mf-mes-sel'); let sel = gs === null ? NaN : Number(gs); if (!(sel >= 0 && sel <= 2)) sel = new Date().getDate() >= 20 ? 1 : 0;
    const top = mk('div', 'fz-sec-top'); top.appendChild(mk('h2', null, 'Como fica o mês'));
    const chips = mk('div', 'fz-mes-chips');
    out.forEach((m) => { const b = mk('button', 'fz-chip' + (m.k === sel ? ' fz-on' : ''), m.nome.charAt(0).toUpperCase() + m.nome.slice(1, 3)); b.type = 'button'; b.onclick = () => { ls.set('mf-mes-sel', String(m.k)); desenharMes(el); }; chips.appendChild(b); });
    top.appendChild(chips);
    const m = out[sel];
    const big = mk('div', 'fz-mes-big');
    big.append(mk('span', null, m.sobra >= 0 ? 'Deve sobrar no fim de ' + m.nome : 'Vai faltar no fim de ' + m.nome), mk('b', m.sobra >= 0 ? 'fz-pos-t' : 'fz-neg-t', brl(Math.abs(m.sobra))));
    const linha = (rot, v, cls) => { const d = mk('div', 'fz-mes-l'); d.append(mk('span', null, rot), mk('b', cls, v)); return d; };
    const ls2 = [linha(sel === 0 ? 'Saldo nas contas hoje' : 'Começa com (sobra de ' + out[sel - 1].nome + ')', brl(m.comeca), m.comeca < 0 ? 'fz-neg-t' : null),
      linha('Vai entrar', '+ ' + brl(m.entra), 'fz-pos-t'), linha('Contas a pagar', '− ' + brl(m.paga), 'fz-neg-t')];
    if (temHist) ls2.push(linha('Dia a dia (média de mercado, lanche, transporte…)', '− ' + brl(m.dd), 'fz-mut'));
    const box = mk('div', 'fz-mes-ls'); box.append(...ls2);
    const extra = [];
    if (m.contas.length) {
      const c = mk('div', 'fz-mes-contas'); c.appendChild(mk('div', 'fz-mes-t', 'Maiores contas de ' + m.nome));
      m.contas.slice(0, 3).forEach((r) => { const d = mk('div', 'fz-mes-l'); d.append(mk('span', null, r.Credor + (r.Vencimento ? ' · dia ' + Number(r.Vencimento.slice(8, 10)) : '')), mk('b', null, brl(r.Valor))); c.appendChild(d); });
      if (m.contas.length > 3) c.appendChild(mk('div', 'fz-mes-mais', '+ ' + (m.contas.length - 3) + ' conta(s)'));
      extra.push(c);
    }
    if (!m.entra) extra.push(mk('p', 'fz-hint', 'Nada lançado para entrar em ' + m.nome + '. Lance o salário em "Dinheiro a receber" (dá para repetir todo mês).'));
    if (!temHist) extra.push(mk('p', 'fz-hint', 'Ainda não conta os gastos do dia a dia. Quando houver um mês de gastos lançados, o app estima sozinho.'));
    el.replaceChildren(top, big, box, ...extra);
  };
  dash.draw('ini_mes', desenharMes);

  // ---------- Contas fixas: viram "contas a pagar" sozinhas no começo de cada mês ----------
  let lancando = false;
  async function lancarFixas() {
    if (lancando) return 0;
    const fixas = rows('fixas').filter((r) => r.Conta && !/inativ|paus|cancel/i.test(String(r['Situação'] || '')) && Number(r['Dia de vencimento']) >= 1);
    if (!fixas.length) return 0;
    const h = new Date(); const ym = iso(h).slice(0, 7); const ultimo = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
    const pagar = rows('pagar'); const desp = rows('despesas');
    const falta = fixas.filter((r) => {
      const k = sem(r.Conta);
      const temConta = pagar.some((p) => sem(p.Credor) === k && String(p.Vencimento || '').slice(0, 7) === ym);
      const jaPagou = desp.some((d) => String(d['Data para análise'] || '').slice(0, 7) === ym && sem(d['Descrição']).includes(k));
      return !temConta && !jaPagou;
    });
    if (!falta.length) return 0;
    lancando = true;
    try {
      let base = Number(F().proxId('pagar', 'P').slice(1));
      const objs = falta.map((r, i) => ({ID: 'P' + String(base + i).padStart(3, '0'), Vencimento: pad(Math.min(Number(r['Dia de vencimento']), ultimo)) + '/' + ym.slice(5, 7) + '/' + ym.slice(0, 4), Credor: F().texto(r.Conta), 'Descrição': 'Conta fixa', Categoria: r.Categoria || 'Contas da casa', Valor: typeof r.Valor === 'number' ? r.Valor : '', 'Status do pagamento': 'Em aberto', 'Observação': 'Lançada sozinha pelo app'}));
      await G.acrescentarVarios('pagar', objs);
      await F().recarregar();
      F().aviso(objs.length + (objs.length === 1 ? ' conta fixa de ' : ' contas fixas de ') + MESES[h.getMonth()] + ' em A pagar');
      return objs.length;
    } catch (e) { return 0; } finally { lancando = false; }
  }
  window.MF_FIXAS = lancarFixas;

  // ---------- Lembretes de contas (notificação no celular) ----------
  const btLem = document.getElementById('fz-lembretes'); const txLem = document.getElementById('fz-lembretes-s');
  const ligado = () => ls.get('mf-lembretes') === '1' && 'Notification' in window && Notification.permission === 'granted';
  async function guardarContas() {
    if (!ligado() || !('caches' in window)) return;
    const lim = new Date(); lim.setDate(lim.getDate() + 10); const limIso = iso(lim);
    const contas = rows('pagar').filter((r) => r.Credor && r['Status do pagamento'] !== 'Pago' && typeof r.Vencimento === 'string' && r.Vencimento <= limIso).map((r) => ({credor: String(r.Credor), valor: n(r.Valor), venc: r.Vencimento}));
    try { const c = await caches.open('mf-lembretes'); await c.put('./lembretes.json', new Response(JSON.stringify({contas, salvo: Date.now()}), {headers: {'Content-Type': 'application/json'}})); } catch (e) {}
  }
  async function periodico() {
    try {
      if (!('serviceWorker' in navigator)) return false;
      const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((ok) => setTimeout(() => ok(null), 3000))]);
      if (!reg || !reg.periodicSync) return false;
      const st = await navigator.permissions.query({name: 'periodic-background-sync'}).catch(() => ({state: 'prompt'}));
      if (st.state === 'denied') return false;
      await reg.periodicSync.register('mf-contas', {minInterval: 12 * 3600 * 1000});
      return true;
    } catch (e) { return false; }
  }
  async function mostrarLem() {
    if (!btLem) return;
    const on = ligado(); btLem.classList.toggle('fz-on', on); btLem.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!('Notification' in window)) { txLem.textContent = 'Este navegador não mostra avisos'; return; }
    if (Notification.permission === 'denied') { txLem.textContent = 'Avisos bloqueados nas configurações do celular'; return; }
    txLem.textContent = on ? ((await periodico()) ? 'Ligado · avisa um dia antes do vencimento' : 'Ligado · instale o app para receber com ele fechado') : 'Aviso no celular um dia antes';
  }
  if (btLem) btLem.addEventListener('click', async () => {
    if (ligado()) { ls.set('mf-lembretes', '0'); try { const reg = await navigator.serviceWorker.ready; if (reg.periodicSync) await reg.periodicSync.unregister('mf-contas'); } catch (e) {} mostrarLem(); F().aviso('Lembretes desligados'); return; }
    if (!('Notification' in window)) { F().aviso('Este navegador não mostra avisos.', true); return; }
    const p = await Notification.requestPermission();
    if (p !== 'granted') { mostrarLem(); F().aviso('Para ligar, permita as notificações do app.', true); return; }
    ls.set('mf-lembretes', '1'); await guardarContas(); await mostrarLem();
    try { const reg = await navigator.serviceWorker.ready; reg.showNotification('Lembretes ligados', {body: 'O Mordomo Fiel vai avisar um dia antes de cada conta vencer.', icon: 'img/icon-192.png', badge: 'img/icon-192.png', tag: 'mf-teste'}); } catch (e) {}
  });

  // ---------- Família ----------
  const lista = document.getElementById('fam-lista');
  async function desenharFamilia() {
    if (!lista) return;
    lista.replaceChildren(mk('p', 'fz-vazio', 'Carregando…'));
    try {
      const ps = await G.pessoas(); const eu = (G.email() || '').toLowerCase();
      lista.replaceChildren(...ps.map((p) => {
        const li = mk('div', 'fz-pessoa');
        const av = mk('span', 'fz-av', String(p.displayName || p.emailAddress || '?').trim().charAt(0).toUpperCase());
        const t = mk('div', 'fz-pessoa-t'); t.append(mk('b', null, (p.displayName || p.emailAddress || 'Alguém') + ((p.emailAddress || '').toLowerCase() === eu ? ' (você)' : '')), mk('small', null, (p.role === 'owner' ? 'Dono da planilha' : 'Pode lançar e editar') + (p.emailAddress && p.displayName ? ' · ' + p.emailAddress : '')));
        li.append(av, t);
        if (p.role !== 'owner' && (p.emailAddress || '').toLowerCase() !== eu) {
          const x = mk('button', 'fz-acao fz-acao-del'); x.type = 'button'; x.textContent = 'Remover';
          x.onclick = async () => { x.disabled = true; try { await G.remover(p.id); F().aviso('Acesso removido'); desenharFamilia(); } catch (e) { x.disabled = false; F().aviso('Não deu: ' + e.message, true); } };
          li.appendChild(x);
        }
        return li;
      }));
      if (ps.length < 2) lista.appendChild(mk('p', 'fz-hint', 'Por enquanto só você. Convide alguém abaixo.'));
    } catch (e) { lista.replaceChildren(mk('p', 'fz-vazio', e.sessao ? 'Sessão expirou. Toque em atualizar.' : 'Não foi possível ver quem tem acesso agora.')); }
  }
  document.addEventListener('fz-pagina', (e) => { if (e.detail === 'pg-familia') desenharFamilia(); });
  const formFam = document.getElementById('fam-form');
  if (formFam) formFam.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inp = formFam.querySelector('input'); const err = formFam.querySelector('.fz-f-err'); const bt = formFam.querySelector('button');
    const mail = inp.value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { err.textContent = 'Confira o e-mail.'; err.hidden = false; return; }
    err.hidden = true; bt.disabled = true; bt.textContent = 'Convidando…';
    try { await G.convidar(mail); inp.value = ''; F().aviso('Convite enviado para ' + mail); desenharFamilia(); }
    catch (ex) { err.textContent = 'Não foi possível convidar: ' + ex.message; err.hidden = false; }
    bt.disabled = false; bt.textContent = 'Convidar';
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[data-entrar-familia]')) return;
    const p = mk('p', 'fz-hint', 'Vai abrir o seu Google Drive. Escolha a planilha "Mordomo Fiel" que a pessoa da sua casa compartilhou com você. Daí em diante, o que você lançar vai para a planilha dela.');
    const b = mk('button', 'fz-btn', 'Escolher a planilha'); b.type = 'button';
    b.onclick = async () => {
      b.disabled = true; b.textContent = 'Abrindo o Drive…';
      try {
        F().fechar();
        const pl = await G.escolherPlanilha();
        if (!pl) return;
        document.querySelectorAll('.fz-planilha').forEach((a) => { a.textContent = pl.nome; }); document.querySelectorAll('.fz-planilha-link').forEach((a) => { a.href = pl.url; });
        await F().recarregar(); H.abrir('pg-inicio'); F().aviso('Pronto! Agora você usa a planilha da família');
      } catch (ex) { F().aviso(ex.message, true); }
    };
    F().abrirModal('Planilha da família', [p, b], 'familia');
  });
  dash.draw('conta_email', (el) => { const m = G.email && G.email(); el.textContent = m ? 'Conectado como ' + m : 'Desconectar a conta Google'; });

  // ---------- Tour: o que o app faz ----------
  const PASSOS = [
    ['broto', 'Bem-vindo ao Mordomo Fiel', 'Um jeito simples de cuidar do dinheiro da casa, com fidelidade. Veja em 30 segundos o que ele faz.'],
    ['camera', 'Lança quase sozinho', 'Tire foto do comprovante, mande o extrato do banco ou a conversa do grupo do WhatsApp. O app lê, separa e você só confere.'],
    ['pizza', 'Mostra para onde vai cada real', 'Gastos por categoria, um limite para cada uma e a comparação com o mês passado.'],
    ['calendario', 'Contas em dia', 'Contas a pagar e a receber, contas fixas lançadas todo mês, previsão do saldo e lembrete antes de vencer.'],
    ['lampada', 'Um mordomo do seu lado', 'Dicas quando algo sai do normal, a pergunta "Posso comprar?" analisada com seus números e uma meditação por dia.'],
    ['escudo', 'Seus dados são seus', 'Tudo fica numa planilha no seu Google Drive. A família pode usar a mesma planilha, cada um no seu celular.'],
  ];
  const tour = document.getElementById('fz-tour');
  function abrirTour() {
    if (!tour) return;
    let i = 0;
    const desenhar = () => {
      const [ic, t, d] = PASSOS[i];
      const c = mk('div', 'fz-tour-c');
      const pular = mk('button', 'fz-tour-pular', i < PASSOS.length - 1 ? 'Pular' : ''); pular.type = 'button'; pular.onclick = fechar;
      const ico = mk('div', 'fz-tour-ic'); ico.appendChild(window.IC(ic));
      const pts = mk('div', 'fz-tour-pts'); PASSOS.forEach((x, j) => pts.appendChild(mk('i', j === i ? 'fz-on' : null)));
      const nav = mk('div', 'fz-tour-nav');
      const volta = mk('button', 'fz-btn fz-btn-sec', 'Voltar'); volta.type = 'button'; volta.hidden = i === 0; volta.onclick = () => { i--; desenhar(); };
      const vai = mk('button', 'fz-btn', i < PASSOS.length - 1 ? 'Próximo' : 'Começar'); vai.type = 'button'; vai.onclick = () => { if (i < PASSOS.length - 1) { i++; desenhar(); } else fechar(); };
      nav.append(volta, vai);
      c.append(pular, ico, mk('h2', null, t), mk('p', null, d), pts, nav);
      tour.replaceChildren(c); vai.focus({preventScroll: true});
    };
    const fechar = () => { tour.hidden = true; tour.replaceChildren(); document.body.classList.remove('fz-trava'); ls.set('mf-tour', '1'); };
    tour.hidden = false; document.body.classList.add('fz-trava'); desenhar();
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-tour]')) abrirTour(); });
  window.MF_TOUR = abrirTour;

  // Depois que a planilha carrega: contas fixas do mês, lembretes e tour na primeira vez.
  F().posCarga = async () => {
    mostrarLem();
    if (!ls.get('mf-tour')) abrirTour();
    await lancarFixas();
    guardarContas();
  };
  dash.onData(() => { guardarContas(); });
})();
