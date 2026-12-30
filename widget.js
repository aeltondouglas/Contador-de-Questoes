// Janelinha flutuante do Contador de Questões.
// Roda em todas as páginas. Fica num Shadow DOM, isolada do CSS da página.
(function () {
  // Evita duplicar a janelinha se o script for injetado de novo na mesma página.
  if (window.__contadorQuestoes) {
    window.__contadorQuestoes.sincronizar();
    return;
  }

  const CHAVE = 'contadorQuestoes';
  const HOST_ID = 'cq-host';
  const LARGURA = 240;

  let estado = { visivel: true, pos: null, registros: [] };
  let host = null;
  let root = null;
  let el = {};
  let fila = Promise.resolve();   // registra uma ação por vez (cliques rápidos)

  // ---------------------------------------------------------------- dados
  function normalizar(e) {
    const b = e && typeof e === 'object' ? e : {};
    return {
      visivel: b.visivel !== false,
      pos: b.pos && Number.isFinite(b.pos.x) && Number.isFinite(b.pos.y) ? { x: b.pos.x, y: b.pos.y } : null,
      registros: Array.isArray(b.registros)
        ? b.registros.filter((r) => r && (r.tipo === 'acerto' || r.tipo === 'erro') && Number.isFinite(r.ts))
        : [],
    };
  }

  function lerEstado() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(CHAVE, (r) => resolve(normalizar(r && r[CHAVE])));
      } catch (e) {
        resolve(normalizar(null));
      }
    });
  }

  function gravarEstado() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.set({ [CHAVE]: estado }, () => resolve());
      } catch (e) {
        resolve();
      }
    });
  }

  function diaISO(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function registrosDeHoje() {
    const hoje = diaISO(Date.now());
    return estado.registros.filter((r) => diaISO(r.ts) === hoje);
  }

  function totais() {
    const hoje = registrosDeHoje();
    const acertos = hoje.filter((r) => r.tipo === 'acerto').length;
    const erros = hoje.filter((r) => r.tipo === 'erro').length;
    const total = acertos + erros;
    return { total, acertos, erros, pct: total ? Math.round((acertos / total) * 100) : 0 };
  }

  // Executa uma alteração do estado, lendo antes o que estiver salvo (várias abas)
  function modificar(fn) {
    fila = fila.then(async () => {
      estado = await lerEstado();
      fn(estado);
      await gravarEstado();
      pintar();
    });
    return fila;
  }

  function acertar() { return modificar((e) => e.registros.push({ ts: Date.now(), tipo: 'acerto' })); }
  function errar() { return modificar((e) => e.registros.push({ ts: Date.now(), tipo: 'erro' })); }

  // Apaga o último registro de HOJE (repetir = apaga o anterior, e assim por diante)
  function corrigir() {
    return modificar((e) => {
      const hoje = diaISO(Date.now());
      for (let i = e.registros.length - 1; i >= 0; i--) {
        if (diaISO(e.registros[i].ts) === hoje) {
          e.registros.splice(i, 1);
          avisar('Último registro apagado');
          return;
        }
      }
      avisar('Nada para corrigir hoje');
    });
  }
  // Zera só os registros de HOJE (os de dias anteriores são mantidos)
  function resetar() {
    return modificar((e) => {
      const hoje = diaISO(Date.now());
      const antes = e.registros.length;
      e.registros = e.registros.filter((r) => diaISO(r.ts) !== hoje);
      avisar(antes ? 'Contagem de hoje zerada' : 'Nada para zerar hoje');
    });
  }
  function fechar() {
    desmontar();
    return modificar((e) => { e.visivel = false; });
  }

  // ------------------------------------------------------------- visual
  const CSS = `
    :host { all: initial; }
    .cq {
      position: fixed; top: 84px; left: 0; width: ${LARGURA}px;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: rgba(255,255,255,.95); background: #1a1a22; border-radius: 16px;
      border: 1px solid rgba(255,255,255,.08);
      box-shadow: 0 18px 40px rgba(0,0,0,.45);
      z-index: 2147483647; user-select: none; -webkit-user-select: none;
      box-sizing: border-box; overflow: hidden;
    }
    * { box-sizing: border-box; }
    .head {
      display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 8px 0 14px;
      border-bottom: 1px solid rgba(255,255,255,.06); cursor: grab; touch-action: none;
    }
    .head:active { cursor: grabbing; }
    .dot { width: 9px; height: 9px; border-radius: 50%; background: #4cd964; flex: none; }
    .titulo { flex: 1; font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .fechar {
      display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px;
      color: rgba(255,255,255,.6); background: none; border: 0; cursor: pointer; padding: 0;
    }
    .fechar:hover { background: #2f2f3b; color: #fff; }
    .corpo { padding: 12px 12px 12px; display: grid; gap: 10px; }
    .hoje { display: flex; align-items: baseline; gap: 8px; }
    .hoje b { font-size: 34px; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
    .hoje span { font-size: 11px; font-weight: 600; color: rgba(255,255,255,.5); letter-spacing: .06em; text-transform: uppercase; }
    .barra { height: 6px; border-radius: 99px; background: #2f2f3b; overflow: hidden; }
    .barra i { display: block; height: 100%; width: 0; background: #4cd964; border-radius: 99px; transition: width .25s ease; }
    .resumo { font-size: 11.5px; color: rgba(255,255,255,.6); text-align: center; min-height: 14px; }
    .botoes { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .btn {
      display: grid; justify-items: center; align-content: center; gap: 2px; height: 66px;
      border: 0; border-radius: 14px; cursor: pointer; color: #0f0f13; font: inherit;
      font-weight: 700; font-size: 13px; padding: 0; transition: transform .08s ease, filter .15s;
    }
    .btn svg { width: 26px; height: 26px; stroke: currentColor; fill: none; stroke-width: 2.8; stroke-linecap: round; }
    .btn:hover { filter: brightness(1.08); }
    .btn:active { transform: translateY(2px); }
    .acerto { background: #4cd964; box-shadow: 0 4px 0 #2e9e45; }
    .erro { background: #ff453a; box-shadow: 0 4px 0 #b52d25; color: #fff; }
    .nums { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; text-align: center; }
    .nums b { display: block; font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; }
    .nums small { font-size: 10px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: rgba(255,255,255,.5); }
    .nums .na b { color: #4cd964; }
    .nums .ne b { color: #ff453a; }
    .corrigir {
      display: flex; align-items: center; justify-content: center; gap: 6px; height: 38px; width: 100%;
      border-radius: 11px; border: 1px solid rgba(255,255,255,.12); background: #24242e; color: rgba(255,255,255,.85);
      font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer;
    }
    .corrigir:hover { background: #2f2f3b; color: #fff; }
    .corrigir:disabled { opacity: .35; cursor: default; }
    .corrigir svg { width: 16px; height: 16px; stroke: currentColor; fill: none; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .aviso {
      position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); white-space: nowrap;
      font-size: 11.5px; padding: 5px 10px; border-radius: 8px; background: #fff; color: #111;
      opacity: 0; transition: opacity .2s; pointer-events: none;
    }
    .aviso.on { opacity: 1; }
	.acoes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  `;

  const ICONES = {
    mais: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    menos: '<svg viewBox="0 0 24 24"><path d="M5 12h14"/></svg>',
    fechar: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    desfazer: '<svg viewBox="0 0 24 24"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>',
	lixo: '<svg viewBox="0 0 24 24"><path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/></svg>',
  };

  function montar() {
    if (host) return;
    host = document.createElement('div');
    host.id = HOST_ID;
    root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `
      <style>${CSS}</style>
      <div class="cq" id="cq" role="dialog" aria-label="Contador de questões">
        <div class="head" id="head">
          <span class="dot"></span>
          <span class="titulo">Questões de hoje</span>
          <button class="fechar" id="fechar" type="button" title="Fechar" aria-label="Fechar">${ICONES.fechar}</button>
        </div>
        <div class="corpo">
          <div class="hoje"><b id="total">0</b><span>questões hoje</span></div>
          <div class="barra"><i id="barra"></i></div>
          <div class="resumo" id="resumo"></div>
          <div class="botoes">
            <button class="btn acerto" id="acerto" type="button" title="Questão acertada">${ICONES.mais}<span>Acerto</span></button>
            <button class="btn erro" id="erro" type="button" title="Questão errada">${ICONES.menos}<span>Erro</span></button>
          </div>
          <div class="nums">
            <div class="na"><b id="nAcertos">0</b><small>acertos</small></div>
            <div class="ne"><b id="nErros">0</b><small>erros</small></div>
          </div>
          <div class="acoes">
            <button class="corrigir" id="corrigir" type="button" title="Apaga o último registro de hoje">${ICONES.desfazer}<span>Correção</span></button>
            <button class="corrigir" id="resetar" type="button" title="Zera a contagem de hoje">${ICONES.lixo}<span>Resetar</span></button>
          </div>
        </div>
        <div class="aviso" id="aviso"></div>
      </div>`;
    document.documentElement.appendChild(host);

    el = {
      cq: root.getElementById('cq'),
      head: root.getElementById('head'),
      total: root.getElementById('total'),
      barra: root.getElementById('barra'),
      resumo: root.getElementById('resumo'),
      nAcertos: root.getElementById('nAcertos'),
      nErros: root.getElementById('nErros'),
      corrigir: root.getElementById('corrigir'),
      aviso: root.getElementById('aviso'),
	  resetar: root.getElementById('resetar'),
    };

    root.getElementById('acerto').addEventListener('click', acertar);
    root.getElementById('erro').addEventListener('click', errar);
    el.corrigir.addEventListener('click', corrigir);
	root.getElementById('resetar').addEventListener('click', resetar);
    root.getElementById('fechar').addEventListener('click', (ev) => { ev.stopPropagation(); fechar(); });
    ligarArraste();

    posicionar();
    pintar();
  }

  function desmontar() {
    if (host) host.remove();
    host = null; root = null; el = {};
  }

  function posicionar() {
    if (!el.cq) return;
    const w = el.cq.offsetWidth || LARGURA;
    const h = el.cq.offsetHeight || 260;
    let x, y;
    if (estado.pos) {
      x = estado.pos.x; y = estado.pos.y;
    } else {
      x = window.innerWidth - w - 20;
      y = 84;
    }
    x = Math.min(Math.max(0, x), Math.max(0, window.innerWidth - w));
    y = Math.min(Math.max(0, y), Math.max(0, window.innerHeight - h));
    el.cq.style.left = `${Math.round(x)}px`;
    el.cq.style.top = `${Math.round(y)}px`;
  }

  function ligarArraste() {
    el.head.addEventListener('pointerdown', (ev) => {
      if (ev.target.closest('.fechar')) return;
      ev.preventDefault();
      const r = el.cq.getBoundingClientRect();
      const dx = ev.clientX - r.left;
      const dy = ev.clientY - r.top;
      el.head.setPointerCapture(ev.pointerId);

      const mover = (e) => {
        const x = Math.min(Math.max(0, e.clientX - dx), Math.max(0, window.innerWidth - r.width));
        const y = Math.min(Math.max(0, e.clientY - dy), Math.max(0, window.innerHeight - r.height));
        el.cq.style.left = `${Math.round(x)}px`;
        el.cq.style.top = `${Math.round(y)}px`;
      };
      const soltar = () => {
        el.head.removeEventListener('pointermove', mover);
        el.head.removeEventListener('pointerup', soltar);
        el.head.removeEventListener('pointercancel', soltar);
        const f = el.cq.getBoundingClientRect();
        const pos = { x: Math.round(f.left), y: Math.round(f.top) };
        modificar((e) => { e.pos = pos; });
      };
      el.head.addEventListener('pointermove', mover);
      el.head.addEventListener('pointerup', soltar);
      el.head.addEventListener('pointercancel', soltar);
    });
  }

  let timerAviso = null;
  function avisar(texto) {
    if (!el.aviso) return;
    el.aviso.textContent = texto;
    el.aviso.classList.add('on');
    clearTimeout(timerAviso);
    timerAviso = setTimeout(() => el.aviso && el.aviso.classList.remove('on'), 1400);
  }

  function pintar() {
    if (!el.cq) return;
    const t = totais();
    el.total.textContent = t.total;
    el.nAcertos.textContent = t.acertos;
    el.nErros.textContent = t.erros;
    el.barra.style.width = `${t.pct}%`;
    el.resumo.textContent = t.total
      ? `${t.pct}% de acerto hoje`
      : 'Nenhuma questão registrada hoje';
    el.corrigir.disabled = t.total === 0;
	el.resetar.disabled = t.total === 0;
  }

  // Aplica o estado salvo: mostra ou oculta e atualiza os números
  async function sincronizar() {
    estado = await lerEstado();
    if (estado.visivel) montar();
    else desmontar();
    pintar();
  }

  // ----------------------------------------------------------- eventos
  try {
    chrome.storage.onChanged.addListener((mudancas, area) => {
      if (area !== 'local' || !mudancas[CHAVE]) return;
      estado = normalizar(mudancas[CHAVE].newValue);
      if (estado.visivel) {
        if (!host) montar();
        else if (estado.pos && el.cq) posicionar();
      } else {
        desmontar();
      }
      pintar();
    });
  } catch (e) { /* contexto da extensão indisponível */ }

  window.addEventListener('resize', () => { if (host) posicionar(); });
  // Atualiza o "hoje" se a página ficar aberta até meia-noite
  setInterval(() => { if (host) pintar(); }, 60000);

  window.__contadorQuestoes = { sincronizar };
  sincronizar();
})();
