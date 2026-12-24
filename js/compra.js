// "Posso comprar?": conversa guiada com o mordomo, que analisa a compra com os números da própria planilha.
// Não é uma inteligência artificial: são contas e regras de bom senso financeiro, feitas no aparelho.
(function () {
  const F = window.FZ;
  const pad = (n) => String(n).padStart(2, '0');
  const brl = (v) => (typeof v === 'number' && isFinite(v) ? v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'}) : '—');
  const n = (v) => (typeof v === 'number' ? v : 0);
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const rows = (id) => { const s = dash.data(id); return s.status === 'ok' ? s.data || [] : []; };
  const ehVale = (r) => /vale|alimenta[cç][aã]o|refei[cç][aã]o/i.test(String(r.Conta || ''));
  const sorteia = (l) => l[Math.floor(Math.random() * l.length)];

  // ---------- Números da família ----------
  function numeros() {
    const h = new Date();
    const chave = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1);
    const meses = [1, 2, 3].map((i) => chave(new Date(h.getFullYear(), h.getMonth() - i, 1)));
    const atual = chave(h);
    const soma = (l, campoData, campoValor, mes) => l.filter((r) => String(r[campoData] || '').slice(0, 7) === mes).reduce((a, r) => a + n(r[campoValor]), 0);
    const rec = rows('receitas').filter((r) => r['Situação'] === 'Recebido'); const desp = rows('despesas');
    let R = meses.map((m) => soma(rec, 'Data para análise', 'Valor líquido recebido', m)).filter((v) => v > 0);
    let G = meses.map((m) => soma(desp, 'Data para análise', 'Valor', m)).filter((v) => v > 0);
    let base = R.length ? R.length + (R.length === 1 ? ' mês' : ' meses') : '';
    if (!R.length || !G.length) {
      // Sem meses completos: usa o mês atual projetado.
      const dia = h.getDate(); const ult = new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate();
      const r0 = soma(rec, 'Data para análise', 'Valor líquido recebido', atual); const g0 = soma(desp, 'Data para análise', 'Valor', atual);
      if (!R.length && r0) R = [r0];
      if (!G.length && g0) G = [dia >= 5 ? g0 / dia * ult : g0];
      base = 'o mês atual';
    }
    const media = (l) => (l.length ? l.reduce((a, v) => a + v, 0) / l.length : 0);
    const renda = media(R); const gasto = media(G);
    const saldo = rows('saldos').filter((r) => r.Conta && !ehVale(r)).reduce((a, r) => a + n(r.Saldo), 0);
    const reservaM = rows('metas').find((r) => /reserva/i.test(String(r.Meta || '')));
    const reserva = reservaM ? n(reservaM['Valor acumulado']) : 0;
    const parcelas = rows('dividas').filter((r) => !/quitad/i.test(String(r['Estratégia de quitação'] || ''))).reduce((a, r) => a + n(r['Valor da parcela']), 0);
    const pv = (dash.data('previsao').data || []).filter((r) => typeof r['Saldo depois'] === 'number');
    const sobraPrev = pv.length ? pv[pv.length - 1]['Saldo depois'] : saldo;
    return {renda, gasto, margem: renda - gasto, saldo, reserva, parcelas, sobraPrev, base, temDados: renda > 0 && gasto > 0};
  }

  // ---------- Análise ----------
  function analisar(c) {
    const N = numeros(); const linhas = []; let veredito;
    const colchao = Math.max(300, N.gasto * 0.5);
    const extra = /carro|moto|ve[ií]culo/i.test(c.item) ? 'veiculo' : /bicicleta|bike/i.test(c.item) ? 'bike' : /celular|iphone|notebook|tv|televis/i.test(c.item) ? 'eletronico' : '';
    if (!N.temDados) {
      return {veredito: 'sem', titulo: 'Preciso conhecer melhor suas finanças 🧐', linhas: ['Ainda não tenho lançamentos suficientes de entradas e gastos para dar um bom conselho.', 'Lance o que entrou e os gastos de pelo menos um mês, e me pergunte de novo. Prometo ser sincero!'], N};
    }
    linhas.push('📊 Pelos seus números (' + (N.base === 'o mês atual' ? 'com base neste mês' : 'média dos últimos ' + N.base) + '): entram em média ' + brl(N.renda) + ' e saem ' + brl(N.gasto) + ' por mês. Sobra média: ' + brl(N.margem) + '.');
    if (c.forma === 'vista') {
      const depois = N.saldo - c.preco; const prevDepois = N.sobraPrev - c.preco;
      linhas.push('💰 Hoje você tem ' + brl(N.saldo) + ' nas contas' + (N.reserva ? ' e ' + brl(N.reserva) + ' na reserva' : '') + (depois >= 0 ? '. Depois da compra, ficariam ' + brl(depois) + ' nas contas.' : '. O dinheiro de hoje não cobre essa compra.'));
      if (depois >= colchao && prevDepois >= 100) { veredito = 'sim'; linhas.push('✅ Cabe, e ainda sobra um colchão de segurança de pelo menos ' + brl(colchao) + '. A previsão do mês continua no azul (' + brl(prevDepois) + ').'); }
      else if (depois >= 0 && N.saldo + N.reserva * 0.5 >= c.preco + colchao * 0.5) { veredito = 'talvez'; linhas.push('⚠️ Dá para pagar, mas o mês fica apertado: a previsão cairia para ' + brl(prevDepois) + '. Se for necessário mesmo, tudo bem; se for desejo, melhor juntar mais um pouco.'); }
      else { veredito = 'nao'; linhas.push('❌ Hoje não cabe sem se enrolar: faltariam ' + brl(Math.max(0, c.preco + colchao - N.saldo)) + ' para comprar e manter um colchão mínimo.'); }
      if (veredito !== 'sim' && N.margem > 0) { const guardar = Math.max(50, Math.round(N.margem * 0.5 / 10) * 10); const falta = Math.max(0, c.preco - Math.max(0, N.saldo - colchao)); const meses = Math.max(1, Math.ceil(falta / guardar));
        const tempo = meses <= 24 ? meses + (meses === 1 ? ' mês' : ' meses') : 'uns ' + Math.round(meses / 12) + ' anos';
        linhas.push('🗓️ Plano: guardando ' + brl(guardar) + ' por mês (metade da sua sobra média), você compra à vista em ' + tempo + ', sem dever nada a ninguém.');
        if (meses > 18) { const alvo = Math.max(0, N.saldo - colchao) + guardar * 12; linhas.push('💡 Que tal um plano B? Em 12 meses guardando assim, você junta ~' + brl(alvo) + '. Dá para procurar ' + (extra === 'veiculo' ? 'um usado' : 'um modelo') + ' nessa faixa de preço e ir trocando depois, sem dívida.'); } }
    } else {
      const total = c.parcela * c.vezes; const juros = c.preco > 0 ? total / c.preco - 1 : 0;
      const comp = (N.parcelas + c.parcela) / N.renda;
      linhas.push('💳 Parcelado: ' + c.vezes + 'x de ' + brl(c.parcela) + ' = ' + brl(total) + (c.preco > 0 ? (juros > 0.01 ? ' (' + brl(total - c.preco) + ' a mais que à vista, ' + Math.round(juros * 100) + '% de juros)' : ' (sem juros) 👍') : '') + '.');
      linhas.push('📐 Com essa parcela, ' + Math.round(comp * 100) + '% da sua renda ficaria presa em parcelas' + (N.parcelas ? ' (você já paga ' + brl(N.parcelas) + ' por mês em outras)' : '') + '. O recomendado é ficar abaixo de 30%.');
      if (comp <= 0.2 && c.parcela <= N.margem * 0.5) { veredito = 'sim'; linhas.push('✅ Cabe com folga: a parcela é menos da metade do que sobra por mês.'); }
      else if (comp <= 0.3 && c.parcela <= N.margem) { veredito = 'talvez'; linhas.push('⚠️ Cabe, mas no limite: a parcela come quase tudo o que sobra (' + brl(N.margem) + '). Qualquer imprevisto vira aperto.'); }
      else { veredito = 'nao'; linhas.push('❌ Não recomendo: ' + (c.parcela > N.margem ? 'a parcela é maior do que sobra por mês (' + brl(N.margem) + ')' : 'passaria de 30% da renda em parcelas') + '. É o caminho mais rápido para se enrolar.'); }
      if (juros > 0.05 && c.parcela > 0) { const meses = Math.ceil(c.preco / c.parcela); linhas.push('🧠 Dica de mordomo: guardando ' + brl(c.parcela) + ' por mês, em ' + meses + ' meses você compra à vista e economiza ' + brl(total - c.preco) + '.'); }
    }
    if (extra === 'veiculo') linhas.push('🚗 Lembre dos custos que vêm junto com o veículo: seguro, IPVA, licenciamento, combustível, manutenção e estacionamento. Coloque isso na conta antes de decidir.');
    if (extra === 'bike') linhas.push('🚲 Inclua capacete, cadeado e uma revisão. E pense no quanto ela pode economizar de Uber e ônibus: às vezes ela se paga sozinha!');
    if (extra === 'eletronico') linhas.push('📱 Eletrônico perde valor rápido: um seminovo ou o modelo do ano passado costuma custar bem menos e atender igual.');
    linhas.push('🔎 Antes de fechar: pesquise o preço em pelo menos 3 lugares, veja se existe opção usada ou seminova e, se for desejo (e não necessidade), espere 7 dias. Se depois de 7 dias a vontade continuar, é porque vale.');
    const titulos = {
      sim: ['Pode comprar! O mordomo aprova ✅', 'Sinal verde! Seu bolso deixou 🟢', 'Pode ir, que o orçamento aguenta 💪'],
      talvez: ['Dá, mas com cuidado ⚠️', 'O bolso diz "talvez"… 🤔', 'Cabe, mas apertadinho 😬'],
      nao: ['Melhor esperar um pouco ✋', 'O mordomo segurou sua mão 🤵', 'Agora não… mas logo sim! ⏳'],
    };
    return {veredito, titulo: sorteia(titulos[veredito]), linhas, N};
  }

  // ---------- Conversa ----------
  function conversa() {
    const caixa = mk('div', 'fz-chat'); const entrada = mk('div', 'fz-chat-in');
    const compra = {};
    const fala = (txt, quem) => { const b = mk('div', 'fz-bolha ' + (quem === 'eu' ? 'fz-bolha-eu' : 'fz-bolha-mf'), txt); caixa.appendChild(b); setTimeout(() => b.scrollIntoView({block: 'end', behavior: 'smooth'}), 30); return b; };
    const digitando = (fn) => { const d = fala('…', 'mf'); d.classList.add('fz-digitando'); setTimeout(() => { d.remove(); fn(); }, 550); };
    const pergunta = (txt, campo) => {
      entrada.replaceChildren();
      const inp = mk('input', 'fz-in'); inp.placeholder = campo.ph || ''; if (campo.decimal) inp.inputMode = 'decimal'; if (campo.num) inp.inputMode = 'numeric';
      const bt = mk('button', 'fz-btn', 'Enviar'); bt.type = 'button';
      const ir = () => { const v = inp.value.trim(); if (!v) return; const r = campo.ok(v); if (r === false) { inp.classList.add('fz-in-err'); return; } fala(campo.eco ? campo.eco(v) : v, 'eu'); entrada.replaceChildren(); campo.depois(); };
      bt.onclick = ir; inp.onkeydown = (e) => { if (e.key === 'Enter') ir(); };
      const linha = mk('div', 'fz-chat-linha'); linha.append(inp, bt);
      digitando(() => { fala(txt, 'mf'); entrada.appendChild(linha); if (campo.chips) { const ch = mk('div', 'fz-chat-chips'); campo.chips.forEach((c) => { const b = mk('button', 'fz-chip', c); b.type = 'button'; b.onclick = () => { inp.value = c; ir(); }; ch.appendChild(b); }); entrada.prepend(ch); } setTimeout(() => inp.focus(), 50); });
    };
    const escolha = (txt, ops) => {
      entrada.replaceChildren();
      digitando(() => { fala(txt, 'mf'); const ch = mk('div', 'fz-chat-chips fz-chat-chips-g'); ops.forEach(([rot, fn]) => { const b = mk('button', 'fz-chip', rot); b.type = 'button'; b.onclick = () => { fala(rot, 'eu'); entrada.replaceChildren(); fn(); }; ch.appendChild(b); }); entrada.appendChild(ch); });
    };
    const resultado = () => {
      entrada.replaceChildren();
      digitando(() => {
        const a = analisar(compra);
        const card = mk('div', 'fz-bolha fz-bolha-mf fz-veredito fz-ver-' + a.veredito);
        card.appendChild(mk('b', null, a.titulo));
        a.linhas.forEach((l) => card.appendChild(mk('p', null, l)));
        caixa.appendChild(card); setTimeout(() => card.scrollIntoView({block: 'start', behavior: 'smooth'}), 30);
        const ch = mk('div', 'fz-chat-chips fz-chat-chips-g');
        const de = mk('button', 'fz-chip', 'Analisar outra compra'); de.type = 'button'; de.onclick = () => { caixa.replaceChildren(); Object.keys(compra).forEach((k) => delete compra[k]); inicio(); };
        const fim = mk('button', 'fz-chip', 'Obrigado, mordomo!'); fim.type = 'button'; fim.onclick = () => { fala('Obrigado, mordomo!', 'eu'); entrada.replaceChildren(); digitando(() => { fala(sorteia(['Às ordens! Qualquer coisa, é só chamar. 🤵', 'Disponha! Mordomo fiel é assim: sempre de olho no seu bolso. 😄', 'Por nada! E lembre: quem é fiel no pouco… 😉']), 'mf'); }); };
        ch.append(de, fim); entrada.appendChild(ch);
      });
    };
    const valorBR = (v) => F.valor(v);
    const inicio = () => {
      pergunta(sorteia(['Olá! Sou o seu mordomo 🤵. O que você está pensando em comprar?', 'Às ordens! 🤵 Qual compra vamos analisar hoje?', 'Opa! Bateu aquela vontade de comprar algo? Me conta o que é. 😄']),
        {ph: 'Ex.: bicicleta, carro, celular', chips: ['Bicicleta', 'Celular', 'Carro', 'Geladeira'], ok: (v) => { compra.item = v; }, depois: () => {
          pergunta('Boa! E quanto custa ' + compra.item.toLowerCase() + ' à vista?', {ph: 'Ex.: 1.200,00', decimal: true, eco: (v) => brl(valorBR(v)), ok: (v) => { const x = valorBR(v); if (!(x > 0)) return false; compra.preco = x; }, depois: () => {
            escolha('E como você pretende pagar?', [['À vista', () => { compra.forma = 'vista'; resultado(); }], ['Parcelado', () => {
              compra.forma = 'parcelado';
              pergunta('Em quantas vezes?', {ph: 'Ex.: 10', num: true, chips: ['3', '6', '10', '12'], eco: (v) => v + 'x', ok: (v) => { const x = parseInt(v, 10); if (!(x >= 2 && x <= 120)) return false; compra.vezes = x; }, depois: () => {
                const sug = (compra.preco / compra.vezes).toFixed(2).replace('.', ',');
                pergunta('E de quanto fica cada parcela? (sem juros seria ' + brl(compra.preco / compra.vezes) + ')', {ph: 'Ex.: ' + sug, decimal: true, chips: [sug], eco: (v) => brl(valorBR(v)), ok: (v) => { const x = valorBR(v); if (!(x > 0)) return false; compra.parcela = x; }, depois: resultado});
              }});
            }]]);
          }});
        }});
    };
    F.abrirModal('🤵 Posso comprar?', [caixa, entrada]);
    inicio();
  }
  F.possoComprar = conversa;
  document.addEventListener('click', (e) => { if (e.target.closest('[data-posso-comprar]')) conversa(); });
})();
