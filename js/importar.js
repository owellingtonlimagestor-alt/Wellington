// Foto do comprovante (leitura grátis no próprio celular) e importação do extrato do banco (OFX ou CSV).
(function () {
  const F = window.FZ;
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const pad = (n) => String(n).padStart(2, '0');
  const brl = (v) => v.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
  const MESES = {jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12};

  // ---------- Ler o texto do comprovante ----------
  const numBR = (s) => Number(String(s).replace(/\s/g, '').replace(/\./g, '').replace(',', '.'));
  function lerComprovante(txt) {
    const t = txt.replace(/\r/g, '');
    const linhas = t.split('\n').map((l) => l.trim()).filter(Boolean);
    const out = {};
    // Valor: primeiro o que vem depois de "valor"/"total"; senão o maior R$ do texto.
    let m = t.match(/(?:valor(?:\s+(?:pago|total|da transfer[eê]ncia|do pagamento))?|total(?:\s+pago)?)\s*:?\s*R\s?\$?\s*([\d.]{1,9},\d{2})/i);
    if (m) out.valor = numBR(m[1]);
    else {
      const todos = [...t.matchAll(/R\s?\$\s*([\d.]{1,9},\d{2})/gi)].map((x) => numBR(x[1])).filter((x) => x > 0);
      if (todos.length) out.valor = Math.max(...todos);
    }
    // Data
    m = t.match(/(\d{2})\/(\d{2})\/(\d{4})/) || t.match(/(\d{2})\/(\d{2})\/(\d{2})\b/);
    if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; out.data = y + '-' + m[2] + '-' + m[1]; }
    else {
      m = t.match(/(\d{1,2})\s*(?:de\s*)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?\s*(?:de\s*)?(\d{4})/i);
      if (m) out.data = m[3] + '-' + pad(MESES[m[2].toLowerCase()]) + '-' + pad(m[1]);
    }
    // Para quem: linha depois de "quem recebeu", "destino", "favorecido", "recebedor", "para".
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (/quem recebeu|destin|favorecid|recebedor|benefici[aá]rio|^para\b/i.test(l)) {
        const mesma = l.match(/(?:nome|para|favorecido|recebedor|benefici[aá]rio)\s*:?\s+(.{3,})$/i);
        let cand = mesma ? mesma[1] : '';
        for (let j = i + 1; !cand && j < Math.min(i + 4, linhas.length); j++) {
          const c = linhas[j].replace(/^nome\s*:?\s*/i, '');
          if (/[a-zà-ú]{3,}/i.test(c) && !/cpf|cnpj|institui|banco|ag[eê]ncia|conta|chave/i.test(c)) cand = c;
        }
        if (cand) { out.para = cand.replace(/\s{2,}/g, ' ').slice(0, 60); break; }
      }
    }
    if (/\bpix\b/i.test(t)) out.forma = 'Pix';
    else if (/boleto|c[oó]digo de barras/i.test(t)) out.forma = 'Boleto';
    else if (/cr[eé]dito/i.test(t)) out.forma = 'Cartão de crédito';
    else if (/d[eé]bito/i.test(t)) out.forma = 'Cartão de débito';
    if (out.para && /igreja|adventista|associa[cç][aã]o .*igreja/i.test(out.para)) out.cat = 'Dízimo e ofertas';
    return out;
  }
  window.lerComprovante = lerComprovante;

  // Reduz a foto para ler mais rápido e gastar menos espaço no Drive.
  function reduzir(arquivo, max) {
    return new Promise((ok, falha) => {
      const img = new Image(); const url = URL.createObjectURL(arquivo);
      img.onload = () => {
        const esc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob((b) => (b ? ok({blob: b, canvas: c}) : falha(new Error('Não consegui abrir a foto.'))), 'image/jpeg', 0.85);
      };
      img.onerror = () => falha(new Error('Esse arquivo não é uma foto.'));
      img.src = url;
    });
  }
  let tess = null;
  const carregarLeitor = () => tess || (tess = new Promise((ok, falha) => {
    if (window.Tesseract) { ok(window.Tesseract); return; }
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
    s.onload = () => ok(window.Tesseract); s.onerror = () => { tess = null; falha(new Error('Sem internet para carregar o leitor.')); };
    document.head.appendChild(s);
  }));

  function foto() {
    const inp = mk('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.onchange = async () => {
      const arq = inp.files && inp.files[0]; if (!arq) return;
      const barra = mk('div', 'fz-prog'); const fill = mk('div', 'fz-prog-f'); barra.appendChild(fill);
      const st = mk('p', 'fz-hint', 'Preparando a foto…');
      F.abrirModal('📷 Lendo o comprovante', [st, barra, mk('p', 'fz-f-d', 'A leitura é feita no seu celular. Na primeira vez demora um pouco mais.')]);
      try {
        const {blob, canvas} = await reduzir(arq, 1600);
        st.textContent = 'Carregando o leitor…';
        const T = await carregarLeitor();
        st.textContent = 'Lendo…';
        const r = await T.recognize(canvas, 'por', {logger: (m) => { if (m.status === 'recognizing text') fill.style.width = Math.round(m.progress * 100) + '%'; }});
        const d = lerComprovante((r && r.data && r.data.text) || '');
        F.anexo = {blob, ext: '.jpg'};
        F.formulario('gasto', {
          valor: d.valor ? d.valor.toFixed(2).replace('.', ',') : '',
          desc: d.para || '', data: d.data || undefined, forma: d.forma, cat: d.cat,
        });
        const aviso = mk('div', 'fz-ocr-av', d.valor ? '✓ Li o comprovante. Confira os campos antes de salvar. A foto será guardada no seu Drive.' : 'Não consegui ler o valor. Preencha os campos; a foto será guardada no seu Drive.');
        const f = document.querySelector('#fz-modal-c .fz-form'); if (f) f.prepend(aviso);
      } catch (e) {
        F.fechar(); F.aviso('Não deu para ler a foto: ' + e.message, true);
      }
    };
    inp.click();
  }

  // ---------- Extrato ----------
  function lerOFX(txt) {
    const out = [];
    txt.split(/<STMTTRN>/i).slice(1).forEach((b) => {
      const tag = (n) => { const m = b.match(new RegExp('<' + n + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
      const d = tag('DTPOSTED'); const v = Number(tag('TRNAMT').replace(',', '.'));
      if (!/^\d{8}/.test(d) || !Number.isFinite(v)) return;
      out.push({data: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), valor: v, desc: (tag('MEMO') || tag('NAME') || 'Movimentação').replace(/\s{2,}/g, ' ')});
    });
    return out;
  }
  function lerCSV(txt) {
    const ls = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (ls.length < 2) return [];
    const sep = (ls[0].match(/;/g) || []).length >= (ls[0].match(/,/g) || []).length ? ';' : ',';
    const cel = (l) => { const r = []; let c = ''; let q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { r.push(c); c = ''; } else c += ch; } r.push(c); return r.map((x) => x.trim()); };
    const rows = ls.map(cel);
    let hi = rows.findIndex((r) => r.some((c) => /data/i.test(c)) && r.some((c) => /valor|quantia|montante/i.test(c)));
    if (hi < 0) hi = 0;
    const h = rows[hi].map((c) => c.toLowerCase());
    const iD = h.findIndex((c) => /data/.test(c));
    const iV = h.findIndex((c) => /valor|quantia|montante/.test(c));
    const iT = [/descri/, /hist[oó]rico/, /lan[cç]amento/, /estabelecimento/, /t[ií]tulo/].map((re) => h.findIndex((c) => re.test(c))).find((i) => i >= 0) ?? -1;
    const iCr = h.findIndex((c) => /cr[eé]dito|entrada/.test(c)); const iDb = h.findIndex((c) => /d[eé]bito|sa[ií]da/.test(c));
    const num = (s) => { s = String(s || '').replace(/R\$|\s/g, ''); if (!s) return NaN; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return Number(s); };
    const out = [];
    rows.slice(hi + 1).forEach((r) => {
      const ds = r[iD] || ''; let m = ds.match(/(\d{2})\/(\d{2})\/(\d{4})/); let data = null;
      if (m) data = m[3] + '-' + m[2] + '-' + m[1]; else { m = ds.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) data = m[0]; }
      let v = iV >= 0 ? num(r[iV]) : NaN;
      if (!Number.isFinite(v) && (iCr >= 0 || iDb >= 0)) { const c = num(r[iCr]); const d = num(r[iDb]); v = Number.isFinite(c) && c ? Math.abs(c) : Number.isFinite(d) ? -Math.abs(d) : NaN; }
      if (!data || !Number.isFinite(v) || v === 0) return;
      const desc = (iT >= 0 ? r[iT] : r.filter((_, i) => i !== iD && i !== iV).join(' ')) || 'Movimentação';
      if (/saldo/i.test(desc) && !/pix|transf/i.test(desc)) return;
      out.push({data, valor: v, desc: desc.replace(/\s{2,}/g, ' ').slice(0, 80)});
    });
    return out;
  }
  window.lerExtrato = (txt) => (/<OFX>|<STMTTRN>/i.test(txt) ? lerOFX(txt) : lerCSV(txt));

  const chute = (desc) => {
    const d = desc.toLowerCase();
    if (/mercado|supermerc|atacad|assa[ií]|mateus|carrefour|padaria|a[cç]ougue|hortifruti|ifood|lanche|restaurante/.test(d)) return 'Alimentação';
    if (/uber|99|posto|combust|[oô]nibus|estacion/.test(d)) return 'Transporte';
    if (/farm[aá]cia|drogaria|cl[ií]nica|hospital|laborat/.test(d)) return 'Saúde';
    if (/energia|equatorial|[aá]gua|caema|internet|claro|vivo|tim|oi\b/.test(d)) return 'Contas da casa';
    if (/aluguel|condom/.test(d)) return 'Moradia';
    if (/igreja|adventista|d[ií]zimo|oferta/.test(d)) return 'Dízimo e ofertas';
    if (/escola|faculdade|curso/.test(d)) return 'Educação';
    if (/netflix|spotify|youtube|prime|assinatura/.test(d)) return 'Assinaturas';
    if (/fatura|cart[aã]o|empr[eé]stimo|parcela/.test(d)) return 'Dívidas e parcelas';
    if (/das |simples|imposto|iptu|ipva|detran/.test(d)) return 'Impostos e taxas';
    return 'Outros';
  };

  function extrato() {
    const inp = mk('input'); inp.type = 'file'; inp.accept = '.ofx,.csv,.txt,text/csv,application/x-ofx';
    inp.onchange = async () => {
      const arq = inp.files && inp.files[0]; if (!arq) return;
      const buf = await arq.arrayBuffer();
      let txt = new TextDecoder('utf-8').decode(buf);
      if (txt.includes('\uFFFD')) txt = new TextDecoder('windows-1252').decode(buf);
      const movs = window.lerExtrato(txt);
      if (!movs.length) { F.aviso('Não encontrei movimentações nesse arquivo. Use o extrato em OFX ou CSV, baixado no app ou site do banco.', true); return; }
      revisar(movs, arq.name);
    };
    inp.click();
  }

  function revisar(movs, nome) {
    const desp = F.rows('despesas'); const rec = F.rows('receitas');
    const ja = (m) => (m.valor < 0
      ? desp.some((r) => r.Data === m.data && Math.abs((r.Valor || 0) - Math.abs(m.valor)) < 0.005)
      : rec.some((r) => r['Data do recebimento'] === m.data && Math.abs((r['Valor líquido recebido'] || 0) - m.valor) < 0.005));
    const conta = mk('input', 'fz-in'); conta.placeholder = 'Ex.: Nubank'; conta.value = '';
    const dl = mk('datalist'); dl.id = 'dl-ext-conta'; conta.setAttribute('list', dl.id);
    [...new Set(F.rows('saldos').map((r) => r.Conta).filter(Boolean))].forEach((c) => { const o = mk('option'); o.value = c; dl.appendChild(o); });
    const labC = mk('label', 'fz-f'); labC.append(mk('span', 'fz-f-l', 'De qual conta é este extrato?'), conta, dl);
    const lista = mk('div', 'fz-ext-l');
    const itens = movs.sort((a, b) => a.data.localeCompare(b.data)).map((m) => {
      const dup = ja(m);
      const lin = mk('label', 'fz-ext-i' + (dup ? ' fz-ext-dup' : ''));
      const ck = mk('input'); ck.type = 'checkbox'; ck.checked = !dup;
      const info = mk('div', 'fz-ext-t');
      info.append(mk('b', null, m.desc), mk('span', null, m.data.slice(8, 10) + '/' + m.data.slice(5, 7) + (dup ? ' · já lançado' : '')));
      const val = mk('span', 'fz-ext-v ' + (m.valor < 0 ? 'fz-neg-t' : 'fz-pos-t'), (m.valor < 0 ? '− ' : '+ ') + brl(Math.abs(m.valor)));
      let sel = null;
      if (m.valor < 0) { sel = mk('select', 'fz-in fz-ext-s'); F.CATS.forEach((c) => { const o = mk('option', null, c); o.value = c; sel.appendChild(o); }); sel.value = chute(m.desc); sel.onclick = (e) => e.stopPropagation(); }
      const topo = mk('div', 'fz-ext-top'); topo.append(ck, info, val);
      lin.appendChild(topo); if (sel) lin.appendChild(sel);
      lista.appendChild(lin);
      return {m, ck, sel};
    });
    const nD = movs.filter((m) => ja(m)).length;
    const resumo = mk('p', 'fz-hint', movs.length + ' movimentações em "' + nome + '"' + (nD ? ' · ' + nD + ' já estavam lançadas (desmarcadas)' : '') + '. Saídas viram gastos; entradas viram dinheiro que entrou. Confira a categoria de cada gasto.');
    const bt = mk('button', 'fz-btn', 'Lançar as marcadas'); bt.type = 'button';
    bt.onclick = async () => {
      const marc = itens.filter((x) => x.ck.checked);
      if (!marc.length) { F.aviso('Nenhuma movimentação marcada.', true); return; }
      bt.disabled = true; bt.textContent = 'Lançando ' + marc.length + '…';
      try {
        let nd = Number(String(F.proxId('despesas', 'D')).slice(1)); let nr = Number(String(F.proxId('receitas', 'R')).slice(1));
        const gastos = []; const entradas = [];
        marc.forEach(({m, sel}) => {
          if (m.valor < 0) gastos.push({ID: 'D' + String(nd++).padStart(3, '0'), Data: F.paraPlanilha(m.data), Categoria: sel.value, 'Descrição': F.texto(m.desc), Valor: Math.abs(m.valor), 'Forma de pagamento': /pix/i.test(m.desc) ? 'Pix' : '', Tipo: F.TIPO[sel.value] || 'Discricionária', 'Observação': 'Extrato ' + F.texto(conta.value || '')});
          else entradas.push({ID: 'R' + String(nr++).padStart(3, '0'), 'Data do recebimento': F.paraPlanilha(m.data), Origem: F.texto(m.desc), Tipo: 'Outros', 'Valor líquido recebido': m.valor, 'Conta de destino': F.texto(conta.value || ''), 'Situação': 'Recebido', 'Observação': 'Extrato'});
        });
        await G.acrescentarVarios('despesas', gastos);
        await G.acrescentarVarios('receitas', entradas);
        F.fechar(); F.aviso('✓ ' + gastos.length + ' gastos e ' + entradas.length + ' entradas lançados'); await F.recarregar();
      } catch (e) { bt.disabled = false; bt.textContent = 'Lançar as marcadas'; F.aviso('Não lançou: ' + e.message, true); }
    };
    F.abrirModal('📄 Conferir o extrato', [resumo, labC, lista, bt]);
  }

  F.extras = [
    {ico: '📷', tit: 'Foto do comprovante', acao: foto},
    {ico: '📄', tit: 'Extrato do banco', acao: extrato},
  ];
})();
