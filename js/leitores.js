// Leitores de documentos: comprovante (texto), cupom fiscal (NFC-e), extrato (PDF, OFX, CSV) e conversa exportada do WhatsApp.
// Só lê texto: não acessa a internet nem a planilha. Funciona no navegador e no Node (para testes).
(function (raiz) {
  const MF = raiz.MF || (raiz.MF = {});
  const pad = (n) => String(n).padStart(2, '0');
  const MESES = {jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12};
  const numBR = (s) => { s = String(s == null ? '' : s).replace(/R\$|\s/g, ''); if (!s) return NaN; const neg = /^-|-$/.test(s); s = s.replace(/-/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const v = Number(s); return neg ? -v : v; };
  const ehValor = (s) => /^[-+]?\s*(R\$\s*)?[-+]?\s*\d{1,3}(\.\d{3})*,\d{2}\s*[-DC]?$/i.test(String(s).trim());
  MF.numBR = numBR;

  // ---------- PDF -> linhas ----------
  // Junta os pedaços de texto do PDF em linhas (mesma altura), com a posição x de cada pedaço.
  MF.linhasDePDF = async function (pdfjs, dados) {
    const doc = await pdfjs.getDocument({data: dados, disableFontFace: true, isEvalSupported: false}).promise;
    const out = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const pg = await doc.getPage(p); const tc = await pg.getTextContent();
      const its = tc.items.filter((i) => i.str && i.str.trim()).map((i) => ({s: i.str.trim(), x: i.transform[4], y: i.transform[5], w: i.width || 0}));
      its.sort((a, b) => b.y - a.y || a.x - b.x);
      let cur = []; let cy = null;
      const fecha = () => { if (cur.length) out.push({p, y: cy, its: cur.sort((a, b) => a.x - b.x)}); };
      for (const it of its) { if (cy === null || Math.abs(it.y - cy) > 3) { fecha(); cur = [it]; cy = it.y; } else cur.push(it); }
      fecha();
    }
    return out;
  };
  MF.textoDeLinhas = (ls) => ls.map((l) => l.its.map((i) => i.s).join(' ')).join('\n');

  // ---------- O que é este documento? ----------
  MF.classificar = function (txt) {
    const t = String(txt || '');
    if (/NFC-?e|DANFE|cupom fiscal|documento auxiliar da nota/i.test(t) && /(valor total|total r\$|valor a pagar|qtd\.? total)/i.test(t)) return 'nfce';
    if (/extrato|saldo (inicial|anterior|final)|movimenta[cç][oõ]es|hist[oó]rico/i.test(t) && (t.match(/\d{2}\/\d{2}(\/\d{2,4})?|\d{2} (JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ) \d{4}/gi) || []).length >= 4) return 'extrato';
    if (/comprovante|pix|transfer[eê]ncia|pagamento|valor pago|autentica[cç][aã]o|recebedor|favorecido/i.test(t)) return 'comprovante';
    return 'outro';
  };

  // ---------- Comprovante ----------
  MF.lerComprovante = function (txt) {
    const t = String(txt || '').replace(/\r/g, '');
    const linhas = t.split('\n').map((l) => l.trim()).filter(Boolean);
    const out = {};
    let m = t.match(/(?:valor(?:\s+(?:pago|total|da transfer[eê]ncia|do pagamento|do pix))?|total(?:\s+pago)?)\s*:?\s*R\s?\$?\s*([\d.]{1,9},\d{2})/i);
    if (m) out.valor = numBR(m[1]);
    else { const todos = [...t.matchAll(/R\s?\$\s*([\d.]{1,9},\d{2})/gi)].map((x) => numBR(x[1])).filter((x) => x > 0); if (todos.length) out.valor = Math.max(...todos); }
    m = t.match(/(\d{2})\/(\d{2})\/(\d{4})/) || t.match(/(\d{2})\/(\d{2})\/(\d{2})\b/);
    if (m) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; out.data = y + '-' + m[2] + '-' + m[1]; }
    else { m = t.match(/(\d{1,2})\s*(?:de\s*)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zç]*\.?\s*(?:de\s*)?(\d{4})/i); if (m) out.data = m[3] + '-' + pad(MESES[m[2].toLowerCase()]) + '-' + pad(m[1]); }
    for (let i = 0; i < linhas.length; i++) {
      const l = linhas[i];
      if (/quem recebeu|dados do recebedor|destin|favorecid|recebedor|benefici[aá]rio|^para\b/i.test(l)) {
        const mesma = l.match(/(?:nome|para|favorecido|recebedor|benefici[aá]rio)\s*:?\s+(.{3,})$/i);
        let cand = mesma && !/^(dados|quem|fantasia|social|do recebedor)/i.test(mesma[1]) ? mesma[1] : '';
        for (let j = i + 1; !cand && j < Math.min(i + 4, linhas.length); j++) {
          const c = linhas[j].replace(/^(nome( fantasia)?|raz[aã]o social|para)\s*:?\s*/i, '');
          if (/[a-zà-ú]{3,}/i.test(c) && !/^(para|nome|fantasia)$/i.test(c) && !/cpf|cnpj|institui|banco|ag[eê]ncia|conta|chave|dados/i.test(c)) cand = c;
        }
        if (cand) { out.para = cand.replace(/\s{2,}/g, ' ').slice(0, 60); break; }
      }
    }
    if (/\bpix\b/i.test(t)) out.forma = 'Pix';
    else if (/boleto|c[oó]digo de barras|linha digit[aá]vel/i.test(t)) out.forma = 'Boleto';
    else if (/cr[eé]dito/i.test(t)) out.forma = 'Cartão de crédito';
    else if (/d[eé]bito/i.test(t)) out.forma = 'Cartão de débito';
    if (out.para && /igreja|adventista/i.test(out.para)) out.cat = 'Dízimo e ofertas';
    return out;
  };

  // ---------- Cupom fiscal (NFC-e, impresso da consulta da SEFAZ ou foto) ----------
  MF.lerNFCe = function (ls, txtOpcional) {
    const txt = txtOpcional || MF.textoDeLinhas(ls || []);
    const out = {itens: []};
    const linhas = txt.split('\n').map((l) => l.trim()).filter(Boolean);
    const iNFCe = linhas.findIndex((l) => /^NFC-?e$/i.test(l) || /DANFE/i.test(l));
    for (let i = 0; i < linhas.length; i++) {
      if (/CNPJ/i.test(linhas[i])) { out.cnpj = (linhas[i].match(/\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}/) || [])[0]; const ant = linhas.slice(Math.max(0, i - 3), i).reverse().find((x) => /[A-Z]{3,}/.test(x) && !/NFC|CONSULTA|AMBIENTE|P[ÁA]GINA/i.test(x)); if (ant) out.loja = ant.replace(/\s{2,}/g, ' '); break; }
    }
    if (!out.loja && iNFCe >= 0 && linhas[iNFCe + 1]) out.loja = linhas[iNFCe + 1];
    let m = txt.match(/(?:Data de )?Emiss[aã]o:?\s*(\d{2})\/(\d{2})\/(\d{4})/i) || txt.match(/(\d{2})\/(\d{2})\/(\d{4})\s+\d{2}:\d{2}/);
    if (m) out.data = m[3] + '-' + m[2] + '-' + m[1];
    m = txt.match(/Valor Total R\$\s*:?\s*([\d.]+,\d{2})/i) || txt.match(/TOTAL R\$\s*:?\s*([\d.]+,\d{2})/i); if (m) out.total = numBR(m[1]);
    m = txt.match(/(?:Valor )?Descontos? R\$\s*:?\s*([\d.]+,\d{2})/i); if (m) out.desconto = numBR(m[1]);
    m = txt.match(/Valor a pagar R\$\s*:?\s*([\d.]+,\d{2})/i); out.pago = m ? numBR(m[1]) : (out.total != null ? Math.round((out.total - (out.desconto || 0)) * 100) / 100 : undefined);
    // Itens: linhas com código, descrição, quantidade, unidade, valor unitário e total.
    const UN = /^(KG|UN|N|L|LT|PC|CX|G|ML|PCT|FD|DZ)$/i;
    const L = ls || [];
    const iCab = L.findIndex((l) => l.its.some((i) => /^c[oó]digo$/i.test(i.s)) && l.its.some((i) => /descri/i.test(i.s)));
    if (iCab >= 0) {
      const xDesc = L[iCab].its.find((i) => /descri/i.test(i.s)).x;
      const anc = []; const soltas = [];
      for (const l of L.slice(iCab + 1)) {
        const t = l.its.map((i) => i.s);
        if (/qtd\.? total|valor total/i.test(t.join(' '))) break;
        const iu = t.findIndex((x, k) => k >= 2 && UN.test(x) && /^\d+(,\d+)?$/.test(t[k - 1]));
        if (/^\d{3,14}$/.test(t[0]) && iu > 0 && /^\d{1,3}(\.\d{3})*,\d{2}$/.test(t[t.length - 1])) {
          const u = t[iu].toUpperCase();
          anc.push({p: l.p, y: l.y, partes: t.slice(1, iu - 1).length ? [{y: l.y, s: t.slice(1, iu - 1).join(' ')}] : [], it: {codigo: t[0], qtd: numBR(t[iu - 1]), un: u === 'N' || u === 'UN' ? 'un' : u === 'KG' ? 'kg' : /^(L|LT)$/.test(u) ? 'L' : u.toLowerCase(), vunit: numBR(t[iu + 1]), vtotal: numBR(t[t.length - 1])}});
        } else if (l.its[0].x >= xDesc - 8 && /[A-Za-z0-9]{2,}/.test(t.join(' ')) && !UN.test(t.join(' ')) && !/^(tributo|vl)$/i.test(t.join(' '))) soltas.push({p: l.p, y: l.y, s: t.join(' ')});
      }
      soltas.forEach((so) => { let m2 = null; let d = 1e9; anc.forEach((a) => { if (a.p === so.p && Math.abs(a.y - so.y) < d) { d = Math.abs(a.y - so.y); m2 = a; } }); if (m2 && d < 30) m2.partes.push(so); });
      anc.forEach((a) => out.itens.push(Object.assign({desc: a.partes.sort((x, y) => y.y - x.y).map((x) => x.s).join(' ')}, a.it)));
      const soma = out.itens.reduce((x, i) => x + i.vtotal, 0);
      if (out.total != null && out.desconto && !/Valor a pagar/i.test(txt) && Math.abs(soma - (out.total + out.desconto)) < 0.05) out.pago = out.total;
    }
    if (!out.itens.length && !ls) {
      linhas.forEach((l) => { const it = l.match(/^(\d{3,14})\s+(.+?)\s+(\d+(?:,\d+)?)\s+(KG|UN|N|L|PC)\s+[x×]?\s*(\d+(?:,\d+)?)\s+(\d+,\d{2})$/i); if (it) out.itens.push({codigo: it[1], desc: it[2], qtd: numBR(it[3]), un: it[4].toUpperCase() === 'N' ? 'un' : it[4].toLowerCase(), vunit: numBR(it[5]), vtotal: numBR(it[6])}); });
    }
    return out;
  };

  // ---------- Extrato em PDF ----------
  const DATA_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
  const isoDe = (s) => { const m = String(s).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : null; };
  const limpa = (s) => s.replace(/\s{2,}/g, ' ').replace(/•+/g, '').trim();

  function extratoNubank(ls) {
    const out = []; let data = null; let sinal = 0; let atual = null;
    const reData = /^(\d{2}) (JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ) (\d{4})$/i;
    const fecha = () => { if (atual) { atual.desc = limpa(atual.desc); out.push(atual); atual = null; } };
    ls.forEach((l) => {
      const its = l.its;
      if (its.some((i) => /Tem alguma d[uú]vida|Extrato gerado|Ouvidoria|metropolitanas|dispon[ií]veis em/i.test(i.s))) { fecha(); return; }
      let k = 0;
      const md = its[0] && its[0].s.match(reData);
      if (md && its[0].x < 100) { fecha(); data = md[3] + '-' + pad(MESES[md[2].toLowerCase()]) + '-' + md[1]; k = 1; }
      const resto = its.slice(k);
      if (!resto.length || !data) return;
      if (/^Total de entradas/i.test(resto[0].s)) { fecha(); sinal = 1; return; }
      if (/^Total de sa[ií]das/i.test(resto[0].s)) { fecha(); sinal = -1; return; }
      if (/Saldo (inicial|final|do dia)|Rendimento/i.test(resto[0].s)) { fecha(); return; }
      const ult = resto[resto.length - 1];
      const temValor = ehValor(ult.s) && ult.x > 400;
      if (temValor && resto[0].x < 200 && sinal) {
        fecha();
        atual = {data, valor: sinal * Math.abs(numBR(ult.s)), desc: resto.slice(0, -1).map((i) => i.s).join(' - ')};
      } else if (atual && resto[0].x > 200 && !temValor) { if (atual.desc.length < 90) atual.desc += ' ' + resto.map((i) => i.s).join(' '); }
      else if (atual && resto[0].x < 200 && !temValor) { atual.desc += ' ' + resto.map((i) => i.s).join(' '); }
    });
    fecha();
    return out.map((m) => Object.assign(m, {desc: m.desc.split(/\s+-\s+/).filter((x) => x && !/^[.\d*•-]+$/.test(x)).slice(0, 2).join(' - ').replace(/\s+(via|Open Banking)$/i, '').slice(0, 80)}));
  }

  function extratoColunas(ls) {
    // Procura o cabeçalho com as colunas (Data, Histórico/Descrição, Valor ou Crédito/Débito, Saldo).
    let cab = null;
    for (const l of ls) {
      const nomes = l.its.map((i) => i.s.toLowerCase());
      if (nomes.some((s) => /^data/.test(s)) && nomes.some((s) => /valor|cr[eé]dito|d[eé]bito/.test(s))) { cab = l; break; }
    }
    if (!cab) return [];
    const col = (re) => { const i = cab.its.find((x) => re.test(x.s.toLowerCase())); return i ? i.x + i.w : null; };
    const cCred = col(/cr[eé]dito|entrada/); const cDeb = col(/d[eé]bito|sa[ií]da/); const cSaldo = col(/saldo/); const cValor = col(/^valor/);
    const xDesc = (cab.its.find((x) => /hist[oó]rico|descri|lan[cç]amento/i.test(x.s)) || {x: 100}).x;
    const ancoras = []; let dataAtual = null; const soltas = [];
    const iCab = ls.indexOf(cab);
    ls.slice(iCab + 1).forEach((l) => {
      const its = l.its;
      if (its.some((i) => /^(saldo anterior|saldo do dia|saldo final|total)/i.test(i.s))) return;
      if (its.length && /^data$/i.test(its[0].s)) return;
      const d = its.find((i) => DATA_RE.test(i.s) && i.x < xDesc);
      if (d) dataAtual = isoDe(d.s);
      const vals = its.filter((i) => ehValor(i.s) && i.x + i.w > xDesc + 60);
      // tira a coluna de saldo
      let mov = vals;
      if (cSaldo != null && vals.length) mov = vals.filter((i) => Math.abs(i.x + i.w - cSaldo) > 25 || vals.length === 1 && cValor == null && cCred == null);
      if (cSaldo != null && vals.length >= 2) mov = vals.filter((i) => i !== vals.reduce((a, b) => (Math.abs(b.x + b.w - cSaldo) < Math.abs(a.x + a.w - cSaldo) ? b : a)));
      const textoDesc = its.filter((i) => !vals.includes(i) && !(d && i === d) && i.x >= xDesc - 15 && !/^\d{4,}$/.test(i.s)).map((i) => i.s).join(' ');
      if (mov.length && dataAtual) {
        const v = mov[0]; let valor = numBR(v.s);
        if (/D$/i.test(v.s.trim())) valor = -Math.abs(valor); else if (/C$/i.test(v.s.trim())) valor = Math.abs(valor);
        else if (cCred != null && cDeb != null && !/^-/.test(v.s.trim())) valor = Math.abs(v.x + v.w - cDeb) < Math.abs(v.x + v.w - cCred) ? -Math.abs(valor) : Math.abs(valor);
        ancoras.push({p: l.p, y: l.y, data: dataAtual, valor, partes: textoDesc ? [{y: l.y, s: textoDesc}] : []});
      } else if (textoDesc && !d) soltas.push({p: l.p, y: l.y, s: textoDesc});
    });
    // Cada linha solta de descrição vai para o lançamento mais próximo (na mesma página).
    soltas.forEach((s) => {
      let melhor = null; let dist = 1e9;
      ancoras.forEach((a) => { if (a.p !== s.p) return; const dd = Math.abs(a.y - s.y); if (dd < dist) { dist = dd; melhor = a; } });
      if (melhor && dist < 40) melhor.partes.push(s);
    });
    return ancoras.filter((a) => a.valor && Number.isFinite(a.valor)).map((a) => ({data: a.data, valor: a.valor, desc: limpa(a.partes.sort((x, y) => y.y - x.y).map((x) => x.s).join(' - ').replace(/\b(REM|DES):\s*/g, '').replace(/\s\d{2}\/\d{2}$/g, '')).slice(0, 80) || 'Movimentação'}));
  }

  MF.extratoPDF = function (ls) {
    const txt = MF.textoDeLinhas(ls);
    if (/nubank|Total de entradas/i.test(txt) && /\d{2} (JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ) \d{4}/i.test(txt)) { const r = extratoNubank(ls); if (r.length) return r; }
    return extratoColunas(ls);
  };

  // ---------- Extrato OFX / CSV ----------
  MF.lerOFX = function (txt) {
    const out = [];
    txt.split(/<STMTTRN>/i).slice(1).forEach((b) => {
      const tag = (n) => { const m = b.match(new RegExp('<' + n + '>([^<\\r\\n]*)', 'i')); return m ? m[1].trim() : ''; };
      const d = tag('DTPOSTED'); const v = Number(tag('TRNAMT').replace(',', '.'));
      if (!/^\d{8}/.test(d) || !Number.isFinite(v)) return;
      out.push({data: d.slice(0, 4) + '-' + d.slice(4, 6) + '-' + d.slice(6, 8), valor: v, desc: (tag('MEMO') || tag('NAME') || 'Movimentação').replace(/\s{2,}/g, ' ')});
    });
    return out;
  };
  MF.lerCSV = function (txt) {
    const ls = txt.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
    if (ls.length < 2) return [];
    const sep = (ls[0].match(/;/g) || []).length >= (ls[0].match(/,/g) || []).length ? ';' : ',';
    const cel = (l) => { const r = []; let c = ''; let q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { r.push(c); c = ''; } else c += ch; } r.push(c); return r.map((x) => x.trim()); };
    const rows = ls.map(cel);
    let hi = rows.findIndex((r) => r.some((c) => /data/i.test(c)) && r.some((c) => /valor|quantia|montante|cr[eé]dito|d[eé]bito/i.test(c)));
    if (hi < 0) hi = 0;
    const h = rows[hi].map((c) => c.toLowerCase());
    const iD = h.findIndex((c) => /data/.test(c));
    const iV = h.findIndex((c) => /valor|quantia|montante/.test(c));
    const iT = [/descri/, /hist[oó]rico/, /lan[cç]amento/, /estabelecimento/, /t[ií]tulo/].map((re) => h.findIndex((c) => re.test(c))).find((i) => i >= 0);
    const iCr = h.findIndex((c) => /cr[eé]dito|entrada/.test(c)); const iDb = h.findIndex((c) => /d[eé]bito|sa[ií]da/.test(c));
    const num = (s) => { s = String(s || '').replace(/R\$|\s/g, ''); if (!s) return NaN; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return Number(s); };
    const out = [];
    rows.slice(hi + 1).forEach((r) => {
      const ds = r[iD] || ''; let m = ds.match(/(\d{2})\/(\d{2})\/(\d{4})/); let data = null;
      if (m) data = m[3] + '-' + m[2] + '-' + m[1]; else { m = ds.match(/(\d{4})-(\d{2})-(\d{2})/); if (m) data = m[0]; }
      let v = iV >= 0 ? num(r[iV]) : NaN;
      if (!Number.isFinite(v) && (iCr >= 0 || iDb >= 0)) { const c = num(r[iCr]); const d = num(r[iDb]); v = Number.isFinite(c) && c ? Math.abs(c) : Number.isFinite(d) ? -Math.abs(d) : NaN; }
      if (!data || !Number.isFinite(v) || v === 0) return;
      const desc = (iT != null && iT >= 0 ? r[iT] : r.filter((_, i) => i !== iD && i !== iV).join(' ')) || 'Movimentação';
      if (/^saldo/i.test(desc)) return;
      out.push({data, valor: v, desc: desc.replace(/\s{2,}/g, ' ').slice(0, 80)});
    });
    return out;
  };
  MF.lerExtratoTexto = (txt) => (/<OFX>|<STMTTRN>/i.test(txt) ? MF.lerOFX(txt) : MF.lerCSV(txt));

  // ---------- Conversa do WhatsApp ----------
  // Lê o .txt exportado e devolve, para cada arquivo anexado, a data, a hora e quem mandou.
  MF.lerChatWhats = function (txt) {
    const mapa = {};
    String(txt || '').split(/\r?\n/).forEach((l) => {
      const m = l.match(/^\[?(\d{2})\/(\d{2})\/(\d{2,4})[ ,]+(\d{2}:\d{2})(?::\d{2})?\]?\s*-?\s*([^:]+):\s*\u200e?(.+?)\s*\((?:arquivo anexado|file attached)\)/i);
      if (!m) return;
      const y = m[3].length === 2 ? '20' + m[3] : m[3];
      mapa[m[6].replace(/^\u200e/, '').trim()] = {data: y + '-' + m[2] + '-' + m[1], hora: m[4], quem: m[5].trim()};
    });
    return mapa;
  };

  // Junta cupom e comprovante do mesmo valor (até 2 dias de diferença).
  MF.parear = function (comps, cupons) {
    const dias = (a, b) => Math.abs((new Date(a) - new Date(b)) / 864e5);
    cupons.forEach((c) => {
      const v = c.pago != null ? c.pago : c.total;
      const alvo = comps.find((p) => !p.cupom && p.valor != null && v != null && Math.abs(p.valor - v) < 0.02 && (!p.data || !c.data || dias(p.data, c.data) <= 2));
      if (alvo) { alvo.cupom = c; c.pareado = true; }
    });
  };

  // ---------- Saldo no fim do extrato ----------
  // OFX: <LEDGERBAL>. PDF/CSV: "Saldo final …" ou a coluna de saldo da movimentação mais recente.
  MF.saldoFinal = function (texto) {
    const t = String(texto || '');
    const num = (x) => { const neg = /-/.test(x); const v = Number(x.replace(/[^\d,]/g, '').replace(',', '.')); return neg ? -v : v; };
    const iso = (d) => { const m = d.match(/(\d{2})\/(\d{2})(?:\/(\d{2,4}))?/); if (!m) return ''; let y = m[3] || String(new Date().getFullYear()); if (y.length === 2) y = '20' + y; return y + '-' + m[2] + '-' + m[1]; };
    if (/<CREDITCARDMSGSRS/i.test(t)) return null;
    let m = t.match(/<LEDGERBAL>[\s\S]*?<BALAMT>\s*(-?[\d.,]+)[\s\S]*?(?:<DTASOF>\s*(\d{8}))?/i);
    if (m) { const v = Number(m[1].includes(',') ? m[1].replace(/\./g, '').replace(',', '.') : m[1]); const d = m[2] ? m[2].slice(0, 4) + '-' + m[2].slice(4, 6) + '-' + m[2].slice(6, 8) : ''; if (!Number.isNaN(v)) return {valor: v, data: d}; }
    const DIN = /-?\s?R?\$?\s?-?\d{1,3}(?:\.\d{3})*,\d{2}/g;
    const L = t.split(/\r?\n/);
    // Datas das movimentações (para dizer de quando é o saldo)
    const datadas = []; L.forEach((l, i) => { const d = l.match(/^\s*(\d{2}\/\d{2}(?:\/\d{2,4})?)/); if (d) datadas.push({i, l, d: iso(d[1]), v: l.match(DIN) || []}); });
    const ultData = datadas.reduce((a, x) => (x.d > a ? x.d : a), '');
    for (let i = L.length - 1; i >= 0; i--) {
      const l = L[i];
      let x = l.match(/saldo final(?: do per[ií]odo)?\s*:?\s*(-?\s?R?\$?\s?-?\d{1,3}(?:\.\d{3})*,\d{2})/i);
      if (x) return {valor: num(x[1]), data: ultData};
      if (/saldo inicial.*saldo final/i.test(l) && L[i + 1]) { const vs = L[i + 1].match(DIN); if (vs && vs.length >= 2) return {valor: num(vs[vs.length - 1]), data: ultData}; }
    }
    // Bradesco: linha final "Total crédito débito saldo".
    for (let i = L.length - 1; i >= 0; i--) { if (/^\s*total\b/i.test(L[i])) { const vs = L[i].match(DIN); if (vs && vs.length >= 3) return {valor: num(vs[vs.length - 1]), data: ultData}; break; } }
    // Linhas de movimento com valor + saldo; a data vale até aparecer a próxima (o histórico pode ocupar 2 linhas).
    let cur = ''; const comSaldo = [];
    L.forEach((l, i) => { const d = l.match(/^\s*(\d{2}\/\d{2}(?:\/\d{2,4})?)/); if (d) cur = iso(d[1]); const v = l.match(DIN) || []; if (cur && v.length >= 2 && !/saldo inicial|saldo anterior/i.test(l)) comSaldo.push({i, d: cur, v}); });
    if (comSaldo.length) {
      const desc = comSaldo.length > 1 && comSaldo[0].d > comSaldo[comSaldo.length - 1].d;
      const max = comSaldo.reduce((a, x) => (x.d > a ? x.d : a), '');
      const doDia = comSaldo.filter((x) => x.d === max);
      const alvo = desc ? doDia[0] : doDia[doDia.length - 1];
      return {valor: num(alvo.v[alvo.v.length - 1]), data: max};
    }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
