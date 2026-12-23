// Meditação do dia: uma por dia, em sequência, recomeçando quando acabam. Setas para ler as outras.
(function () {
  let lista = []; let desloc = 0;
  const INICIO = new Date(2026, 10, 20, 12); // primeira meditação
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const hoje = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
  const indice = () => { const n = lista.length; const dias = Math.round((hoje() - INICIO) / 864e5) + desloc; return ((dias % n) + n) % n; };
  const fmt = (d) => d.toLocaleDateString('pt-BR', {weekday: 'long', day: '2-digit', month: 'long'});

  function desenhar(el) {
    if (!lista.length) { el.hidden = true; return; }
    el.hidden = false;
    const m = lista[indice()];
    const dia = hoje(); dia.setDate(dia.getDate() + desloc);
    const top = mk('div', 'fz-md-top');
    const nav = mk('span', 'fz-md-nav');
    const b1 = mk('button', 'fz-md-b1', '‹'); b1.type = 'button'; b1.setAttribute('aria-label', 'Meditação anterior'); b1.onclick = () => { desloc--; desenhar(el); };
    const b2 = mk('button', 'fz-md-b1', '›'); b2.type = 'button'; b2.setAttribute('aria-label', 'Próxima meditação'); b2.onclick = () => { desloc++; desenhar(el); };
    const rot = mk('span', 'fz-md-k', desloc === 0 ? 'Meditação de hoje' : fmt(dia));
    nav.append(b1, rot, b2);
    if (desloc !== 0) { const h = mk('button', 'fz-md-hoje', 'hoje'); h.type = 'button'; h.onclick = () => { desloc = 0; desenhar(el); }; nav.appendChild(h); }
    top.append(nav, mk('span', 'fz-md-ref', m['Texto bíblico'] || ''));
    const vs = mk('blockquote', 'fz-md-v', '“' + String(m['Versículo-chave'] || '').replace(/^["“]|["”]$/g, '') + '”');
    const det = mk('details', 'fz-md-d');
    det.appendChild(mk('summary', null, 'Ler a meditação'));
    String(m['Meditação'] || '').split(/\n\s*\n/).forEach((p) => det.appendChild(mk('p', null, p.trim())));
    const bloco = (r, t, c) => { if (!t) return; const b = mk('div', 'fz-md-b ' + (c || '')); b.append(mk('div', 'fz-md-bl', r), mk('div', null, t)); det.appendChild(b); };
    bloco('Para aplicar hoje', m['Para aplicar hoje'], 'fz-md-ap');
    bloco('Com Ellen White', m['Com Ellen White']);
    bloco('Oração', m['Oração'], 'fz-md-or');
    el.replaceChildren(top, mk('div', 'fz-md-t', m['Título']), vs, det);
  }
  dash.draw('medit', desenhar);
  fetch('dados/meditacoes.json').then((r) => r.json()).then((d) => { lista = Array.isArray(d) ? d.filter((x) => x['Título']) : []; document.querySelectorAll('[data-draw="medit"]').forEach(desenhar); }).catch(() => {});
})();
