// Motor do painel: guarda os dados lidos da planilha, recalcula e redesenha a tela.
window.dash = (function () {
  const loaders = {}; const calcs = {}; const ordemCalc = []; const draws = {}; const cbs = [];
  let dados = {}; let bruto = null;
  let params = {};
  try { params = JSON.parse(localStorage.getItem('pf-params') || '{}') || {}; } catch (e) { params = {}; }
  const guardar = () => { try { localStorage.setItem('pf-params', JSON.stringify(params)); } catch (e) {} };

  function calcular() {
    dados = {};
    Object.keys(loaders).forEach((id) => {
      const r = bruto && bruto[id];
      if (!r) { dados[id] = {status: 'error', error: 'sem dados'}; return; }
      if (r.error) { dados[id] = {status: 'error', error: r.error}; return; }
      try { const res = loaders[id].fn({answer: r}); dados[id] = {status: 'ok', data: res.rows, columns: res.columns}; }
      catch (e) { dados[id] = {status: 'error', error: String(e.message || e)}; }
    });
    ordemCalc.forEach((id) => {
      const c = calcs[id];
      const ins = (c.inputs || []).map((i) => { const d = dados[i]; return d && d.status === 'ok' ? d.data : []; });
      try { dados[id] = {status: 'ok', data: c.fn(...ins) || []}; }
      catch (e) { dados[id] = {status: 'error', error: String(e.message || e)}; console.error(id, e); }
    });
  }
  function desenhar() {
    cbs.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    document.querySelectorAll('[data-draw]').forEach((el) => {
      const f = draws[el.getAttribute('data-draw')];
      if (!f) return;
      try { f(el); } catch (e) { console.error('Erro em ' + el.getAttribute('data-draw'), e); }
    });
  }
  let tempo;
  window.addEventListener('resize', () => { clearTimeout(tempo); tempo = setTimeout(() => { if (bruto) desenhar(); }, 200); });

  return {
    loader: (id, o) => { loaders[id] = o; },
    calc: (id, o) => { calcs[id] = o; ordemCalc.push(id); },
    draw: (nome, f) => { draws[nome] = f; },
    onData: (f) => { cbs.push(f); },
    data: (id) => dados[id] || {status: bruto ? 'error' : 'loading'},
    params: () => params,
    setParams: (p) => { Object.assign(params, p); guardar(); if (bruto) { calcular(); desenhar(); } },
    setLink: () => {},
    carregar: (r) => { bruto = r; calcular(); desenhar(); },
    temDados: () => !!bruto,
  };
})();
