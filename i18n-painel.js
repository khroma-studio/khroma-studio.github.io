// Espanhol para o painel do estúdio. A escolha fica guardada neste telemóvel (localStorage "lang-painel").
// Os textos continuam em português no código; quando a língua é espanhol, este ficheiro traduz o que aparece no ecrã.
// Para acrescentar uma frase: junta uma linha em D (texto exato) ou em P (com {x} para as partes que mudam) no ficheiro i18n-painel-es.js.
(() => {
  let L = 'pt'; try { L = localStorage.getItem('lang-painel') === 'es' ? 'es' : 'pt'; } catch (e) {}
  window.LANG = L;
  document.documentElement.lang = L === 'es' ? 'es-419' : 'pt';
  const setLang = l => { try { localStorage.setItem('lang-painel', l); } catch (e) {} location.reload(); };
  window.setLang = setLang;
  const ES = window.I18N_PAINEL || { D: {}, P: [], MONTHS: {}, SVC: {} };
  const D = ES.D, MONTHS = ES.MONTHS;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const P = ES.P;
  const PR = P.map(([pt, en]) => {
    const names = []; const re = new RegExp('^' + pt.split(/(\{[a-z]\})/).map(p => { const m = p.match(/^\{([a-z])\}$/); if (m) { names.push(m[1]); return '(.+?)'; } return esc(p); }).join('') + '$');
    return { re, names, en };
  });
  PR.sort((a, b) => b.en.length - a.en.length);
  const cache = new Map();
  function tr(s) {
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), a = m[1], t = m[2], z = m[3]; if (!t) return s;
    return a + tr1(t) + z;
  }
  function tr1(t) {
    if (D[t] !== undefined) return D[t];
    if (cache.has(t)) return cache.get(t);
    let out = null;
    for (const p of PR) { const m = t.match(p.re); if (m) { const seen = {}; out = p.en.replace(/\{([a-z])\}/g, (_, k) => { let c = seen[k] = (seen[k] || 0) + 1, idx = -1; for (let i = 0; i < p.names.length; i++) if (p.names[i] === k && --c === 0) { idx = i; break; } const v = m[1 + idx]; return k === 'n' ? v : tr1(v); }); break; } }
    if (out == null) {
      // junta partes separadas por " · " ou " + "
      const parts = t.split(/( · | \+ )/);
      if (parts.length > 1) out = parts.map((x, i) => i % 2 ? x : (x.trim() ? tr(x) : x)).join('');
    }
    if (out == null) {
      // nome dos serviços com tamanho: "Aplicação Unhas de gel M", "Manutenção de gel XL"
      let m;
      if ((m = t.match(/^Aplicação Unhas (?:de )?gel (\w+)$/))) out = (ES.SVC.app) + m[1];
      else if ((m = t.match(/^Manutenção de gel (\w+)$/))) out = (ES.SVC.man) + m[1];
      else if ((m = t.match(/^(\d{1,2}) de (\p{L}+)$/u)) && MONTHS[m[2]]) out = m[1] + ' de ' + MONTHS[m[2]];
    }
    if (out == null && t.startsWith('· ')) out = '· ' + tr1(t.slice(2));
    if (out == null) out = t;
    if (cache.size > 2000) cache.clear(); cache.set(t, out); return out;
  }
  window.i18nAdd = (pt, t) => { if (pt && t) { D[pt.trim()] = t.trim(); cache.clear(); } };
  window.tr = L !== 'pt' ? tr : s => s;
  if (L !== 'pt') {
    const A = window.alert.bind(window), C = window.confirm.bind(window), Pr = window.prompt.bind(window);
    window.alert = m => A(tr(String(m))); window.confirm = m => C(tr(String(m))); window.prompt = (m, d) => Pr(tr(String(m)), d);
  }
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];
  // guarda o original de cada texto para o poder voltar a mostrar
  const origT = new WeakMap(), lastT = new WeakMap();
  function doText(n) {
    const v = n.nodeValue; if (!v || !v.trim()) return;
    if (lastT.get(n) === v) return;                    // já é a nossa tradução
    const e = tr(v); lastT.set(n, e); origT.set(n, v); if (e !== v) n.nodeValue = e;
  }
  const origA = new WeakMap();
  function doAttrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (!v) continue; const o = origA.get(el) || {}; if (o[a] && o[a].t === v) continue; const e = tr(v); o[a] = { t: e }; origA.set(el, o); if (e !== v) el.setAttribute(a, e); }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    if (['SCRIPT', 'STYLE'].includes(root.tagName)) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: n => n.nodeType === 1 && ['SCRIPT', 'STYLE'].includes(n.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function start() {
    // botão PT / EN no topo
    const top = document.querySelector('.top'); if (top) {
      const w = document.createElement('div'); w.className = 'langb'; w.id = 'langB'; w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Língua / Idioma');
      [['pt', 'PT', 'Português'], ['es', 'ES', 'Español']].forEach(([c, t, n]) => {
        const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', c === L);
        b.onclick = () => { if (c !== L) setLang(c); }; w.appendChild(b);
      });
      top.appendChild(w);
    }
    if (L === 'pt') return;
    walk(document.body);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') doText(m.target); else if (m.type === 'attributes') doAttrs(m.target); else m.addedNodes.forEach(walk); } })
      .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
