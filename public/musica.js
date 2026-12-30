// Motor de áudio da roleta. Nesta versão toca só os efeitos; a tabela de faixas está vazia.
// Uso rápido: Musica.efeito('clique');
(() => {
  'use strict';

  const FAIXAS = {};

  // ---------- efeitos: volume de base, quanto a trilha abaixa ([nível, segundos]) e variação de tom ----------
  const EFEITOS = {
    clique: { v: .5, varia: .03 }, tique: { v: .42, varia: .06 }, liga: { v: .55 }, desliga: { v: .5 }, abre: { v: .5 }, fecha: { v: .45 },
    moeda: { v: .55, varia: .03 }, sucesso: { v: .65 }, apaga: { v: .5 }, riscada: { v: .55 }, confete: { v: .5 }, gongo: { v: .7, baixa: [.35, 1.6] },
    arranque: { v: .7, baixa: [.45, 1.2] }, subida: { v: .7, baixa: [.3, 2.2] }, impacto: { v: .9, baixa: [.12, 1.5] }, fanfarra: { v: .8, baixa: [.2, 2.6] },
    rufo: { v: .55, baixa: [.4, 1.8] }, derrota: { v: .7, baixa: [.25, 2.2] }, aplauso: { v: .45, baixa: [.6, 1.6] }, torcida: { v: .5, baixa: [.5, 1.8] }, vaia: { v: .45, baixa: [.5, 1.8] }, salva: { v: .55 }
  };
  const APELIDOS = { tick: 'tique', roll: 'rufo', fanfare: 'fanfarra', click: 'clique', suspense: 'subida', giro: 'arranque', revela: 'impacto' };
  const PRIMEIROS = ['clique', 'tique', 'abre', 'fecha', 'liga', 'desliga', 'arranque', 'subida', 'impacto', 'fanfarra', 'moeda', 'sucesso'];

  // ---------- preferências ----------
  const ler = (k, d) => { try { return JSON.parse(localStorage.getItem('roleta.' + k)) ?? d; } catch { return d; } };
  const guardar = (k, v) => { try { localStorage.setItem('roleta.' + k, JSON.stringify(v)); } catch { /* sem armazenamento, vale só nesta visita */ } };
  const limite = (v, a = 0, b = 1) => Math.min(b, Math.max(a, +v || 0));
  const pref = { mus: ler('mus', true) !== false, som: ler('som', true) !== false, vol: limite(ler('vol', 70) / 100) };
  pref.volfx = limite(ler('volfx', pref.vol * 100) / 100);

  // ---------- eventos ----------
  const ouvintes = {};
  const em = (nome, fn) => { (ouvintes[nome] ??= new Set()).add(fn); return () => ouvintes[nome].delete(fn); };
  const avisa = (nome, v) => ouvintes[nome]?.forEach(fn => { try { fn(v); } catch (e) { console.error(e); } });

  // ---------- estado ----------
  const MAX_FAIXAS = 3;               // faixas decodificadas na memória ao mesmo tempo
  let ac, saida, gMus, gDuque, analisa, gFx;
  let atual = null;                   // faixa escolhida (tocando ou esperando)
  let voz = null;                     // {k, fonte, g, t0, pos0, f}
  const saindo = new Set();           // vozes em fusão de saída
  let pausada = false, posPausa = 0, pedido = 0, espera = 0, carregando = null, dica = null;
  const bufs = new Map();             // k -> {buf, uso}
  const vindo = new Map();            // k -> {p, ctl}
  const bytes = new Map();            // k -> Promise<ArrayBuffer>, baixados antes do primeiro gesto
  const ultPos = new Map();           // k -> {pos, em}: para voltar de uma prévia no mesmo ponto
  const falhas = new Map();           // k -> quantas vezes falhou
  const ordem = () => Object.keys(FAIXAS).filter(existe);
  const existe = k => !!FAIXAS[k] && FAIXAS[k].pronta !== false;
  const ganhoMus = () => pref.vol ** 1.5 * .85, ganhoFx = () => pref.volfx ** 1.2 * .9;

  function cria() {
    if (ac) return ac;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { ac = new C({ latencyHint: 'interactive' }); } catch { try { ac = new C; } catch { return null; } }
    const teto = ac.createDynamicsCompressor(); teto.threshold.value = -4; teto.knee.value = 4; teto.ratio.value = 12; teto.attack.value = .002; teto.release.value = .12;
    saida = ac.createGain(); saida.connect(teto).connect(ac.destination);
    gMus = ac.createGain(); gMus.gain.value = ganhoMus(); gMus.connect(saida);
    gDuque = ac.createGain(); gDuque.connect(gMus);
    analisa = ac.createAnalyser(); analisa.fftSize = 2048; analisa.smoothingTimeConstant = .5; analisa.minDecibels = -85; analisa.maxDecibels = -12; analisa.connect(gDuque);
    gFx = ac.createGain(); gFx.gain.value = ganhoFx(); gFx.connect(saida);
    ac.onstatechange = () => avisa('estado', tocando());
    return ac;
  }

  // ---------- primeiro gesto ----------
  const GESTOS = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
  function acorda() {
    if (!cria()) return solta();
    const pronto = () => { if (ac.state !== 'running') return; solta(); comeca(); };
    if (ac.state === 'running') return pronto();
    ac.resume().then(pronto).catch(() => { /* o próximo gesto tenta de novo */ });
  }
  const solta = () => GESTOS.forEach(g => removeEventListener(g, acorda, true));
  GESTOS.forEach(g => addEventListener(g, acorda, { capture: true, passive: true }));
  let comecou = false, ultTroca = -1e9;
  function comeca() {
    if (comecou) return; comecou = true;
    if (atual && pref.mus && !pausada) toca(atual, { ...dica, ja: true });
    const ocioso = window.requestIdleCallback || (f => setTimeout(f, 400));
    if (pref.som) ocioso(() => PRIMEIROS.reduce((p, n) => p.then(() => carregaFx(n)), Promise.resolve()));
  }

  // ---------- carga ----------
  const baixa = (url, sinal) => fetch(url, { signal: sinal }).then(r => { if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status }); return r.arrayBuffer(); });
  const decodifica = b => new Promise((ok, no) => { const p = ac.decodeAudioData(b, ok, no); p?.then?.(ok, no); });
  function libera() { // mantém no máximo MAX_FAIXAS: saem as menos usadas que não estão soando
    const usadas = new Set([voz?.k, atual, carregando, ...[...saindo].map(v => v.k)]);
    const livres = [...bufs].filter(([k]) => !usadas.has(k)).sort((a, b) => a[1].uso - b[1].uso);
    while (bufs.size > MAX_FAIXAS && livres.length) bufs.delete(livres.shift()[0]);
  }
  function carrega(k) {
    const tem = bufs.get(k); if (tem) { tem.uso = performance.now(); return Promise.resolve(tem.buf); }
    if (vindo.has(k)) return vindo.get(k).p;
    const ctl = new AbortController(), arq = FAIXAS[k].arq;
    const tenta = n => baixa(arq, ctl.signal).catch(e => { if (e.name === 'AbortError' || e.status === 404 || n <= 0) throw e; return new Promise(r => setTimeout(r, 600)).then(() => tenta(n - 1)); });
    const p = (bytes.get(k) || tenta(1)).then(decodifica).then(buf => { bufs.set(k, { buf, uso: performance.now() }); falhas.delete(k); libera(); return buf; })
      .catch(e => { if (e.name !== 'AbortError') { falhas.set(k, (falhas.get(k) || 0) + 1); if (e.status === 404 || falhas.get(k) > 2) { FAIXAS[k].pronta = false; avisa('falha', k); } } throw e; })
      .finally(() => { vindo.delete(k); bytes.delete(k); });
    vindo.set(k, { p, ctl }); return p;
  }
  function prepara(k) { // deixa uma faixa em espera, sem tocar
    if (!existe(k) || navigator.connection?.saveData) return;
    if (ac && ac.state === 'running') carrega(k).catch(() => { });
    else if (!bytes.has(k) && bytes.size < 2) { const p = baixa(FAIXAS[k].arq); p.catch(() => bytes.delete(k)); bytes.set(k, p); }
  }

  // ---------- fusões de igual potência ----------
  function rampa(param, para, seg) {
    const t = ac.currentTime, de = param.value, n = 24, c = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) { const u = i / n * Math.PI / 2; c[i] = para > de ? Math.sqrt(de * de + (para * para - de * de) * Math.sin(u) ** 2) : Math.sqrt(para * para + (de * de - para * para) * Math.cos(u) ** 2); }
    try { param.cancelScheduledValues(0); param.setValueAtTime(de, t); param.setValueCurveAtTime(c, t + .001, Math.max(.02, seg)); } catch { param.cancelScheduledValues(0); param.setValueAtTime(para, t); }
  }
  function tiraVoz(v, seg) {
    if (!v || v.fim) return; v.fim = true; ultPos.set(v.k, { pos: posDe(v), em: performance.now() }); saindo.add(v); rampa(v.g.gain, 0, seg);
    try { v.fonte.stop(ac.currentTime + seg + .05); } catch { /* já parou */ }
    v.fonte.onended = () => { saindo.delete(v); v.fonte.disconnect(); v.g.disconnect(); libera(); };
  }
  function corta(v) { if (v.cortada) return; v.cortada = true; rampa(v.g.gain, 0, .12); try { v.fonte.stop(ac.currentTime + .16); } catch { /* já parou */ } }
  function novaVoz(k, buf, pos, seg) {
    const f = FAIXAS[k], fonte = ac.createBufferSource(), g = ac.createGain(), le = Math.min(f.le, buf.duration - .02), ls = le - (f.le - f.ls);
    fonte.buffer = buf; fonte.loop = true; fonte.loopStart = ls; fonte.loopEnd = le; g.gain.value = 0; fonte.connect(g).connect(analisa);
    pos = limite(pos, 0, le - .05); fonte.start(0, pos); rampa(g.gain, 1, seg); return { k, fonte, g, t0: ac.currentTime, pos0: pos, f, ls, le };
  }
  const posDe = (v, atraso = 0) => { let p = v.pos0 + ac.currentTime - v.t0 - atraso; if (p >= v.le) p = v.ls + (p - v.ls) % (v.le - v.ls); return Math.max(0, p); };
  const tocando = () => !!voz && !pausada && ac?.state === 'running';

  // ---------- tocar ----------
  // motivo: 'foco' (a roda parou nele), 'previa' (mouse parado no pôster), 'disco' (a pessoa escolheu ouvir), 'premio' (revelação)
  function toca(k, o = {}) {
    if (!existe(k)) return Promise.resolve(false);
    const motivo = o.motivo || 'foco', fade = o.fade ?? 1.2;
    if (motivo === 'disco') { if (pausada) poePausa(false); if (!pref.mus) { pref.mus = true; guardar('mus', true); } }
    clearTimeout(espera); const n = ++pedido;
    for (const [q, v] of vindo) if (q !== k && q !== voz?.k) v.ctl.abort(); // quem ficou para trás para de baixar
    if (!pref.mus || pausada || !ac || ac.state !== 'running' || document.hidden) { // guarda o pedido para quando puder soar
      dica = { motivo, fade, do: o.do }; if (atual !== k) { atual = k; posPausa = 0; avisa('troca', k); } if (pref.mus && !pausada) prepara(k); return Promise.resolve(false);
    }
    if (voz && voz.k === k && !voz.fim) { carregando = null; atual = k; if (o.do != null) vai(o.do); return Promise.resolve(true); }
    const recente = performance.now() - ultTroca < 260; // quem clica sem parar só ouve a última
    const demora = o.ja ? 0 : recente ? 180 : motivo === 'foco' ? 160 : motivo === 'previa' ? 90 : 0;
    return new Promise(ok => {
      espera = setTimeout(async () => {
        if (n !== pedido) return ok(false);
        carregando = k; avisa('carrega', k);
        let buf; try { buf = await carrega(k); } catch { if (n === pedido) { carregando = null; avisa('carrega', null); } return ok(false); }
        if (n !== pedido || !pref.mus || pausada || ac.state !== 'running') { if (n === pedido) carregando = null; return ok(false); }
        carregando = null; const u = ultPos.get(k), volta = u && performance.now() - u.em < 90000 && motivo !== 'disco' && motivo !== 'premio';
        const pos = o.do ?? (volta ? u.pos : motivo === 'disco' ? 0 : !voz && motivo === 'foco' ? 0 : Math.max(0, FAIXAS[k].gancho - .05));
        ultTroca = performance.now(); for (const v of saindo) corta(v); // trocas rápidas não empilham
        const velha = voz; voz = novaVoz(k, buf, pos, velha ? fade : Math.min(fade, .6)); tiraVoz(velha, fade); const mudou = atual !== k || !velha; atual = k; libera();
        if (mudou) avisa('troca', k); avisa('carrega', null); avisa('estado', true); if (motivo === 'disco') setTimeout(() => { if (atual === k) prepara(vizinha(1)); }, 2500); ok(true);
      }, demora);
    });
  }
  const vizinha = d => { const l = ordem(); if (!l.length) return null; const i = l.indexOf(atual); return l[(i < 0 ? (d > 0 ? 0 : l.length - 1) : i + d + l.length) % l.length]; };
  const poePausa = v => { pausada = v; try { sessionStorage.setItem('roleta.pausa', v ? '1' : ''); } catch { /* tudo bem */ } };
  try { pausada = sessionStorage.getItem('roleta.pausa') === '1'; } catch { /* tudo bem */ }
  function para(seg) { clearTimeout(espera); pedido++; carregando = null; if (voz) { posPausa = posDe(voz); tiraVoz(voz, seg); voz = null; } avisa('estado', false); }
  function pausa() { if (pausada) return; poePausa(true); if (ac) para(.25); else avisa('estado', false); }
  function segue() {
    poePausa(false); if (!pref.mus) { pref.mus = true; guardar('mus', true); avisa('preferencia', 'mus'); }
    const k = existe(atual) ? atual : ordem()[0]; if (!k || voz) return Promise.resolve(!!voz);
    return toca(k, { do: posPausa || undefined, fade: .35, ja: true, motivo: 'foco' });
  }
  function liga(v) {
    v = !!v; if (v === pref.mus) return; pref.mus = v; guardar('mus', v); avisa('preferencia', 'mus');
    if (v) { poePausa(false); segue(); } else if (ac) para(.4); else avisa('estado', false);
  }
  function vai(seg) { if (!voz) { posPausa = limite(seg, 0, FAIXAS[atual]?.dur || 0); return; } const b = bufs.get(voz.k)?.buf; if (!b) return; const velha = voz; voz = novaVoz(voz.k, b, seg, .06); tiraVoz(velha, .06); ultPos.delete(voz.k); }

  // abaixa a trilha até `nivel` (0 muda, 1 normal) durante `seg` segundos e devolve devagar
  let duques = []; // cada pedido vale até o seu fim; soa sempre o mais baixo dos que estão de pé
  function abaixa(nivel = .3, seg = 1.2) {
    if (!ac) return; const t = ac.currentTime; duques = duques.filter(d => d.fim > t); duques.push({ q: limite(nivel), fim: t + Math.max(.05, +seg || 0) }); duques.sort((a, b) => a.fim - b.fim);
    const p = gDuque.gain, v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, t); p.setTargetAtTime(Math.min(...duques.map(d => d.q)), t, .05);
    duques.forEach((d, i) => { const resto = duques.slice(i + 1); p.setTargetAtTime(resto.length ? Math.min(...resto.map(x => x.q)) : 1, d.fim, .35); });
  }

  // ---------- efeitos ----------
  const fxBuf = new Map(), fxVindo = new Map(), fxUlt = new Map(); let fxVivos = 0;
  const nomeFx = n => APELIDOS[n] || n;
  const inicioDo = b => { const d = b.getChannelData(0), m = Math.min(d.length, b.sampleRate * .12); for (let i = 0; i < m; i++) if (Math.abs(d[i]) > .004) return Math.max(0, i / b.sampleRate - .002); return 0; }; // o mp3 põe silêncio na frente
  function carregaFx(n) {
    if (fxBuf.has(n)) return Promise.resolve(fxBuf.get(n)); if (!ac) return Promise.resolve(null);
    if (!fxVindo.has(n)) fxVindo.set(n, baixa(`sfx/${n}.mp3`).then(decodifica).then(b => { b.inicio = inicioDo(b); fxBuf.set(n, b); return b; }).catch(() => { fxBuf.set(n, null); return null; }).finally(() => fxVindo.delete(n)));
    return fxVindo.get(n);
  }
  // o.vol 0..1, o.tom velocidade (1 = normal), o.em atraso em segundos, o.abaixa false para não mexer na trilha
  function efeito(nome, o = {}) {
    if (!pref.som || document.hidden) return; nome = nomeFx(nome); if (!ac || ac.state === 'closed') return;
    const c = EFEITOS[nome] || { v: .7, baixa: nome.startsWith('a_') ? [.35, 1.6] : null }, quando = ac.currentTime + (+o.em || 0), ult = fxUlt.get(nome) ?? -1;
    if (quando - ult < .028 && quando >= ult || fxVivos > 18) return; fxUlt.set(nome, quando);
    const soa = b => {
      if (!b || ac.state !== 'running' && ac.state !== 'suspended') return; const t = Math.max(ac.currentTime, quando); if (t - quando > .45) return; // som atrasado é pior que nenhum
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = limite((o.tom || 1) * (c.varia ? 1 + (Math.random() * 2 - 1) * c.varia : 1), .25, 4); g.gain.value = c.v * limite(o.vol ?? 1, 0, 2);
      s.connect(g).connect(gFx); s.start(t, b.inicio); fxVivos++; s.onended = () => { fxVivos--; s.disconnect(); g.disconnect(); };
      if (c.baixa && o.abaixa !== false) { const at = Math.max(0, t - ac.currentTime); at > .05 ? setTimeout(() => abaixa(...c.baixa), at * 1000) : abaixa(...c.baixa); }
    };
    const b = fxBuf.get(nome); b !== undefined ? soa(b) : carregaFx(nome).then(soa);
  }

  // ---------- leitura para a imagem ----------
  const nv = { grave: 0, medio: 0, agudo: 0, geral: 0, batida: 0 }, teto = { grave: .35, medio: .35, agudo: .25 }; let quadro = -1, dados, esp = [], espQ = -1, tetoEsp = .5;
  function le() { if (!analisa) return false; dados ??= new Uint8Array(analisa.frequencyBinCount); const t = performance.now(); if (t - quadro < 7) return true; const dt = quadro < 0 ? 16 : Math.min(100, t - quadro); quadro = t; analisa.getByteFrequencyData(dados); le.dt = dt; le.novo = true; return true; }
  const faixaHz = (a, b) => { const h = ac.sampleRate / 2048, i = Math.max(1, Math.floor(a / h)), j = Math.max(i + 1, Math.ceil(b / h)); let s = 0; for (let x = i; x < j; x++) s += dados[x]; return s / (j - i) / 255; };
  // barato: calcula uma vez por quadro e devolve sempre o mesmo objeto
  function nivel() {
    if (!le() || !le.novo) return nv; le.novo = false; const dt = le.dt / 1000, vivo = tocando();
    for (const [n, a, b] of [['grave', 35, 150], ['medio', 150, 2200], ['agudo', 2200, 12000]]) {
      const x = vivo ? faixaHz(a, b) : 0; teto[n] = Math.max(x, teto[n] - dt * .03, .12); const y = limite((x / teto[n]) ** 1.6); nv[n] += (y - nv[n]) * Math.min(1, dt * (y > nv[n] ? 28 : 9));
    }
    nv.geral = nv.grave * .4 + nv.medio * .4 + nv.agudo * .2; let alvo = 0;
    if (vivo && voz) { const b = posDe(voz, ac.outputLatency || ac.baseLatency || 0) * voz.f.bpm / 60, u = b % 1, forte = Math.floor(b) % voz.f.cp === 0 ? 1 : .78; alvo = Math.exp(-u * 4.2) * forte * (.45 + .55 * nv.grave) * Math.min(1, u * 14 + .35); }
    nv.batida += (alvo - nv.batida) * Math.min(1, dt * (alvo > nv.batida ? 45 : 14)); if (nv.batida < .002) nv.batida = 0; return nv;
  }
  // n barras em escala logarítmica, de 45 Hz a 13 kHz, com o agudo compensado
  function espectro(n = 24) {
    if (esp.length !== n) { esp = new Array(n).fill(0); espQ = -1; } if (!le() || espQ === quadro) return esp; const dt = espQ < 0 ? .016 : Math.min(.1, (quadro - espQ) / 1000), vivo = tocando(); espQ = quadro; let maior = 0;
    for (let i = 0; i < n; i++) { const a = 45 * (290 ** (i / n)), b = 45 * (290 ** ((i + 1) / n)); let x = vivo ? Math.max(0, faixaHz(a, b) * (1 + i / n * .7) - .2) : 0; maior = Math.max(maior, x); x = limite(x / tetoEsp) ** 1.35; esp[i] += (x - esp[i]) * Math.min(1, dt * (x > esp[i] ? 30 : 8)); }
    tetoEsp = Math.max(maior, tetoEsp - dt * .15, .2); return esp;
  }

  // ---------- aba escondida ----------
  document.addEventListener('visibilitychange', () => {
    if (!ac || !comecou) return;
    if (document.hidden) { rampa(saida.gain, 0, .12); setTimeout(() => { if (document.hidden) ac.suspend().catch(() => { }); }, 180); }
    else ac.resume().then(() => { rampa(saida.gain, 1, .5); if (!voz && atual && pref.mus && !pausada) toca(atual, { ...dica, ja: true }); }).catch(() => GESTOS.forEach(g => addEventListener(g, acorda, { capture: true, passive: true })));
  });

  window.Musica = {
    faixas: FAIXAS, ordem, existe, em,
    toca, pausa, segue, alterna: () => tocando() || (pref.mus && !pausada && !ac) ? pausa() : segue(), vai, prepara,
    proxima: () => toca(vizinha(1), { motivo: 'disco' }), anterior: () => toca(vizinha(-1), { motivo: 'disco' }), vizinha,
    liga, get ligada() { return pref.mus; }, get atual() { return atual; }, get tocando() { return tocando(); }, get pausada() { return pausada; }, get carregando() { return carregando; },
    get tempo() { return voz ? posDe(voz) : posPausa; }, get duracao() { return FAIXAS[atual]?.dur || 0; },
    volume(v) { if (v == null) return pref.vol; pref.vol = limite(v); guardar('vol', Math.round(pref.vol * 100)); if (ac) gMus.gain.setTargetAtTime(ganhoMus(), ac.currentTime, .04); avisa('volume', pref.vol); return pref.vol; },
    volumeEfeitos(v) { if (v == null) return pref.volfx; pref.volfx = limite(v); guardar('volfx', Math.round(pref.volfx * 100)); if (ac) gFx.gain.setTargetAtTime(ganhoFx(), ac.currentTime, .04); return pref.volfx; },
    ligaEfeitos(v) { pref.som = !!v; guardar('som', pref.som); avisa('preferencia', 'som'); }, get efeitosLigados() { return pref.som; },
    abaixa, efeito, nivel, espectro,
    // só para teste: quantas faixas estão na memória e quantas vozes soam
    _estado: () => ({ ctx: ac?.state || 'nenhum', naMemoria: [...bufs.keys()], vindo: [...vindo.keys()], saindo: saindo.size, voz: voz?.k || null, efeitosVivos: fxVivos })
  };
})();
