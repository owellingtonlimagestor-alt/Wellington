// Dados: transforma as abas da planilha em tabelas e calcula os totais do período.
(function () {
  const pad = (n) => String(n).padStart(2, '0');
  const isoD = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hojeIso = () => isoD(new Date());
  const conv = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'number') return v;
    if (typeof v === 'boolean') return v;
    const s = String(v).trim();
    if (s === '') return null;
    let m = s.match(/^(-?)R\$\s?(-?)([\d.]+,\d{2})$/);
    if (m) return (m[1] || m[2] ? -1 : 1) * Number(m[3].replace(/\./g, '').replace(',', '.'));
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m) return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = s.match(/^(\d{2})\/(\d{4})$/);
    if (m) return m[2] + '-' + m[1];
    if (/^-?\d{1,3}(\.\d{3})*,\d{1,2}$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    return s;
  };
  // Colunas de data: o Google às vezes devolve a data como número de série (ex.: 46395 = 08/01/2027).
  const DATAS = new Set([].concat(...((typeof G !== 'undefined' && G.ABAS) || []).map((x) => x.dat || [])));
  const data = (v) => {
    if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
    return conv(v);
  };
  const LOAD = ({answer}) => {
    const vals = (answer && answer.values) || [];
    if (!vals.length) return {columns: [], rows: []};
    const head = vals[0].map((h, i) => String(h == null ? '' : h).trim() || ('Coluna ' + (i + 1)));
    const rows = [];
    vals.slice(1).forEach((r, i) => {
      if (!r || !r.some((c) => String(c == null ? '' : c).trim() !== '')) return;
      const o = {_linha: i + 2};
      head.forEach((h, j) => { o[h] = DATAS.has(h) ? data(r[j]) : conv(r[j]); });
      rows.push(o);
    });
    return {columns: head, rows};
  };
  const com = (ajuste) => (x) => { const r = LOAD(x); r.rows.forEach(ajuste); return r; };

  dash.loader('despesas', {fn: com((r) => { r['Data para análise'] = r.Data; })});
  dash.loader('receitas', {fn: com((r) => { r['Data para análise'] = r['Data do recebimento']; if (!r['Situação']) r['Situação'] = 'Recebido'; })});
  dash.loader('pagar', {fn: com((r) => {
    const pago = /^pag/i.test(String(r['Status do pagamento'] || ''));
    r['Status do pagamento'] = pago ? 'Pago' : 'Em aberto';
    r['Situação'] = pago ? 'Paga' : (typeof r.Vencimento === 'string' && r.Vencimento < hojeIso() ? 'VENCIDA' : 'A vencer');
  })});
  dash.loader('receber', {fn: com((r) => { if (!r['Situação']) r['Situação'] = 'Previsto'; })});
  dash.loader('metas', {fn: com((r) => { r['% concluído'] = typeof r['Valor alvo'] === 'number' && r['Valor alvo'] > 0 ? (r['Valor acumulado'] || 0) / r['Valor alvo'] : null; })});
  dash.loader('alimentacao', {fn: com((r) => { if (!r.Item) r.Item = r['Produto padronizado']; })});
  dash.loader('reuniao', {fn: com((r) => { if (!r['Situação']) r['Situação'] = 'A conversar'; })});
  dash.loader('pendencias', {fn: com((r) => { if (!r['Situação']) r['Situação'] = 'Aberta'; })});
  ['saldos', 'cartoes', 'dividas', 'fixas', 'orcamento'].forEach((id) => dash.loader(id, {fn: LOAD}));

  dash.calc('periodo', {
    inputs: [],
    fn: () => {
      const p = dash.params();
      const ok = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
      const ref = ok(p.ref) ? new Date(p.ref + 'T12:00:00') : new Date();
      const tipo = ['dia', 'semana', 'mes', 'ano', 'perso'].includes(p.tipo) ? p.tipo : 'mes';
      let ini; let fim;
      if (tipo === 'dia') { ini = ref; fim = ref; }
      else if (tipo === 'semana') { const w = (ref.getDay() + 6) % 7; ini = new Date(ref); ini.setDate(ref.getDate() - w); fim = new Date(ini); fim.setDate(ini.getDate() + 6); }
      else if (tipo === 'ano') { ini = new Date(ref.getFullYear(), 0, 1); fim = new Date(ref.getFullYear(), 11, 31); }
      else if (tipo === 'perso') { ini = ok(p.de) ? new Date(p.de + 'T12:00:00') : ref; fim = ok(p.ate) ? new Date(p.ate + 'T12:00:00') : ref; if (fim < ini) { const t = ini; ini = fim; fim = t; } }
      else { ini = new Date(ref.getFullYear(), ref.getMonth(), 1); fim = new Date(ref.getFullYear(), ref.getMonth() + 1, 0); }
      return [{tipo, referencia: isoD(ref), inicio: isoD(ini), fim: isoD(fim)}];
    },
  });

  const n = (v) => (typeof v === 'number' ? v : 0);
  const ehVale = (r) => /vale|alimenta[cç][aã]o|refei[cç][aã]o/i.test(String(r.Conta || ''));
  const ehSalario = (r) => /sal[aá]rio|13|f[eé]rias/i.test(String(r.Tipo || '') + ' ' + String(r.Origem || ''));

  dash.calc('resumo', {
    inputs: ['periodo', 'receitas', 'despesas', 'pagar', 'receber', 'saldos'],
    fn: (periodo, receitas, despesas, pagar, receber, saldos) => {
      const P = periodo[0];
      if (!P) return [];
      const dentro = (d) => typeof d === 'string' && d >= P.inicio && d <= P.fim;
      const soma = (rows, f) => rows.reduce((s, r) => s + n(f(r)), 0);
      const rec = receitas.filter((r) => r['Situação'] === 'Recebido' && dentro(r['Data para análise']));
      const des = despesas.filter((r) => dentro(r['Data para análise']));
      const R = soma(rec, (r) => r['Valor líquido recebido']);
      const D = soma(des, (r) => r.Valor);
      const abertas = pagar.filter((r) => r.Credor && r['Status do pagamento'] !== 'Pago' && !(typeof r.Vencimento === 'string' && r.Vencimento > P.fim));
      const venc = abertas.filter((r) => r['Situação'] === 'VENCIDA');
      const ess = soma(des.filter((r) => r.Tipo === 'Essencial' || r.Tipo === 'Necessária'), (r) => r.Valor);
      const cart = des.filter((r) => /cr[eé]dito/i.test(String(r['Forma de pagamento'] || '')));
      const banco = saldos.filter((r) => r.Conta && !ehVale(r));
      const saldo = soma(banco, (r) => r.Saldo);
      const aPagar = soma(abertas, (r) => r.Valor);
      const sal = soma(rec.filter(ehSalario), (r) => r['Valor líquido recebido']);
      const diz = des.filter((r) => r.Categoria === 'Dízimo e ofertas');
      return [{
        receitas: R, despesas: D, resultado: R - D, pct_gasto: R ? D / R : null,
        saldo, vale: soma(saldos.filter(ehVale), (r) => r.Saldo), contas_com_saldo: banco.filter((r) => typeof r.Saldo === 'number').length, contas: banco.length,
        a_pagar: aPagar, n_pagar: abertas.length, vencidas: soma(venc, (r) => r.Valor), n_vencidas: venc.length,
        a_receber: soma(receber.filter((r) => r['Situação'] !== 'Recebido'), (r) => r['Valor previsto']),
        livre: saldo - aPagar,
        dizimo: soma(diz, (r) => r.Valor), dizimo_pago: soma(diz.filter((r) => !/oferta/i.test(String(r.Subcategoria || ''))), (r) => r.Valor),
        salario: sal, dizimo_devido: 0.1 * sal,
        pago_cartao: soma(cart, (r) => r.Valor), pct_cartao: R ? soma(cart, (r) => r.Valor) / R : null,
        essencial_pct: D ? ess / D : null, n_despesas: des.length, n_receitas: rec.length,
      }];
    },
  });

  const agrupar = (campo, filtro) => ({
    inputs: ['periodo', 'despesas'],
    fn: (periodo, despesas) => {
      const P = periodo[0];
      if (!P) return [];
      const m = new Map(); let total = 0;
      for (const r of despesas) {
        const d = r['Data para análise'];
        if (typeof d !== 'string' || d < P.inicio || d > P.fim || typeof r.Valor !== 'number') continue;
        if (filtro && r.Categoria !== filtro) continue;
        const k = r[campo] || 'Sem classificação';
        m.set(k, (m.get(k) || 0) + r.Valor); total += r.Valor;
      }
      return [...m].map(([k, v]) => ({Nome: k, Valor: v, Parte: total ? v / total : 0})).sort((a, b) => b.Valor - a.Valor);
    },
  });
  dash.calc('categorias', agrupar('Categoria'));
  dash.calc('tipos', agrupar('Tipo'));
  dash.calc('pessoas', agrupar('Quem pagou'));
  dash.calc('alim', agrupar('Subcategoria', 'Alimentação'));
  dash.calc('transp', agrupar('Subcategoria', 'Transporte'));

  dash.calc('mensal', {
    inputs: ['periodo', 'receitas', 'despesas'],
    fn: (periodo, receitas, despesas) => {
      const P = periodo[0];
      if (!P) return [];
      const ano = P.inicio.slice(0, 4); const out = [];
      for (let i = 1; i <= 12; i++) {
        const mes = ano + '-' + pad(i);
        const rec = receitas.filter((r) => r['Situação'] === 'Recebido' && String(r['Data para análise'] || '').slice(0, 7) === mes).reduce((s, r) => s + n(r['Valor líquido recebido']), 0);
        const des = despesas.filter((r) => String(r['Data para análise'] || '').slice(0, 7) === mes).reduce((s, r) => s + n(r.Valor), 0);
        out.push({Mes: mes, Receitas: rec, Despesas: des, Resultado: rec - des});
      }
      return out;
    },
  });

  dash.calc('diario', {
    inputs: ['periodo', 'despesas'],
    fn: (periodo, despesas) => {
      const P = periodo[0];
      if (!P) return [];
      const porDia = new Map();
      despesas.forEach((r) => { const d = r['Data para análise']; if (typeof d === 'string' && d >= P.inicio && d <= P.fim && typeof r.Valor === 'number') porDia.set(d, (porDia.get(d) || 0) + r.Valor); });
      const out = []; const d = new Date(P.inicio + 'T12:00:00'); const fim = new Date(P.fim + 'T12:00:00'); let acc = 0;
      for (let i = 0; d <= fim && i < 400; i++) { const k = isoD(d); const g = porDia.get(k) || 0; acc += g; out.push({Dia: k, Gasto: g, Acumulado: acc}); d.setDate(d.getDate() + 1); }
      return out;
    },
  });

  dash.calc('cat_mes', {
    inputs: ['periodo', 'despesas'],
    fn: (periodo, despesas) => {
      const P = periodo[0];
      if (!P) return [];
      const ano = Number(P.inicio.slice(0, 4)); const mm = Number(P.inicio.slice(5, 7));
      const ultA = new Date(ano, mm, 0).getDate();
      const hIso = hojeIso();
      const iniA = ano + '-' + pad(mm) + '-01'; let fimA = ano + '-' + pad(mm) + '-' + pad(ultA);
      const parcial = hIso >= iniA && hIso < fimA; const dia = parcial ? Number(hIso.slice(8, 10)) : 31;
      if (parcial) fimA = hIso;
      const pa = mm === 1 ? ano - 1 : ano; const pm = mm === 1 ? 12 : mm - 1;
      const ultP = new Date(pa, pm, 0).getDate();
      const iniP = pa + '-' + pad(pm) + '-01'; const fimP = pa + '-' + pad(pm) + '-' + pad(Math.min(dia, ultP));
      const MS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
      const somaCat = (a, b) => { const m = new Map(); despesas.forEach((r) => { const d = r['Data para análise']; if (typeof r.Valor !== 'number' || typeof d !== 'string' || d < a || d > b) return; const k = r.Categoria || 'Sem categoria'; m.set(k, (m.get(k) || 0) + r.Valor); }); return m; };
      const A = somaCat(iniA, fimA); const B = somaCat(iniP, fimP);
      const rotA = MS[mm - 1] + (parcial ? ' até dia ' + dia : ''); const rotP = MS[pm - 1] + (parcial ? ' até dia ' + Math.min(dia, ultP) : '');
      return [...new Set([...A.keys(), ...B.keys()])].map((k) => ({Nome: k, Atual: A.get(k) || 0, Anterior: B.get(k) || 0, Dif: (A.get(k) || 0) - (B.get(k) || 0), RotA: rotA, RotP: rotP}))
        .sort((x, y) => Math.max(y.Atual, y.Anterior) - Math.max(x.Atual, x.Anterior));
    },
  });

  // Previsão de caixa montada sozinha: saldo de hoje + o que vai entrar − contas em aberto.
  dash.calc('previsao', {
    inputs: ['saldos', 'pagar', 'receber'],
    fn: (saldos, pagar, receber) => {
      const hoje = hojeIso();
      const ini = saldos.filter((r) => r.Conta && !ehVale(r)).reduce((s, r) => s + n(r.Saldo), 0);
      const ev = [];
      receber.filter((r) => r['Situação'] !== 'Recebido' && typeof r['Valor previsto'] === 'number').forEach((r) => ev.push({Data: r['Data prevista'] && r['Data prevista'] > hoje ? r['Data prevista'] : hoje, Item: r.Origem || 'A receber', Tipo: 'Entra', Valor: r['Valor previsto'], 'Situação': 'A receber', o: 0}));
      pagar.filter((r) => r['Status do pagamento'] !== 'Pago' && typeof r.Valor === 'number').forEach((r) => ev.push({Data: r.Vencimento && r.Vencimento > hoje ? r.Vencimento : hoje, Item: r.Credor + (r['Descrição'] ? ' · ' + r['Descrição'] : ''), Tipo: 'Sai', Valor: r.Valor, 'Situação': r['Situação'], o: 1}));
      // Só até o fim do próximo mês: mais longe que isso, as entradas ainda não foram lançadas e o saldo fica irreal.
      const h = new Date(); const lim = isoD(new Date(h.getFullYear(), h.getMonth() + 2, 0));
      const evs = ev.filter((e) => e.Data <= lim);
      ev.length = 0; ev.push(...evs);
      ev.sort((a, b) => a.Data.localeCompare(b.Data) || a.o - b.o);
      let s = ini;
      const out = [{Data: hoje, Item: 'Saldo nas contas hoje', Tipo: 'Saldo', Valor: ini, 'Saldo depois': ini, 'Situação': 'Saldos'}];
      ev.forEach((e) => { s += e.Tipo === 'Entra' ? e.Valor : -e.Valor; out.push(Object.assign({}, e, {'Saldo depois': s})); });
      return out;
    },
  });

  // ---------- Reunião semanal ----------
  const FIXAS = ['Moradia', 'Contas da casa', 'Impostos e taxas', 'Dívidas e parcelas', 'Dízimo e ofertas'];
  const janelas = () => {
    const h = new Date(); h.setHours(12, 0, 0, 0);
    const dow = (h.getDay() + 6) % 7;
    const seg = new Date(h); seg.setDate(h.getDate() - dow);
    const segAnt = new Date(seg); segAnt.setDate(seg.getDate() - 7);
    const mesmoAnt = new Date(segAnt); mesmoAnt.setDate(segAnt.getDate() + dow);
    const domAnt = new Date(segAnt); domAnt.setDate(segAnt.getDate() + 6);
    const ini = new Date(h.getFullYear(), h.getMonth(), 1, 12);
    const iniAnt = new Date(h.getFullYear(), h.getMonth() - 1, 1, 12);
    const ultAnt = new Date(h.getFullYear(), h.getMonth(), 0, 12).getDate();
    const fimAnt = new Date(h.getFullYear(), h.getMonth() - 1, Math.min(h.getDate(), ultAnt), 12);
    const prox = new Date(h); prox.setDate(h.getDate() + ((7 - h.getDay()) % 7));
    return {hoje: isoD(h), seg: isoD(seg), segAnt: isoD(segAnt), mesmoAnt: isoD(mesmoAnt), domAnt: isoD(domAnt), ini: isoD(ini), iniAnt: isoD(iniAnt), fimAnt: isoD(fimAnt), prox: isoD(prox)};
  };
  const somaJ = (desp, a, b) => desp.filter((r) => typeof r.Valor === 'number' && !FIXAS.includes(r.Categoria) && typeof r['Data para análise'] === 'string' && r['Data para análise'] >= a && r['Data para análise'] <= b);
  dash.calc('reu_num', {
    inputs: ['despesas'],
    fn: (despesas) => {
      const J = janelas(); const t = (rs) => rs.reduce((s, r) => s + r.Valor, 0);
      return [Object.assign({semana: t(somaJ(despesas, J.seg, J.hoje)), semana_ant_mesmos: t(somaJ(despesas, J.segAnt, J.mesmoAnt)), semana_ant: t(somaJ(despesas, J.segAnt, J.domAnt)),
        mes: t(somaJ(despesas, J.ini, J.hoje)), mes_ant: t(somaJ(despesas, J.iniAnt, J.fimAnt))}, J)];
    },
  });
  dash.calc('reu_cat', {
    inputs: ['despesas'],
    fn: (despesas) => {
      const J = janelas();
      const a = somaJ(despesas, J.seg, J.hoje); const b = somaJ(despesas, J.segAnt, J.mesmoAnt);
      const cats = [...new Set([...a, ...b].map((r) => r.Categoria || 'Sem categoria'))];
      return cats.map((c) => {
        const x = a.filter((r) => (r.Categoria || 'Sem categoria') === c).reduce((s, r) => s + r.Valor, 0);
        const y = b.filter((r) => (r.Categoria || 'Sem categoria') === c).reduce((s, r) => s + r.Valor, 0);
        return {Nome: c, Semana: x, Anterior: y, Dif: x - y};
      }).sort((p, q) => q.Semana - p.Semana);
    },
  });
})();
