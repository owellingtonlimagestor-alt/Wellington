// Dicas do mordomo: alertas e sugestões calculados a partir dos lançamentos do mês (tudo no aparelho).
(function () {
  const H = window.UIH; const {brl, dtc} = H;
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const rows = (id) => { const s = dash.data(id); return s.status === 'ok' ? s.data || [] : null; };
  const n = (v) => (typeof v === 'number' ? v : 0);
  const sem = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const FIXAS = ['Moradia', 'Contas da casa', 'Impostos e taxas', 'Dívidas e parcelas', 'Dízimo e ofertas', 'Educação'];
  const PALAVRAS_VAZIAS = /^(pix|pagamento|compra|enviado|enviada|transferencia|debito|credito|cartao|no|na|de|do|da|em|para|ltda|me|sa|eireli|comercio|-)$/;

  // Junta gastos parecidos pela descrição (ex.: "Açaí da Maria" e "açai" viram "açaí").
  const chave = (r) => {
    const sub = sem(r.Subcategoria);
    const pal = sem(r['Descrição']).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2 && !PALAVRAS_VAZIAS.test(w) && !/^\d+$/.test(w));
    if (/lanche|delivery|refeicao|padaria/.test(sub) && !pal.length) return sub;
    return pal.slice(0, 1).join(' ') || sub || '';
  };
  const nomeBonito = (k, ex) => { const d = String(ex['Descrição'] || ''); const w = d.split(/\s+/).find((x) => sem(x).replace(/[^a-z0-9]/g, '') === k); return w ? w.replace(/[^\p{L}\p{N}]/gu, '') : k; };

  // Escolhe uma frase por dia (muda todo dia, mas não fica trocando a cada toque).
  const diaN = Math.floor(Date.now() / 864e5);
  const sorteiaDia = (l, sal) => { let h = diaN; String(sal || '').split('').forEach((c) => { h = (h * 31 + c.charCodeAt(0)) >>> 0; }); return l[h % l.length]; };
  const FRASES = [
    'Dinheiro anotado é dinheiro que não foge.',
    'Gasto pequeno é igual formiga: sozinho não assusta, mas junta um formigueiro.',
    'Cartão de crédito não é renda extra, por mais que ele insista.',
    'O melhor desconto é aquele que você nem gasta.',
    'Promoção boa é a que estava na lista antes de você ver a promoção.',
    'Reserva de emergência: a amiga que aparece quando ninguém mais aparece.',
    'Antes de comprar, pergunte: eu preciso ou só fiquei com vontade?',
    'Parcelar não deixa mais barato, só deixa mais demorado.',
    'Quem é fiel no pouco, sobre o muito será colocado. (Mt 25:21)',
    'Lanche todo dia não é lanche, é um aluguel disfarçado.',
    'Seu eu do futuro mandou dizer: obrigado por guardar um pouquinho hoje.',
    'Supermercado com fome é armadilha. Coma antes de ir!',
    'Juros compostos são ótimos… quando trabalham para você.',
    'Uma conta paga em dia é um juro a menos no mundo.',
    'Ninguém fica rico economizando no cafezinho, mas ninguém se enrola por causa dele também. Equilíbrio!',
    'Anotou o gasto? O mordomo bate continência.',
    'O dízimo vem primeiro, o resto se ajeita. (Ml 3:10)',
    'Frete grátis não é grátis se você comprou o que não precisava.',
  ];

  function calcular() {
    const desp = rows('despesas'); const rec = rows('receitas'); const pagar = rows('pagar'); const cart = rows('cartoes');
    if (!desp || !rec) return null;
    const h = new Date(); h.setHours(12, 0, 0, 0);
    const dia = h.getDate(); const ult = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
    const ini = iso(new Date(h.getFullYear(), h.getMonth(), 1)); const hoje = iso(h);
    const iniA = iso(new Date(h.getFullYear(), h.getMonth() - 1, 1)); const fimA = iso(new Date(h.getFullYear(), h.getMonth() - 1, Math.min(dia, new Date(h.getFullYear(), h.getMonth(), 0).getDate())));
    const noMes = desp.filter((r) => typeof r['Data para análise'] === 'string' && r['Data para análise'] >= ini && r['Data para análise'] <= hoje);
    const mesAnt = desp.filter((r) => typeof r['Data para análise'] === 'string' && r['Data para análise'] >= iniA && r['Data para análise'] <= fimA);
    const proj = (v) => (dia >= 5 ? v / dia * ult : null);
    const out = [];
    const add = (nivel, ico, titulo, texto, peso) => out.push({nivel, ico, titulo, texto, peso});

    // 1. Compras repetidas (açaí, lanche, iFood, Uber…)
    const grupos = new Map();
    noMes.filter((r) => !FIXAS.includes(r.Categoria)).forEach((r) => { const k = chave(r); if (!k) return; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(r); });
    [...grupos].map(([k, l]) => ({k, l, tot: l.reduce((a, r) => a + n(r.Valor), 0)})).filter((g) => g.l.length >= 3 && g.tot >= 40).sort((a, b) => b.tot - a.tot).slice(0, 3).forEach((g) => {
      const nome = nomeBonito(g.k, g.l[0]); const p = proj(g.tot);
      add(g.tot >= 150 ? 'atencao' : 'dica', 'repetir', sorteiaDia([nome + ' já é de casa: ' + g.l.length + ' vezes este mês', 'O pessoal do ' + nome + ' já sabe seu nome: ' + g.l.length + ' compras no mês', nome + ' agradece a preferência: ' + g.l.length + ' vezes este mês'], g.k),
        'Somando, foram ' + brl(g.tot) + (p && p > g.tot * 1.15 ? '. Nesse ritmo, o mês fecha em ~' + brl(p) : '') + '. Que tal combinar um limite por semana (ex.: ' + brl(Math.max(10, Math.round(g.tot / Math.max(1, dia / 7) * 0.7 / 5) * 5)) + ')?', g.tot);
    });

    // 2. Categorias que subiram em relação ao mês passado (mesmos dias)
    const porCat = (l) => { const m = new Map(); l.forEach((r) => { if (FIXAS.includes(r.Categoria)) return; const c = r.Categoria || 'Outros'; m.set(c, (m.get(c) || 0) + n(r.Valor)); }); return m; };
    const A = porCat(noMes); const B = porCat(mesAnt);
    if (mesAnt.length) [...A].map(([c, v]) => ({c, v, a: B.get(c) || 0})).filter((x) => x.a > 0 && x.v - x.a >= 50 && x.v / x.a >= 1.3).sort((x, y) => (y.v - y.a) - (x.v - x.a)).slice(0, 2).forEach((x) => {
      add('atencao', 'tendencia', sorteiaDia([x.c + ' deu uma engordada: +' + Math.round((x.v / x.a - 1) * 100) + '%', x.c + ' subiu ' + Math.round((x.v / x.a - 1) * 100) + '% — tá subindo mais que preço de gasolina'], x.c), brl(x.v) + ' até hoje, contra ' + brl(x.a) + ' nos mesmos dias do mês passado (' + brl(x.v - x.a) + ' a mais).', x.v - x.a);
    });

    // 3. Ritmo do mês: gastos x o que entrou
    const entrou = rec.filter((r) => r['Situação'] === 'Recebido' && typeof r['Data para análise'] === 'string' && r['Data para análise'] >= ini && r['Data para análise'] <= hoje).reduce((a, r) => a + n(r['Valor líquido recebido']), 0);
    const gasto = noMes.reduce((a, r) => a + n(r.Valor), 0); const pg = proj(gasto);
    if (entrou > 0 && gasto > entrou) add('alerta', 'alerta', 'Alerta vermelho: saiu mais do que entrou', 'Gastos de ' + brl(gasto) + ' contra ' + brl(entrou) + ' de entradas. Veja em Gastos → Categorias o que dá para segurar até o fim do mês.', 1e6);
    else if (entrou > 0 && pg && pg > entrou * 1.02 && dia < ult - 2) add('atencao', 'relogio', 'Pé no freio! Nesse ritmo o mês não fecha', 'Até agora ' + brl(gasto) + '; nesse ritmo o mês fecha em ~' + brl(pg) +', e entrou ' + brl(entrou) + '. Para fechar no azul, dá para gastar ~' + brl(Math.max(0, (entrou - gasto) / Math.max(1, ult - dia))) + ' por dia.', pg - entrou);

    // 4. Gastos que dá para cortar
    const disc = noMes.filter((r) => r.Tipo === 'Discricionária').reduce((a, r) => a + n(r.Valor), 0);
    if (gasto >= 300 && disc / gasto >= 0.3) add('dica', 'tesoura', Math.round(disc / gasto * 100) + '% dos gastos são "dá para viver sem"', brl(disc) + ' em lazer, roupas, lanches e outros. Cortar um terço disso deixaria ' + brl(disc / 3) + ' livres para a reserva ou para quitar dívidas.', disc / 3);

    // 5. Cartão perto do limite
    (cart || []).forEach((c) => { const lim = n(c['Limite total']); const disp = c['Limite disponível']; if (lim > 0 && typeof disp === 'number' && (lim - disp) / lim >= 0.8) add('atencao', 'cartao', 'O cartão ' + c['Cartão'] + ' está pedindo arrego: ' + Math.round((lim - disp) / lim * 100) + '% do limite', 'Restam ' + brl(disp) + '. Evite novas compras parceladas até pagar a fatura' + (typeof c['Fatura atual (próximo vencimento)'] === 'number' ? ' de ' + brl(c['Fatura atual (próximo vencimento)']) : '') + '.', lim - disp); });

    // 6. Contas que vencem em até 3 dias
    if (pagar) { const lim = new Date(h); lim.setDate(lim.getDate() + 3); const li = iso(lim);
      const prox = pagar.filter((r) => r['Status do pagamento'] !== 'Pago' && typeof r.Vencimento === 'string' && r.Vencimento >= hoje && r.Vencimento <= li);
      if (prox.length) add('dica', 'calendario', prox.length === 1 ? prox[0].Credor + ' vence ' + (prox[0].Vencimento === hoje ? 'hoje' : 'dia ' + dtc(prox[0].Vencimento)) : prox.length + ' contas vencem nos próximos 3 dias', 'Total de ' + brl(prox.reduce((a, r) => a + n(r.Valor), 0)) + '. Pagar em dia evita juros e multa.', 500);
    }

    // 6b. Orçamento: categoria perto do limite ou que já passou
    if (window.MF_ORC) window.MF_ORC().itens.filter((x) => x.sit !== 'ok').slice(0, 2).forEach((x) => {
      if (x.sit === 'passou') add('alerta', 'pizza', x.cat + ' passou do limite do mês', brl(x.g) + ' de ' + brl(x.lim) + ' (' + brl(x.g - x.lim) + ' a mais). Segure essa categoria até o fim do mês.', 2e5 + x.g - x.lim);
      else add('atencao', 'pizza', x.cat + ': ' + Math.round(x.p * 100) + '% do limite já foi', 'Restam ' + brl(x.lim - x.g) + ' para ' + (ult - dia + 1) + (ult - dia ? ' dias' : ' dia') + (x.sit === 'ritmo' ? '. Nesse ritmo fecha em ' + brl(x.proj) : '') + '.', 1e5 + x.p);
    });

    // 7. Dízimo
    const sal = rec.filter((r) => r['Situação'] === 'Recebido' && typeof r['Data para análise'] === 'string' && r['Data para análise'] >= ini && /sal[aá]rio|13|f[eé]rias/i.test(String(r.Tipo || '') + ' ' + String(r.Origem || ''))).reduce((a, r) => a + n(r['Valor líquido recebido']), 0);
    const diz = noMes.filter((r) => r.Categoria === 'Dízimo e ofertas' && !/oferta/i.test(String(r.Subcategoria || ''))).reduce((a, r) => a + n(r.Valor), 0);
    if (sal > 0 && diz < sal * 0.1 - 1) add('dica', 'maos', 'Dízimo do mês: faltam ' + brl(sal * 0.1 - diz), '10% dos salários que entraram (' + brl(sal) + ') é ' + brl(sal * 0.1) + '. "Trazei todos os dízimos à casa do tesouro" — Malaquias 3:10.', 300);

    // 8. Elogio quando está indo bem
    if (!out.some((x) => x.nivel !== 'dica') && entrou > 0 && gasto < entrou * 0.8 && dia >= 10) add('bom', 'broto', sorteiaDia(['Olha só quem está mandando bem!', 'Mês no azul! O mordomo está orgulhoso', 'Assim dá gosto de administrar!'], 'bom'), 'Gastou ' + Math.round(gasto / entrou * 100) + '% do que entrou. Que tal separar ' + brl(Math.floor((entrou - gasto) * 0.3 / 10) * 10) + ' para a reserva agora, antes que o dinheiro "suma"?', 1);

    const ordem = {alerta: 0, atencao: 1, dica: 2, bom: 3};
    return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || b.peso - a.peso);
  }

  let aberto = false;
  dash.draw('dicas', (el) => {
    const l = calcular();
    if (!l) { el.hidden = true; return; }
    el.hidden = false;
    const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
    const top = mk('div', 'fz-sec-top'); top.appendChild(mk('h2', null, 'Dicas do mordomo'));
    const frase = mk('p', 'fz-frase', '“' + sorteiaDia(FRASES, 'frase') + '”');
    const pc = mk('button', 'fz-posso', ''); pc.type = 'button'; pc.setAttribute('data-posso-comprar', '');
    const pi = mk('span'); pi.appendChild(window.IC('sacola')); const ps = mk('i'); ps.appendChild(window.IC('seta'));
    pc.append(pi, mk('b', null, 'Quero comprar algo. Posso?'), ps);
    const mostrar = aberto ? l : l.slice(0, 3);
    const lista = mk('div', 'fz-dicas-l');
    mostrar.forEach((d) => { const it = mk('div', 'fz-dica fz-dica-' + d.nivel); const tx = mk('div'); tx.append(mk('b', null, d.titulo), mk('p', null, d.texto)); const di = mk('span', 'fz-dica-i'); di.appendChild(window.IC(d.ico)); it.append(di, tx); lista.appendChild(it); });
    el.replaceChildren(top, frase, lista, pc);
    if (!l.length) lista.remove();
    if (l.length > 3) { const b = mk('button', 'fz-link', aberto ? 'Mostrar menos' : 'Ver mais ' + (l.length - 3)); b.type = 'button'; b.onclick = () => { aberto = !aberto; dash.setParams({}); }; top.appendChild(b); }
  });
  window.MF_DICAS = calcular;
})();
