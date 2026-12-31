
{
// ---------- utilidades ----------
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => v === null || v === '' || v === undefined || !Number.isFinite(+v) ? null : +v;
const nf = n => n == null ? '–' : Number(n).toLocaleString('pt-BR');
const n1 = (n, d = 1) => n == null || isNaN(n) ? '–' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const nota = n => n1(n, n % 1 ? 1 : 0);
const mil = n => n >= 1e6 ? n1(n / 1e6, 2) + ' mi' : n >= 1e3 ? nf(Math.round(n / 1e3)) + ' mil' : nf(n);
const dia = t => t ? new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const diaCurto = t => { const d = new Date(t); return [d.getDate(), d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), d.getFullYear()]; };
const dISO = s => { const [a, m, d] = s.split('-'); return `${d}/${m}/${a}`; };
const tempo = min => { const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h} h${m ? ' ' + m + ' min' : ''}` : `${m} min`; };
const plural = (n, um, varios) => `${nf(n)} ${n === 1 ? um : varios}`;
const maiuscula = t => t ? t[0].toUpperCase() + t.slice(1) : t;
const parado = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rolar = parado ? 'auto' : 'smooth';
const ler = (k, d) => { try { return JSON.parse(localStorage.getItem('roleta.' + k)) ?? d; } catch { return d; } };
const guardar = (k, v) => { try { localStorage.setItem('roleta.' + k, JSON.stringify(v)); } catch { } };
const SIT = { watching: 'Assistindo', done: 'Terminado', dropped: 'Dropado', paused: 'Pausado' };
const ORDEM = ANIMES.map(a => a.k);
const SECOES = [['roleta', 'Roleta'], ['noar', 'No ar'], ['lista', 'Na roleta'], ['mural','Mural'], ['sorteados', 'Já sorteados'], ['trilha', 'OP & ED'], ['raiox', 'Raio-x'], ['resenhas', 'Resenhas'], ['placar', 'Placar']];

// ícones: traço de 2px, pontas redondas, caixa de 24
const TRACO = {
  toca: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  pausa: '<path d="M8 5v14M16 5v14" stroke-width="4"/>',
  prox: '<path d="M5 5v14l10-7z" fill="currentColor"/><path d="M19 5v14"/>',
  ant: '<path d="M19 5v14L9 12z" fill="currentColor"/><path d="M5 5v14"/>',
  som: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M16 9c1.7 1.7 1.7 4.3 0 6M19 6.5c3.2 3.2 3.2 7.8 0 11"/>',
  mudo: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  coracao: '<path d="M12 20S4 15.2 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15.2 12 20 12 20z"/>',
  tira: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8"/>',
  poe: '<circle cx="12" cy="12" r="8.5"/><path d="M8 12h8M12 8v8"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  certo: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  cai: '<path d="M12 4v14M6 12.5l6 6 6-6"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  fora: '<path d="M9 5H5v14h14v-4M13 5h6v6M19 5l-8.5 8.5"/>',
  esq: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  dir: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>'
};
const ico = n => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${TRACO[n]}</svg>`;

// ---------- estado e banco ----------
const D = { animes: new Map, custom: new Map, reviews: new Map, hype: new Map, people: new Map, draws: new Map, reacts: new Map, state: new Map };

let uid='',escreve=false,pronto=false,room=null,naSala=[],session={},lastSnapshot='',serial=0,lastPing=0;
const aviso=t=>{const e=$('aviso');e.firstElementChild.textContent=t||'';e.hidden=!t}
const request=async(url,options)=>{
 const r=await fetch(url,{cache:'no-store',...options})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Conexão indisponível. Tente novamente.')
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'Não foi possível salvar.')
 return data
}
const isAdmin=()=>session.admin===true && escreve
const post=(path,data)=>request('/api/club',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({path,data})})
async function grava(path,data){
 if(!escreve){abreConta();return false}
 try{await post(path,data);await sync();return true}catch(e){toast(e.message);return false}
}
D.audio=new Map;D.tiers=new Map;D.hearts=new Map;D.presence=new Map
async function sync(){
 const turn=++serial, sent=performance.now()
 try{
  const {serverNow,...reply}=await request('/api/club')
  if(turn!==serial)return
  const stamp=JSON.stringify(reply)+Math.floor(Date.now()/60000)
  aviso('')
  if(stamp===lastSnapshot)return
  lastSnapshot=stamp;session=reply;uid=reply.uid
  const prev=D.presence
  for(const k in D)D[k]=new Map
  for(const [path,v] of Object.entries(reply.data)){
   const [c,id]=path.split('/')
   D[c]?.set(id,v)
  }
  escreve=!!uid&&D.people.has(uid)
  modo=reply.wheel.mode
  naSala=[...D.presence].filter(([id,p])=>p.at>Date.now()-65000&&D.people.has(id))
  room=escreve?{grita:()=>grava('presence/'+uid,{wave:true})}:null
  for(const [id,p] of naSala)if(pronto&&id!==uid&&p.wave>Date.now()-8000&&prev.get(id)?.wave!==p.wave){saltaSala();toast(nomeDe(id)+' mandou um oi!')}
  const first=!pronto
  pronto=true
  if(first&&uid&&!escreve&&!$('quem').open)abreEu()
  if(first&&uid&&ler('guestReview',null)){guardar('rasc.'+uid,ler('guestReview',null));guardar('guestReview',null);location.hash='resenhas'}
  if(first&&uid&&ler('backToSongs',false)){guardar('backToSongs',false);location.hash='trilha'}
  if(first&&uid&&ler('openWall',false)){guardar('openWall',false);if(escreve)location.hash='mural'}
  receiveSpin(D.state.get('giro'),serverNow,sent)
  pinta()
 }catch{if(turn===serial)aviso('Conexão interrompida. Tentando reconectar…')}
}
function liga(){
 const tick=async()=>{
  if(document.hidden)return
  if(escreve&&Date.now()-lastPing>25000){lastPing=Date.now();await post('presence/'+uid,{}).catch(()=>{})}
  await sync()
 }
 tick();setInterval(tick,4500);document.addEventListener('visibilitychange',tick)
 let checking=false
 setInterval(async()=>{
  if(!pronto||checking||girando||document.hidden)return
  checking=true
  const sent=performance.now()
  try{
   const {g,serverNow}=await request('/api/club?spin=1',{signal:AbortSignal.timeout(4000)})
   if(g)receiveSpin(g,serverNow,sent)
  }catch{ /* Full sync also receives spins and handles connection errors. */ }
  finally{checking=false}
 },900)
}
const creditName=a=>a.friend||nomeDe(D.custom.get(a.k)?.by)
function credit(a){
 const name=creditName(a)
 return `<span class="credit">${a.friend?`<img alt="" src="friends/${name}.png">`:rosto(D.custom.get(a.k)?.by,26)}<span>Por <b>${esc(name)}</b></span></span>`
}

// ---------- cores dos animes que o grupo coloca ----------
const oklch = (L, C, H) => {
  const h = H * Math.PI / 180, a = C * Math.cos(h), b = C * Math.sin(h);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
  return '#' + rgb.map(x => { x = Math.max(0, Math.min(1, x)); x = x <= .0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - .055; return Math.round(x * 255).toString(16).padStart(2, '0'); }).join('');
};
const paletaDe = k => {
  let h = 7; for (const c of String(k)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const H = h % 12 * 30 + 12, tinta = oklch(.18, .06, H);
  return { fundo: oklch(.3, .09, H), fundo2: oklch(.23, .08, H), sup: oklch(.37, .085, H), cor: oklch(.78, .14, H), luz: oklch(.88, .1, H + 130), tinta, sobreCor: tinta };
};
const mundo = a => `--fundo:${a.p.fundo};--fundo2:${a.p.fundo2};--sup:${a.p.sup};--cor:${a.p.cor};--luz:${a.p.luz};--tinta:${a.p.tinta};--sobre-cor:${a.p.sobreCor}`;

// ---------- modelo ----------
const feitos = new Map;
function deCustom(k, c) {
  const v = feitos.get(k); if (v?.[0] === c) return v[1];
  const p = paletaDe(k), a = { k, t: String(c.t ?? ''), p, c: p.cor, hook: c.hook || '', syn: c.hook || 'Sem sinopse ainda.', eps: num(c.eps) || null, dur: num(c.dur) || 24, yr: num(c.yr) || null, studio: '', gen: [], themes: [], ch: [], ver: [], rel: [], op: [], ed: [], mal: { score: num(c.nota) || null }, al: {}, link: String(c.url || ''), novo: true };
  feitos.set(k, [c, a]); return a;
}
const todos = () => [...ANIMES, ...[...D.custom].map(([k, c]) => deCustom(k, c))];
const A = k => ANIMES.find(a => a.k === k) || (D.custom.has(k) ? deCustom(k, D.custom.get(k)) : undefined);
const est = k => D.animes.get(k) || {};
const eps = k => num(est(k).ep) || 0;
const sorteado = k => !!est(k).st;
const votos = k => { let n = 0; for (const x of D.hype.keys()) if (x.startsWith(k + '~')) n++; return n; };
const votei = k => D.hype.has(k + '~' + uid);
const resDe = k => [...D.reviews].filter(([, r]) => r.k === k);
const mediaG = k => { const r = resDe(k); return r.length ? r.reduce((a, [, x]) => a + (+x.n || 0), 0) / r.length : null; };
const pessoa = id => D.people.get(id) || {};
const nomeDe = id => pessoa(id).nick || (id === uid ? 'Você' : 'Alguém');
const rostoXY = (x, y, s) => `<span class="rosto" style="${+y===18 ? 'background:url(img/trinityseven-'+(+x)+'.png) center 22% / cover;' : ''}--x:${+x};--y:${+y};--s:${s}px"></span>`;
const rosto = (id, s = 36) => { const [x, y] = String(pessoa(id).av || '').split('-').map(Number); let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return rostoXY(isNaN(x) ? h % 5 : x, isNaN(y) ? (h >>> 4) % 14 : y, s); };
const rostoDe = (a, s) => a.extra ? `<img class="rosto" style="--s:${s}px;object-fit:cover" src="img/p_${a.k}.jpg" alt="">` : a.novo ? `<span class="rosto letra" style="${mundo(a)};--s:${s}px">${esc([...a.t][0] || '?')}</span>` : rostoXY(0, a.row, s);
const noPool = () => wheelList().map(x=>A(x.k)).filter(Boolean);
const totalEps = () => todos().reduce((s, a) => s + (a.eps || 0), 0);
const dur = a => a.eps ? a.eps * a.dur : null;

// ---------- letreiros: cada título na fonte dele, quebrado como um logotipo ----------
const LINHAS = {
  trinityseven: ['Trinity', 'Seven'],
  lv1maou: ['Lv1 Maou to', 'One Room', 'Yuusha'], remake: ['Bokutachi', 'no Remake'], dxd: ['High School', 'DxD'], fourseasons: ['Agents of the', 'Four Seasons'], deathparade: ['Death', 'Parade'],
  backstreet: ['Back Street Girls:', 'Gokudolls'], eizouken: ['Eizouken ni wa', 'Te wo Dasu na!'], sakamoto: ['Sakamoto', 'desu ga?'], maoujou: ['Maoujou', 'de Oyasumi'], zetsubou: ['Sayonara', 'Zetsubou Sensei'],
  megane: ['Suki na Ko ga', 'Megane wo Wasureta'], insomnia: ['Kimi wa Houkago', 'Insomnia'], principal: ['Princess', 'Principal'], greatpretender: ['Great', 'Pretender'], oddtaxi: ['Odd', 'Taxi'], fournin: ['4-nin wa', 'Sorezore Uso', 'wo Tsuku']
};
const CHEIO = new Set(['lv1maou', 'remake', 'fourseasons', 'backstreet', 'eizouken', 'insomnia', 'zetsubou', 'megane']); // todas as linhas com a mesma largura
const ALTURA = { backstreet: 1.28, remake: .92, sakamoto: 1.12, megane: 1.1, insomnia: 1.08, dxd: .98, maoujou: .98, greatpretender: 1.04, oddtaxi: 1, lv1maou: 1.25, hinamatsuri: 1.1 };
const regua = document.createElement('canvas').getContext('2d'), ems = new Map;
const largura = (fonte, peso, t) => { const c = fonte + peso + t; if (!ems.has(c)) { regua.font = `${peso} 100px ${fonte}`; ems.set(c, Math.max(.6, regua.measureText(t).width / 100)); } return ems.get(c); };
function quebra(t) {
  const p = String(t).trim().split(/\s+/); if (p.length < 2 || t.length < 12) return [t];
  let melhor = null; for (let i = 1; i < p.length; i++) { const a = p.slice(0, i).join(' '), b = p.slice(i).join(' '), m = Math.max(a.length, b.length); if (!melhor || m < melhor[0]) melhor = [m, a, b]; } return melhor.slice(1);
}
function letreiro(a, tag = 'span') {
  const fonte = a.novo ? `'Zen Kaku Gothic New',sans-serif` : `'${a.fl}','Zen Kaku Gothic New',sans-serif`, peso = a.novo ? 900 : 400;
  const l = a.novo ? quebra(a.t) : LINHAS[a.k] || [a.t], w = l.map(x => largura(fonte, peso, x)), mx = Math.max(...w);
  return `<${tag} class="let${a.novo ? ' let-novo' : ''}" style="font-family:${fonte};--lh:${ALTURA[a.k] || 1.04}">${l.map((x, i) => `<span style="--e:${((CHEIO.has(a.k) ? w[i] : mx) * 1.03).toFixed(2)}">${esc(x)}</span>`).join(' ')}</${tag}>`;
}
const japones = a => a.novo ? '' : `<span class="jc" lang="ja" aria-hidden="true" style="font-family:'${a.fj}','${a.fl}',serif;--n:${[...a.jc].length}">${esc(a.jc)}</span>`;

// ---------- arte ----------
const OLHO = { backstreet: '50% 18%', trinityseven: '50% 40%', deathparade: '40% 50%', dxd: '62% 35%', eizouken: '62% 50%', fourseasons: '52% 40%', insomnia: '24% 50%', lv1maou: '22% 50%', maoujou: '54% 50%', megane: '44% 50%', oddtaxi: '36% 50%', remake: '44% 50%', sakamoto: '78% 35%', hinamatsuri: '40% 50%' };
const banner = (a, pressa) => a.novo ? `<div class="semarte larga" aria-hidden="true"></div>` : `<img class="banner" src="img/b_${a.k}.${a.extra?'jpg':'webp'}" alt="" style="object-position:${OLHO[a.k] || '50% 50%'}"${pressa ? '' : ' loading="lazy"'} decoding="async">`;
const poster = a => a.novo ? `<div class="semarte" aria-hidden="true"><span>${esc(a.t)}</span></div>` : `<img src="img/p_${a.k}.${a.extra?'jpg':'webp'}" alt="" width="900" height="1350" loading="lazy" decoding="async">`;
const boneco = (a, n = 1) => a.novo || a.extra || a.posterOnly ? '' : `<img class="boneco" data-ch="u${a.k}${n}" src="img/u_${a.k}_${n}.webp" alt="" decoding="async">`;

// ---------- som: tudo passa pelo módulo de música, se ele existir ----------
const Mus = window.Musica || null;
const som = (nome, vol = 1, tom = 1, em = 0) => Mus?.efeito?.(nome, { vol, tom, em });
let deck;

// ---------- foco: o anime em foco muda a cor, o e o letreiro do site inteiro ----------
const focos = { premio: null, ficha: null, previa: null, secao: null, palco: null }; // na ordem de quem manda
const VARS = { fundo: '--fundo', fundo2: '--fundo2', sup: '--sup', cor: '--cor', luz: '--luz', tinta: '--tinta', sobreCor: '--sobre-cor' };
let focoK = null, tFoco = 0;
function focaAnime(k, origem = 'palco') {
  const a = A(k); if (!a) return;
  if (k !== focoK) { focoK = k; for (const v in VARS) document.documentElement.style.setProperty(VARS[v], a.p[v]); }
   if (secaoVista === 'trilha') anelDisco();
}
function marcaFoco(origem, k, espera = 250) {
  focos[origem] = k; clearTimeout(tFoco);
  const vai = () => { const o = Object.keys(focos).find(x => focos[x] && A(focos[x])); if (o) focaAnime(focos[o], o); };
  if (espera) tFoco = setTimeout(vai, espera); else vai();
}

// ---------- aviso rápido ----------
// mora dentro da janela aberta (senão fica inerte atrás dela) e volta para a página quando ela fecha
let tT; const elToast = $('toast');
function toast(t, desfaz) {
  const e = elToast; e.textContent = t;
  if (desfaz) { const b = document.createElement('button'); b.textContent = 'Desfazer'; b.onclick = () => { e.hidden = true; desfaz(); }; e.append(b); }
  e.hidden = false; const d = [...document.querySelectorAll('dialog[open]')].pop() || document.body; if (e.parentNode !== d) d.append(e);
  clearTimeout(tT); tT = setTimeout(() => e.hidden = true, desfaz ? 8000 : 4500);
}

// ---------- palco ----------
// substituto mínimo, só para o site andar se o palco.js não carregar
function palcoMinimo() {
  const ouve = {}; let raiz, get, l = [], i = 0;
  const diz = (e, v) => (ouve[e] || []).forEach(f => f(v));
  const poe = k => { p.foco = k; const a = get(k); raiz.innerHTML = a ? `<div class="reserva" style="${mundo(a)}">${poster(a)}</div>` : ''; diz('foco', k); };
  const p = {
    foco: null, girando: false, monta(o) { raiz = o.raiz; get = o.animes; }, fatias(n) { l = n; if (!l.some(x => x.k === p.foco) && l.length) poe(l[0].k); }, foca(k) { poe(k); },
    gira({ k, lista }, { reduzido } = {}) {
      p.girando = true;
      return new Promise(ok => { let n = 0; const passo = () => { if (n++ > (reduzido ? 1 : 22)) { poe(k); p.girando = false; return ok(); } poe(lista[i++ % lista.length].k); setTimeout(passo, 40 + n * 7); }; passo(); });
    },
    em(e, f) { (ouve[e] ??= []).push(f); }
  };
  return p;
}
const Palco = window.Palco || palcoMinimo();
let girando = false, assin = '', modo = 'igual', revelando = false, ultimoGiro = null;
const canSpin = () => escreve && session.canSpin === true;
const wheelList = () => session.wheel?.lista || [];
const chanceFormat = new Intl.NumberFormat('pt-BR', {style:'percent',maximumFractionDigits:2});
const totalWeight = list => list.reduce((sum,x)=>sum+x.w,0);
function chance(k,list=wheelList()) {
  const weight = list.find(x=>x.k===k)?.w || 0;
  return weight ? chanceFormat.format(weight/totalWeight(list)) : '0%';
}
function renderChances() {
  const list = wheelList(), total = totalWeight(list);
  $('oddsInfo').textContent = !total ? 'A roda está vazia.' : modo==='voto'
    ? 'Pelos votos · Cada anime começa com uma fatia e ganha mais uma por voto.'
    : 'Chances iguais · Cada anime tem uma fatia.';
  html('oddsRows',[...list].sort((a,b)=>b.w-a.w).map(({k,w})=>{
    const a=A(k); if(!a)return '';
    return `<li data-ch="${esc(k)}">${rostoDe(a,42)}<div><strong>${esc(a.t)}</strong><small>${plural(w,'fatia','fatias')} de ${total}</small></div><b>${chanceFormat.format(w/total)}</b></li>`;
  }).join(''));
}
let savingMode=false;

const alea = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
const sorteiaUm = l => l[Math.floor(Math.random() * l.length)];
let abriu=false; const primeiroFoco='oddtaxi';

function poeNome(k) {
  const a = A(k); if (!a) { html('nomeFoco', '<p class="let let-novo">A roda está vazia</p>'); html('dadosFoco', ''); return; }
  html('nomeFoco', letreiro(a, 'p'));
  html('dadosFoco', credit(a) + [pronto && `<b class="focusOdds">${chance(k)} de chance</b>`,!a.eps && esc(a.fmt),a.mal.score && `<span><b>${n1(a.mal.score, 2)}</b> no MAL</span>`, a.eps && `<span><b>${a.eps}</b> episódios</span>`, dur(a) && `<span><b>${tempo(dur(a))}</b></span>`].filter(Boolean).join('') + `<button class="lig" data-act="ficha" data-k="${esc(a.k)}">Ver ficha</button>`);
  for (const b of $('faixa').children) b.toggleAttribute('data-foco', b.dataset.k === k);
}

let spinningRequest=false;
async function girar() {
  if (girando) return; const l = noPool(); if (!l.length) return toast('Não sobrou anime na roda. Coloque outro na lista.');
  if (!escreve) return abreConta(girar);
  if (!canSpin() || savingMode) return;
  if (spinningRequest) return
  spinningRequest=true; pinta()
  try{
    const sent=performance.now()
    const {g,serverNow}=await post('state/giro',{mode:modo,from:Palco.foco})
    receiveSpin(g,serverNow,sent)
    await sync()
  }catch(e){toast(e.message);await sync()}finally{spinningRequest=false;pinta()}


}
function receiveSpin(g,serverNow,sent){
  if(!g?.startAt || g.id===ultimoGiro || girando || !Array.isArray(g.lista))return
  const duration=(Palco.puro?.GIRO.dur ?? 7.6)*1000
  const now=performance.now()
  const start=now+(g.startAt-serverNow)-(now-sent)/2
  if(!Number.isFinite(start)||now>=start+duration)return
  // A new recommendation may reach this screen only on the next full sync.
  if(g.lista.some(x=>!A(x.k))||!A(g.k))return
  ultimoGiro=g.id
  anima(g,start,duration)
}
const waitUntil=deadline=>new Promise(resolve=>setTimeout(resolve,Math.max(0,deadline-performance.now())))
async function anima(g,start,duration){
  girando=true
  $('girar').disabled=true
  $('girar').textContent='Boa sorte'
  document.body.classList.add('girando')
  // Keep an open editor intact. The wheel still turns behind it.
  const editing=document.querySelector('dialog[open] form') || document.activeElement?.matches('input:not([type=radio]),textarea,select,[contenteditable=true]')
  if(!editing){
    fechaTudo()
    focos.previa=focos.ficha=null
    vaiPara('roleta')
  }
  await fechaRevela()
  if(g.by!==uid)toast(`${nomeDe(g.by)} girou a roleta`)
  pinta()
  await waitUntil(start)
  Mus?.abaixa?.(.35,7)
  try{
    await Palco.gira(g,{reduzido:parado,start})
    await waitUntil(start+duration)
  }catch(e){console.error(e)}
  girando=false
  assin=''
  document.body.classList.remove('girando')
  $('anuncio').textContent=`Saiu ${A(g.k)?.t || ''}`
  if(editing && (document.querySelector('dialog[open] form') || document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))){
    toast($('anuncio').textContent)
    pinta()
    return
  }
  revelando=true
  await waitUntil(start+duration+350)
  if(ultimoGiro===g.id)premio(g)
}
function premio(g) {
  const a = A(g.k); if (!a) return; revelando = true; marcaFoco('premio', a.k, 0);
  const d = `data-k="${esc(a.k)}" data-g="${esc(g.id)}"`;
  const corpo = `<div class="sv"><p class="sv-h">${esc(a.hook)}</p><p class="sv-d"><span><b>${chance(g.k,g.lista)}</b> de chance${g.fun? " · Só por diversão" : " · Giro oficial"}</span>${[a.mal.score && `<span><b>${n1(a.mal.score, 2)}</b> no MAL</span>`, a.al.avg && `<span><b>${a.al.avg}%</b> no AniList</span>`, a.eps && `<span><b>${a.eps}</b> episódios</span>`, dur(a) && `<span><b>${tempo(dur(a))}</b> no total</span>`].filter(Boolean).join('')}</p><div class="acoes">${g.fun ? (canSpin() && !isAdmin()?`<button class="bt" data-act="again">Girar de novo</button>`:""):isAdmin()?`<button class="bt" data-act="aceita" ${d}>Fechado, vamos ver</button><button class="bt vazado" data-act="recusa" ${d}>Girar de novo</button>`:""}<button class="bt vazado" data-act="ficha" ${d}>Ver ficha</button></div></div>`;
  const fim = () => { if (!revelando) return; revelando = false; if (elToast.parentNode !== document.body) document.body.append(elToast); marcaFoco('premio', null, 0); pinta(); };
  if (Palco.revela) Promise.resolve(Palco.revela(a, { html: corpo, fechar: fim })).then(fim, e => { console.error(e); fim(); });
  else { toast(`Saiu ${a.t}`); fim(); }
  pinta();
}
const fechaRevela = () => Palco.fechaRevela?.();

// ---------- ações ----------
async function situacao(k, st, extra = {}) {
  const antes = D.animes.get(k), a = A(k), e = { ...est(k) }, agora = Date.now(); if (!a) return;
  if (!st) { delete e.st; delete e.sAt; delete e.eAt; delete e.ep; delete e.vistos; }
  else { e.st = st; e.sAt ??= agora; e.by ??= uid; delete e.off; if (st === 'done') { e.ep = a.eps || e.ep || 0; e.eAt = agora; } else if (st === 'dropped') e.eAt = agora; else delete e.eAt; e.ep ??= 0; }
  Object.assign(e, extra); if (!await grava('animes/' + k, e)) return;
  if (st === 'done') { som('fanfare'); som('aplauso', .6, 1, .4); } else if (st === 'dropped') { som('derrota'); som('vaia', .35, 1, .5); } else if (st === 'watching') som('sucesso'); else som('apaga');
  toast(st ? `${a.t}: ${SIT[st].toLowerCase()}` : `${a.t} voltou para a roleta`, () => grava('animes/' + k, antes || null));
}
async function episodio(k, n) {
  const a = A(k), e = est(k), antes = eps(k); n = Math.max(0, a.eps ? Math.min(a.eps, n) : n); if (isAdmin() && a.eps && n === a.eps && e.st === 'watching') return situacao(k, 'done');
  if (await grava('animes/' + k, { ...e, ep: n, epAt: Date.now() })) som(n > antes ? 'moeda' : 'desliga', .7);
}
const fechaTudo = () => document.querySelectorAll('dialog[open]').forEach(d => d.close());
const vaiPara = id => $(id).scrollIntoView({ block: 'start', behavior: rolar });
const atos = {
  again: async b => { if(!canSpin() || isAdmin())return; b.disabled=true; await fechaRevela(); await girar(); },
  odds: () => { renderChances(); $('odds').showModal(); $('odds').scrollTop=0; },
  girar, moderate:showModerator, voteList:()=>vaiPara('lista'), eu: () => escreve ? abreEu() : abreConta(), fecha: b => b.closest('dialog').close(), fechaAviso: () => { $('aviso').hidden = true; },
  menu: () => { $('menu').showModal(); som('abre', .6); }, vai: b => { fechaTudo(); vaiPara(b.dataset.s); },
  ficha: b => abreFicha(b.dataset.k), focaFaixa: b => { if (!girando) Palco.foca(b.dataset.k, { suave: !parado }); },
  naRoda: b => { fechaTudo(); vaiPara('roleta'); Palco.foca(b.dataset.k, { suave: !parado }); },
  aceita: async b => { const g = b.dataset.g, d = D.draws.get(g); if(!escreve)return abreConta(); if(!d||!await grava('draws/'+g,{res:'aceito'}))return; await situacao(b.dataset.k, 'watching', { ep: 0, sAt: Date.now() });  fechaRevela(); visto = b.dataset.k; pinta(); setTimeout(() => vaiPara('noar'), 80); },
  recusa: async b => { const g = b.dataset.g, d = D.draws.get(g); if (!d||!await grava('draws/' + g, { ...d, res: 'recusado' }))return; fechaRevela(); setTimeout(girar, 250); },
  descarta: async b => { const d = D.draws.get(b.dataset.g); if (d) await grava('draws/' + b.dataset.g, { ...d, res: 'recusado' }); },
  st: b => situacao(b.dataset.k, b.dataset.st || null),
  ep: b => episodio(b.dataset.k, +b.dataset.n),
  voto: async b => { const p = b.dataset.k + '~' + uid, t = D.hype.has(p); if (!parado) b.firstElementChild?.animate?.([{ transform: 'scale(1)' }, { transform: `scale(${t ? .7 : 1.45})` }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); if (await grava('hype/' + p, t ? null : { at: Date.now() })) som(t ? 'desliga' : 'moeda', .8); },
  tira: async b => { const k = b.dataset.k, e = est(k); if (await grava('animes/' + k, { ...e, off: !e.off })) som(e.off ? 'liga' : 'desliga'); },
  novo: () => { if (!escreve) return abreConta(atos.novo); preVer(); $('novo').showModal(); som('abre', .6); $('nT').focus(); },
  apagaNovo: async b => { const k = b.dataset.k, c = D.custom.get(k); if (await grava('custom/' + k, null)) { $('ficha').close(); som('apaga'); toast(`${c.t} saiu da lista`, () => grava('custom/' + k, c)); } },
  foco: b => { visto = b.dataset.k; som('clique'); pinta(); if (secaoVista === 'noar') marcaFoco('secao', visto); },
  fSort: b => { fSort = b.dataset.v; som('clique'); pinta(); }, fMet: b => { fMet = b.dataset.v; som('clique'); pinta(); }, fRev: b => { fRev = b.dataset.v; som('clique'); pinta(); },
  anda: b => { const f = $('sortC').querySelector('.diario'); f?.scrollBy({ left: +b.dataset.v * f.clientWidth * .7, behavior: rolar }); },
  resenhar: b => { $('ficha').open && $('ficha').close(); opcoes(); $('rA').value = b.dataset.k; puxaRes(); $('fRes').scrollIntoView({ block: 'start', behavior: rolar }); $('rX').focus({ preventScroll: true }); },
  editaRes: b => atos.resenhar(b),
  apagaRes: async b => { const id = b.dataset.id, r = D.reviews.get(id); if (await grava('reviews/' + id, null)) { som('apaga'); toast('Resenha apagada', () => grava('reviews/' + id, r)); } },
  spoiler: b => { vistos.add(b.dataset.id); pinta(); },
  reage: async b => { const p = b.dataset.id + '~' + uid, v = b.dataset.v, at = D.reacts.get(p); if (await grava('reacts/' + p, at?.v === v ? null : { r: b.dataset.id, v })) som('clique'); },
  sesLimpa: async () => { const s = D.state.get('sessao'); if (await grava('state/sessao', null)) { som('apaga'); toast('Sessão desmarcada', () => grava('state/sessao', s)); } },
  festa: () => { som('torcida', .8); saltaSala(); room?.grita(); },

  somTroca: () => { if (!Mus) return; Mus.ligaEfeitos(!Mus.efeitosLigados); pintaSom(); som('clique'); }
};
const saltaSala = () => { const s = $('sala'); s.classList.remove('salta'); void s.offsetWidth; s.classList.add('salta'); };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (b && !b.disabled) { atos[b.dataset.act]?.(b); return; }
  const d = e.target; if (d.tagName === 'DIALOG') { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }
});
document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => { if (d.contains(elToast)) document.body.append(elToast); if (d.id === 'ficha') { fichaK = null; marcaFoco('ficha', null, 0); pinta(); } }));

// ---------- desenho das seções ----------
// html() só mexe no que mudou: mantém foco do teclado, imagens já carregadas e transições
const cacheH = {}, feita = document.createElement('template');
function html(id, h) { if (cacheH[id] === h) return; cacheH[id] = h; feita.innerHTML = h; const f = document.activeElement; molda($(id), feita.content); if (f !== document.activeElement && f.isConnected) f.focus({ preventScroll: true }); }
function molda(de, para) {
  const marcados = new Map; for (const n of de.children) if (n.dataset.ch) marcados.set(n.dataset.ch, n);
  let atual = de.firstChild;
  for (const n of [...para.childNodes]) {
    const ch = n.dataset?.ch, v = ch ? marcados.get(ch) : atual && !atual.dataset?.ch ? atual : null;
    if (!v || v.nodeName !== n.nodeName) { de.insertBefore(n, atual); continue; }
    if (v === atual) atual = atual.nextSibling; else de.insertBefore(v, atual);
    if (v.nodeType !== 1) { if (v.nodeValue !== n.nodeValue) v.nodeValue = n.nodeValue; continue; }
    for (const { name, value } of n.attributes) if (v.getAttribute(name) !== value) v.setAttribute(name, value);
    for (const { name } of [...v.attributes]) if (!n.hasAttribute(name) && name !== 'open') v.removeAttribute(name);
    molda(v, n);
  }
  while (atual) { const p = atual.nextSibling; atual.remove(); atual = p; }
}
let visto = null, fSort = 'todos', fMet = 'mal', fRev = 'todos', fichaK = null, arK = null, secaoVista = 'roleta'; const vistos = new Set;
const filtro = (act, v, t, on) => `<button data-act="${act}" data-v="${esc(v)}" aria-pressed="${on}">${esc(t)}</button>`;
let ag = 0; const pinta = () => { if (!ag) ag = requestAnimationFrame(() => { ag = 0; pintaJa(); }); };
const situacoes = k => { if(!isAdmin())return ''; const s = est(k).st, dk = `data-k="${esc(k)}"`; return `<div class="sitc" role="group" aria-label="Situação do anime">${[['watching', 'Vendo'], ['paused', 'Pausado'], ['done', 'Terminado'], ['dropped', 'Dropado']].map(([v, t]) => `<button data-act="${s === v ? '' : 'st'}" data-st="${v}" ${dk} aria-pressed="${s === v}">${t}</button>`).join('')}</div>${s ? `<button class="lig" data-act="st" ${dk}>Devolver para a roleta</button>` : ''}`; };
const botaoVoto = (a, texto) => { const v = votos(a.k), meu = votei(a.k); return `<button class="voto${texto ? ' largo' : ''}" data-act="voto" data-k="${esc(a.k)}" aria-pressed="${meu}" aria-label="${meu ? 'Tirar meu voto de' : 'Quero ver'} ${esc(a.t)}, ${plural(v, 'voto', 'votos')}">${ico('coracao')}${texto ? `<span>${meu ? 'Quero ver, votado' : 'Quero ver'}</span>` : ''}${v ? `<b>${v}</b>` : ''}</button>`; };

function pintaJa() {
  const T = todos(), pool = noPool();
  pintaPalco(pool); noar(); listagem(T); sorteados(T); trilha(); raiox(T); resenhas(); placar(T); if (fichaK) fichaHTML(); opcoes(); wall();
}

function pintaPalco(pool) {
  const lista = wheelList(), as = JSON.stringify(lista);
  if (!girando) {
    if (as !== assin) { assin = as; Palco.fatias(lista); if (!pool.some(a => a.k === Palco.foco) || !abriu) { if (pool.length) Palco.foca(pool.some(a => a.k === primeiroFoco) && !abriu ? primeiroFoco : sorteiaUm(pool).k, { suave: false }); else poeNome(null); abriu = pool.length > 0; } }
    if(Palco.foco && pronto)poeNome(Palco.foco);
    html('faixa', lista.map(x => `<button data-ch="${esc(x.k)}" data-act="focaFaixa" data-k="${esc(x.k)}" style="--w:${x.w};--cor:${A(x.k).p.cor}" aria-label="${esc(A(x.k).t)}, ${chance(x.k)} de chance"${x.k === Palco.foco ? ' data-foco' : ''}><i></i></button>`).join(''));
  }
  const admin=isAdmin(), allowed=canSpin()
  document.body.classList.toggle('club-admin',admin)
  const action=$('girar')
  action.disabled=girando || spinningRequest || savingMode || !pronto || (allowed && !pool.length)
  action.dataset.act=allowed?'girar':'voteList'
  if(!girando)action.textContent=!pronto?'…':allowed?'Girar':'Votar'
  const controls=$('mIgual').closest('fieldset')
  controls.hidden=!admin
  controls.disabled=savingMode||girando||spinningRequest
  $('spinHint').hidden=admin
  $('spinHint').textContent=!pronto?'Carregando a sala…':allowed?'Giro por diversão. Toda a sala acompanha.':'Vote nos animes que quer ver.'
  if(!savingMode){ $('mIgual').checked = modo === 'igual'; $('mVoto').checked = modo === 'voto'; }
  $('resumo').textContent=pool.length ? plural(pool.length,'anime','animes')+' · '+(modo==='igual'?'Chances iguais':'Pelos votos') : 'A roda ficou vazia.'
  $('showOdds').disabled=!pronto||girando
  if($('odds').open)renderChances()
  const eu = pessoa(uid); html('bEu', rosto(uid, 36) + `<span>${esc(admin ? 'ADM · '+eu.nick : escreve ? eu.nick || 'Criar perfil' : uid ? 'Criar perfil' : 'Entrar')}</span>`); $('bEu').classList.toggle('fora', !escreve); $('bEu').setAttribute('aria-label', !escreve ? uid ? 'Criar seu perfil' : 'Entrar na sua conta' : eu.nick ? (admin?'Administração · ':'Seu perfil: ') + eu.nick : 'Criar seu perfil');
  html('sala', room && naSala.length ? `<div class="rostos" aria-label="Na sala agora: ${esc(naSala.map(([id]) => nomeDe(id)).join(', '))}">${naSala.slice(0, 8).map(([id]) => `<span data-ch="${esc(id)}" title="${esc(nomeDe(id))}">${rosto(id, 40)}</span>`).join('')}${naSala.length > 8 ? `<b>+${naSala.length - 8}</b>` : ''}</div><button class="lig" data-act="festa">Mandar um oi</button>` : '');
  const ult = [...D.draws].sort((a, b) => b[1].at - a[1].at)[0], pend = ult && ult[1].res === 'pendente' && !sorteado(ult[1].k) && A(ult[1].k) ? ult : null; // só o giro mais recente pede decisão
  html('pend', pend && !girando && !revelando ? `${rostoDe(A(pend[1].k), 52)}<p>Saiu <b>${esc(A(pend[1].k).t)}</b> e a decisão está pendente.</p>${isAdmin()?`<div class="acoes"><button class="bt" data-act="aceita" data-k="${esc(pend[1].k)}" data-g="${esc(pend[0])}">Vamos ver</button><button class="bt vazado" data-act="descarta" data-g="${esc(pend[0])}">Descartar</button></div>`:""}` : '');
}

// ---------- no ar ----------
function noar() {
  const v = todos().filter(a => est(a.k).st === 'watching').sort((a, b) => est(b.k).sAt - est(a.k).sAt), a = v.find(x => x.k === visto) || v[0]; arK = a?.k || null;
  if (!a) {
    const pool = noPool(), top = [...pool].sort((x, y) => votos(y.k) - votos(x.k))[0], n = top ? votos(top.k) : 0;
    html('noarC', `<div class="foradoar"><div class="fa-tx"><h2 id="tNoar">Nada no ar</h2><div><p>${n ? `O mais votado agora é <b>${esc(top.t)}</b>, com ${plural(n, 'voto', 'votos')}. A administração pode escolher esse título ou girar a roleta.` : 'O anime que a administração confirmar aparece aqui, com a contagem de episódios e a próxima sessão.'}</p><div class="acoes"><button class="bt" data-act="vai" data-s="roleta">Ir para a roleta</button>${n && isAdmin() ? `<button class="bt vazado" data-act="st" data-st="watching" data-k="${esc(top.k)}">Começar por ele</button>` : ''}</div></div></div></div>`);
  } else {
    const e = est(a.k), ep = eps(a.k), dk = `data-k="${esc(a.k)}"`, falta = a.eps ? (a.eps - ep) * a.dur : null;
    const trilho = a.eps && a.eps <= 30
      ? `<div class="eps" role="group" aria-label="Último episódio visto">${Array.from({ length: a.eps }, (_, i) => `<button class="${i < ep ? 'v' : i === ep ? 'p' : ''}" data-act="ep" ${dk} data-n="${i + 1 === ep ? i : i + 1}" aria-label="Episódio ${i + 1}${i < ep ? ', visto' : i === ep ? ', próximo' : ''}"><b>${i + 1}</b>${i === ep ? '<span>Próximo</span>' : ''}</button>`).join('')}</div>`
      : `<div class="epl"><i style="transform:scaleX(${a.eps ? ep / a.eps : 0})"></i></div>`;
    html('noarC', `<article class="ar" data-ch="${esc(a.k)}" style="${mundo(a)}"><div class="ar-arte">${banner(a, true)}</div>${boneco(a)}<div class="ar-tx"><div class="ar-cab"><h2 id="tNoar">No ar</h2>${v.length > 1 ? `<div class="filtros">${v.map(x => `<button data-act="foco" data-k="${esc(x.k)}" aria-pressed="${x === a}">${esc(x.t)}</button>`).join('')}</div>` : ''}</div>${letreiro(a, 'h3')}
<p class="ar-ep">${a.eps ? ep ? `${ep} de ${a.eps} vistos, ${tempo(falta)} até o fim` : `${a.eps} episódios, ${tempo(falta)} ao todo` : plural(ep, 'episódio visto', 'episódios vistos')}</p>
<div class="acoes"><button class="bt grande" data-act="ep" ${dk} data-n="${ep + 1}">Vimos o episódio ${ep + 1}</button>${ep && !(a.eps && a.eps <= 30) ? `<button class="bt vazado" data-act="ep" ${dk} data-n="${ep - 1}">Voltar um</button>` : ''}<button class="bt vazado" data-act="resenhar" ${dk}>Escrever resenha</button><button class="bt vazado" data-act="ficha" ${dk}>Ver ficha</button></div>
<div class="ar-sit">${situacoes(a.k)}</div></div>${trilho}<p class="ar-desde">Começou em ${dia(e.sAt)}${e.by && pessoa(e.by).nick ? `, marcado por ${esc(nomeDe(e.by))}` : ''}</p></article>`);
  }
  const s = D.state.get('sessao'); let h = '<p class="ses-q">Sem sessão marcada</p><p>Escolha o dia e a hora e todo mundo vê aqui.</p>';
  if (s?.at) {
    const d = new Date(s.at), f = s.at - Date.now(), q = maiuscula(d.toLocaleString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })), hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const fal = f > 0 ? `Próxima sessão, ${f > 864e5 * 1.5 ? `faltam ${Math.round(f / 864e5)} dias` : f > 36e5 ? `faltam ${Math.round(f / 36e5)} h` : `faltam ${Math.max(1, Math.round(f / 6e4))} min`}` : f > -108e5 ? 'A sessão é agora' : 'Última sessão';
    h = `<p>${fal}</p><p class="ses-q">${q}, ${hora}</p>${s.nota ? `<p class="ses-n">${esc(s.nota)}</p>` : ''}`;
  }
  html('sesC', h); $('sesLimpa').hidden = !s;
  if (document.activeElement !== $('sesQ') && document.activeElement !== $('sesN') && sesV !== (s?.at || 0)) { sesV = s?.at || 0; $('sesQ').value = s?.at ? new Date(s.at - new Date(s.at).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ''; $('sesN').value = s?.nota || ''; }
}
let sesV = 0;

// ---------- catálogo: parede de pôsteres ----------
// escolhe quais ficam com o dobro do tamanho de modo que a parede feche sem buraco; a sobra vira o botão de colocar outro
const paredes = new Map;
function parede(n, cols) {
  const c = n + '/' + cols; if (paredes.has(c)) return paredes.get(c);
  const testa = g => {
    const m = []; let max = 0; const livre = (l, x) => !m[l]?.[x], usa = (l, x) => { (m[l] ??= [])[x] = 1; max = Math.max(max, l + 1); };
    for (let i = 0; i < n; i++) { const t = g.has(i) ? 2 : 1; fora: for (let l = 0; ; l++) for (let x = 0; x + t <= cols; x++) { let ok = true; for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) if (!livre(l + a, x + b)) ok = false; if (ok) { for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) usa(l + a, x + b); break fora; } } }
    let buraco = 0, sobra = 0, junto = true; for (let l = 0; l < max; l++) for (let x = 0; x < cols; x++) if (livre(l, x)) { if (l < max - 1) buraco++; else sobra++; } else if (l === max - 1 && sobra) junto = false;
    return buraco || !junto ? null : sobra || cols;
  };
  const passo = cols === 2 ? 5 : cols === 3 ? 6 : 7; let r = null;
  if (n >= cols * 2) for (let q = Math.max(1, Math.round(n / passo)); q >= 1 && !r; q--) for (let d = 0; d < passo && !r; d++) for (let z = 0; z < 3 && !r; z++) { const g = new Set(Array.from({ length: q }, (_, i) => Math.min(n - 1, i * (passo + z) + (i ? d : 0)))); const s = testa(g); if (s && (s <= Math.max(2, cols - 2) || q === 1)) r = { g, s }; }
  r ??= { g: new Set, s: testa(new Set) || cols }; paredes.set(c, r); return r;
}
let colunas = 6, ordemDe = '', ordemL = new Map;
const contaCols = () => { const w = innerWidth; return w < 600 ? 2 : w < 900 ? 3 : w < 1180 ? 4 : w < 1900 ? 6 : 8; };
function listagem(T) {
  const l = T.filter(a => !sorteado(a.k)), q = $('q').value.trim().toLowerCase(), o = $('ord').value, fora = a => +!!est(a.k).off;
  const F = { voto: (a, b) => votos(b.k) - votos(a.k) || (b.mal.score || 0) - (a.mal.score || 0), mal: (a, b) => (b.mal.score || 0) - (a.mal.score || 0), mem: (a, b) => (b.mal.mem || 0) - (a.mal.mem || 0), curto: (a, b) => (dur(a) || 1e9) - (dur(b) || 1e9), novo: (a, b) => (b.yr || 0) - (a.yr || 0), az: (a, b) => a.t.localeCompare(b.t) };
  const m = l.filter(a => !q || [creditName(a),a.t, a.jp, a.en, a.ro, a.studio, a.dir, ...a.gen, ...a.themes].join(' ').toLowerCase().includes(q)).sort((a, b) => fora(a) - fora(b) || F[o](a, b));
  // enquanto a pessoa mexe na parede a ordem não muda, para o pôster votado não fugir do dedo
  if (ordemDe === o + q && secaoVista === 'lista') m.sort((a, b) => (ordemL.get(a.k) ?? 999) - (ordemL.get(b.k) ?? 999)); ordemDe = o + q; ordemL = new Map(m.map((a, i) => [a.k, i]));
  const h = l.reduce((s, a) => s + (dur(a) || 0), 0); html('listaN', q ? `${plural(m.length, 'anime encontrado', 'animes encontrados')}` : l.length ? `${plural(l.length, 'anime', 'animes')}, ${plural(l.reduce((s, a) => s + (a.eps || 0), 0), 'episódio', 'episódios')}, cerca de ${Math.round(h / 60)} horas para ver tudo` : 'Todos já foram sorteados.');
  colunas = contaCols(); $('listaC').style.setProperty('--cols', colunas); const { g, s } = parede(m.length, colunas);
  html('listaC', m.map((a, i) => {
    const G = g.has(i), off = !!est(a.k).off, dk = `data-k="${esc(a.k)}"`;
    return `<article class="pz${G ? ' gr' : ''}${off ? ' off' : ''}" data-ch="${esc(a.k)}" ${dk} style="${mundo(a)}"><div class="pz-q">${credit(a)}<div class="pz-i">${poster(a)}</div>${a.novo ? '' : `<div class="pz-l" aria-hidden="true">${letreiro(a)}</div>`}<button class="pz-ab" data-act="ficha" ${dk} aria-label="Ver ficha de ${esc(a.t)}"></button></div>
<div class="pz-t"><h3>${esc(a.t)}</h3>${G && a.hook ? `<p class="pz-h">${esc(a.hook)}</p>` : ''}<div class="pz-p"><p>${off ? 'Fora da roda' : [a.mal.score && `<b>${n1(a.mal.score, 2)}</b>`, a.eps && `<span>${a.eps} ep.</span>`, G && dur(a) && `<span>${tempo(dur(a))}</span>`, G && a.yr && `<span>${a.yr}</span>`, G && a.studio && `<span class="lg">${esc(a.studio)}</span>`].filter(Boolean).join('')}</p><button class="tira" data-act="tira" ${dk} aria-pressed="${off}" aria-label="${off ? 'Pôr de volta na roda' : 'Tirar da roda'}: ${esc(a.t)}" title="${off ? 'Pôr de volta na roda' : 'Tirar da roda'}">${ico(off ? 'poe' : 'tira')}</button>${botaoVoto(a, G)}</div></div></article>`;
  }).join('') + (q && !m.length ? '<p class="nada">Nenhum anime da roleta bate com essa busca.</p>' : '') + `<button class="pz-novo" data-ch="+" data-act="novo" style="--vao:${s}">${ico('mais')}<span>Colocar outro anime</span></button>`);
}

// ---------- já sorteados: diário ----------
function sorteados(T) {
  const quando = k => est(k).eAt || est(k).sAt, l = T.filter(a => sorteado(a.k)).sort((a, b) => quando(b.k) - quando(a.k)), q = s => l.filter(a => est(a.k).st === s).length;
  if (fSort !== 'todos' && !q(fSort)) fSort = 'todos';
  html('fSort', l.length ? filtro('fSort', 'todos', `Todos ${l.length}`, fSort === 'todos') + Object.entries(SIT).filter(([s]) => q(s)).map(([s, t]) => filtro('fSort', s, `${t} ${q(s)}`, fSort === s)).join('') : '');
  const m = l.filter(a => fSort === 'todos' || est(a.k).st === fSort), icone = { done: 'certo', dropped: 'cai', paused: 'pausa', watching: 'toca' };
  html('sortC', m.length ? `<div class="diario" tabindex="0" role="region" aria-label="Animes já sorteados, do mais recente ao mais antigo"><ol>${m.map(a => {
    const e = est(a.k), ep = eps(a.k), g = mediaG(a.k), r = resDe(a.k), p = e.st === 'done' ? 1 : a.eps ? Math.min(1, ep / a.eps) : ep ? .5 : 0, [d, mes, ano] = diaCurto(quando(a.k));
    return `<li class="${e.st}" data-ch="${esc(a.k)}" style="${mundo(a)}"><p class="di-d"><b>${d}</b> ${mes} <span>${ano}</span></p><div class="di-m"><i>${ico(icone[e.st] || 'certo')}</i></div><button class="di-p" data-act="ficha" data-k="${esc(a.k)}" aria-label="Ver ficha de ${esc(a.t)}"><span class="di-a">${poster(a)}</span><span class="di-a di-c" style="--v:${(1 - p) * 100}%">${poster(a)}</span>${p > 0 && p < 1 ? `<span class="di-e" style="top:${(1 - p) * 100}%">${ep}${a.eps ? ` de ${a.eps}` : ''}</span>` : ''}</button><p class="di-s">${SIT[e.st] || ''}${e.st === 'dropped' && ep ? ` no ep. ${ep}` : ''}</p><h3>${esc(a.t)}</h3>${g == null ? `<button class="lig" data-act="resenhar" data-k="${esc(a.k)}">Escrever resenha</button>` : `<p class="di-n"><b>${n1(g)}</b><span class="rostos">${r.slice(0, 5).map(([, x]) => rosto(x.by, 30)).join('')}</span></p>`}</li>`;
  }).join('')}</ol></div>${m.length > 3 ? `<div class="setas"><button data-act="anda" data-v="-1" aria-label="Mais recentes">${ico('esq')}</button><button data-act="anda" data-v="1" aria-label="Mais antigos">${ico('dir')}</button></div>` : ''}`
    : `<div class="di-vazio"><div aria-hidden="true">${[3, 8, 12].map(i => `<i style="background:${ANIMES[i].p.cor}"></i>`).join('')}</div><p>${!pronto ? 'Buscando o que o grupo já sorteou…' : 'O diário começa no primeiro anime confirmado. Cada um fica com a data, até onde o grupo foi e a nota.'}</p></div>`);
}

// ---------- trilha ----------
const oficiais = (a, cls = '') => [['Abertura', a.op], ['Encerramento', a.ed]].map(([t, l]) => l?.length ? `<div class="of ${cls}"><h3>${t}</h3>${l.map(m => `<a href="${esc(m.l)}" target="_blank" rel="noopener"><b>${esc(m.t)}</b><span>${esc(m.a)}</span>${ico('fora')}</a>`).join('')}</div>` : '').join('');
const musDe = () => deck?.current()||'oddtaxi'
function trilha(){deck?.render()}

// ---------- disco e botão de som ----------
const raios = new Float32Array(72), anelDisco = () => { const c = A(focoK)?.p; if (c) discoBate(null, c); };
function pintaSom() { const v = !!Mus?.efeitosLigados, b = $('bSom'); b.innerHTML = ico(v ? 'som' : 'mudo'); b.setAttribute('aria-label', 'Efeitos sonoros'); b.setAttribute('aria-pressed', v); b.title = v ? 'Desligar os sons' : 'Ligar os sons'; }
function discoBate(esp, cor) {
  const c = $('discoEsp'), r = Math.min(devicePixelRatio || 1, 2), L = Math.round(c.clientWidth * r); if (!L) return; if (c.width !== L) c.width = c.height = L;
  const x = c.getContext('2d'), R = L * .385, M = L * .5 - R; x.clearRect(0, 0, L, L); x.save(); x.translate(L / 2, L / 2); x.fillStyle = cor.sobreCor; x.globalAlpha = .9;
  for (let i = 0; i < 72; i++) { const j = i < 36 ? i : 71 - i; raios[i] += ((esp?.[j] || 0) - raios[i]) * .35; const h = L * .006 + raios[i] * M * .92; x.save(); x.rotate((i + .5) / 72 * Math.PI * 2 + Math.PI); x.fillRect(-L * .0065, -R - L * .016 - h, L * .013, h); x.restore(); }
  x.restore();
}
document.addEventListener('visibilitychange', anelDisco);

// ---------- raio-x ----------
const MET = {
  mal: { n: 'Nota no MAL', d: 'Média dos usuários do MyAnimeList, de 0 a 10.', v: a => a.mal.score, f: v => n1(v, 2), g: v => n1(v), max: 10, top: 'tem a maior nota no MAL' },
  al: { n: 'Nota no AniList', d: 'Média ponderada do AniList, de 0 a 100%.', v: a => a.al.avg, f: v => v + '%', g: v => v + '%', max: 100, top: 'tem a maior nota no AniList' },
  mem: { n: 'Popularidade', d: 'Quantas contas do MAL têm o anime na lista, seja qual for a situação.', v: a => a.mal.mem, f: mil, g: mil, log: true, top: 'está em mais listas do MAL' },
  fav: { n: 'Favoritos', d: 'Quantas contas do MAL colocaram o anime entre os favoritos.', v: a => a.mal.fav, f: nf, g: mil, log: true, top: 'é o mais favoritado' },
  drop: { n: 'Taxa de drop', d: 'De quem começou a ver no MAL, quantos por cento droparam.', v: a => { const s = a.mal.st; return s && s.d / (s.d + s.c + s.w + s.h) * 100; }, f: v => n1(v) + '%', g: v => n1(v, 0) + '%', top: 'é o mais dropado' },
  hora: { n: 'Tempo total', d: 'Quanto tempo leva para ver tudo, contando abertura e encerramento.', v: dur, f: tempo, g: v => n1(v / 60, 0) + ' h', top: 'é o mais longo' },
  ano: { n: 'Ano', d: 'Ano de estreia no Japão.', v: a => a.yr, f: v => v, g: v => v, so: true, top: 'é o mais recente' },
  voto: { n: 'Votos do grupo', d: 'Quantas pessoas do grupo marcaram “Quero ver”.', v: a => votos(a.k), f: nf, g: nf, top: 'tem mais votos do grupo' },
  grupo: { n: 'Nota do grupo', d: 'Média das resenhas do grupo, de 0 a 10. Só aparece quem já tem resenha.', v: a => mediaG(a.k), f: v => n1(v), g: v => n1(v), max: 10, top: 'tem a maior nota do grupo' }
};
for (const [id, v] of [['eixoY', ler('eixoY', 'mal')], ['eixoX', ler('eixoX', 'mem')]]) { $(id).innerHTML = Object.entries(MET).map(([k, m]) => `<option value="${k}">${m.n}</option>`).join(''); $(id).value = MET[v] ? v : id === 'eixoY' ? 'mal' : 'mem'; $(id).addEventListener('change', () => { guardar(id, $(id).value); som('clique'); pinta(); }); }
function escala(m, vs) {
  let a = Math.min(...vs), b = Math.max(...vs); if (a === b) { a = m.log ? a / 2 : a - 1; b = m.log ? b * 2 : b + 1; }
  if (m.log) { const la = Math.log10(Math.max(1, a)), lb = Math.log10(Math.max(2, b)), p = (lb - la) * .09; const de = la - p, ate = lb + p, marcas = []; for (let e = Math.floor(de); e <= ate; e++) for (const q of [1, 2, 5]) { const v = q * 10 ** e; if (Math.log10(v) >= de && Math.log10(v) <= ate) marcas.push(v); } return { pos: v => (Math.log10(Math.max(1, v)) - de) / (ate - de), marcas }; }
  const p = (b - a) * .09, de = a - p, ate = b + p, bruto = (ate - de) / 5, base = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].map(x => x * base).find(x => x >= bruto) || bruto, marcas = []; for (let v = Math.ceil(de / passo) * passo; v <= ate; v += passo) if (!(v < 0)) marcas.push(+v.toFixed(6)); return { pos: v => (v - de) / (ate - de), marcas: marcas.filter(v => passo >= 1 || m.max || m.log || m !== MET.voto) };
}
function raiox(T) {
  const ky = $('eixoY').value, kx = $('eixoX').value, my = MET[ky], mx = MET[kx], ok = v => v != null && !isNaN(v);
  const pts = T.map(a => [a, mx.v(a), my.v(a)]).filter(x => ok(x[1]) && ok(x[2]));
  if (pts.length < 2) { html('disp', `<p class="nada">Ainda não há dados suficientes para cruzar ${esc(my.n.toLowerCase())} com ${esc(mx.n.toLowerCase())}. Escolha outra medida.</p>`); html('raioF', ''); }
  else {
    const ex = escala(mx, pts.map(x => x[1])), ey = escala(my, pts.map(x => x[2])), maior = i => pts.reduce((a, b) => b[i] > a[i] ? b : a), menor = i => pts.reduce((a, b) => b[i] < a[i] ? b : a), nomes = new Set([maior(1), maior(2), menor(2), menor(1)].map(x => x[0].k));
    // o nome fixo vai para o lado livre; se os dois têm um rosto no caminho, só aparece ao apontar
    const lado = (a, px, py) => { const larg = 5 + a.t.length * 1.15, livre = s => (s > 0 ? px + larg < 100 : px - larg > 0) && !pts.some(([b, x, y]) => { const d = (ex.pos(x) * 100 - px) * s; return b !== a && d > 0 && d < larg + 3 && Math.abs(ey.pos(y) * 100 - py) < 8; }); return livre(1) ? 'dir' : livre(-1) ? 'esq' : ''; };
    html('raioF', ky === kx ? `<b>${esc(maior(2)[0].t)}</b> ${my.top} (${my.f(maior(2)[2])}).` : `<b>${esc(maior(2)[0].t)}</b> ${my.top} (${my.f(maior(2)[2])}) e <b>${esc(maior(1)[0].t)}</b> ${mx.top} (${mx.f(maior(1)[1])}).`);
    html('disp', `<div class="dp-y" aria-hidden="true">${ey.marcas.map(v => `<span style="--p:${(ey.pos(v) * 100).toFixed(2)}">${my.g(v)}</span>`).join('')}</div><div class="dp-c">${ey.marcas.map(v => `<i class="h" style="--p:${(ey.pos(v) * 100).toFixed(2)}"></i>`).join('')}${ex.marcas.map(v => `<i class="v" style="--p:${(ex.pos(v) * 100).toFixed(2)}"></i>`).join('')}${pts.map(([a, x, y]) => { const px = ex.pos(x) * 100, l = lado(a, px, ey.pos(y) * 100); return `<button class="pt${nomes.has(a.k) && l ? ' nm' : ''}${l === 'esq' || (!l && px > 72) ? ' esq' : ''}" data-ch="${esc(a.k)}" data-act="ficha" data-k="${esc(a.k)}" style="--px:${px.toFixed(2)};--py:${(100 - ey.pos(y) * 100).toFixed(2)};--cor:${a.p.cor}" aria-label="${esc(a.t)}: ${esc(my.n)} ${my.f(y)}, ${esc(mx.n)} ${mx.f(x)}"><span class="pt-r">${rostoDe(a, 52)}</span><span class="pt-n"><b>${esc(a.t)}</b><span>${my.f(y)} e ${mx.f(x)}</span></span></button>`; }).join('')}</div><div class="dp-x" aria-hidden="true">${ex.marcas.map(v => `<span style="--p:${(ex.pos(v) * 100).toFixed(2)}">${mx.g(v)}</span>`).join('')}</div><p class="dp-ty">${esc(my.n)}</p><p class="dp-tx">${esc(mx.n)}</p>`);
  }
  html('fMet', Object.entries(MET).filter(([, m]) => !m.so).map(([k, m]) => filtro('fMet', k, m.n, fMet === k)).join('')); const m = MET[fMet]; html('metDesc', esc(m.d));
  const l = T.map(a => [a, m.v(a)]).filter(x => ok(x[1])).sort((a, b) => b[1] - a[1]), M = m.max || Math.max(...l.map(x => x[1]), 1);
  html('barras', l.map(([a, v]) => `<li data-ch="${esc(a.k)}" data-k="${esc(a.k)}"><button data-act="ficha" data-k="${esc(a.k)}">${rostoDe(a, 36)}<span class="ba-t">${esc(a.t)}</span><b>${m.f(v)}</b><span class="ba-b"><i style="transform:scaleX(${(v / M).toFixed(4)})"></i></span></button></li>`).join('') || '<li class="nada">Ainda não há resenhas do grupo para comparar.</li>');
}

// ---------- resenhas ----------
const SUB = [['h', 'História'], ['v', 'Visual'], ['t', 'Trilha e vozes'], ['d', 'Diversão']], REA = { sim: 'Concordo', nao: 'Discordo', riso: 'Ri alto' }, ESTA = { done: 'terminou', watching: 'está vendo', dropped: 'dropou' };
function favoriteImage(a, name, eager) {
  if (!name) return '';
  const i = a?.ch.findIndex(([character]) => character === name) ?? -1;
  if (i < 0) return '';
  const key = a.k + '-' + i;
  const folder = a.k === 'trinityseven' ? 'img/' : 'img/favorites/';
  return `<img data-art="${key}" src="${folder}${key}.png" alt="" decoding="async"${eager ? '' : ' loading="lazy"'}>`;
}

function reviewBanner(a, featured, name) {
  const title = '<span class="re-title" aria-hidden="true">' + esc(a.t) + '</span>';
  const image = favoriteImage(a, name, featured);
  if (!image) return title + (a.novo ? '' : banner(a, featured));
  return title + `<span class="fav-banner" aria-hidden="true">
    <span class="fav-backdrop"><span class="fav-art">${image}</span></span>
    <span class="fav-art fav-wide">${image}</span>
  </span>`;
}

// Keep the title artwork visible even when both image requests fail.
document.addEventListener('error', event => {
  const img = event.target;
  const cover = img.closest?.('.fav-banner');
  if (cover) {
    const a = A(cover.parentElement.dataset.k);
    if (a) cover.outerHTML = banner(a, true);
    else cover.remove();
    return;
  }
  if (img.matches?.('.fav-art img')) {
    const [key, index] = img.dataset.art.split('-');
    const anime = A(key);
    if (anime?.ch[index]) img.parentElement.innerHTML = rostoXY(index, anime.row, 100);
    return;
  }
  if (!img.matches?.('.re-a img.banner')) return;
  const a = A(img.parentElement.dataset.k);
  if (!a || a.novo || img.getAttribute('src').startsWith('img/p_')) img.remove();
  else img.src = 'img/p_' + a.k + (a.extra ? '.jpg' : '.webp');
}, true);

function favoritePortrait(a, name, preview = false) {
  if (!name) return '';
  const image = favoriteImage(a, name, preview);
  if (!image) return preview ? '' : `<span class="fav-label">Favorito<b>${esc(name)}</b></span>`;
  const portrait = `<span class="fav-portrait" aria-hidden="true"><span class="fav-art">${image}</span><span class="fav-heart">${ico('coracao')}</span></span>`;
  if (preview) return portrait;
  return `<span class="fav-pick"><span class="fav-label">Favorito<b>${esc(name)}</b></span>${portrait}</span>`;
}

function previewFavorite() {
  const anime = A($('rA').value);
  html('favPreview', favoritePortrait(anime, $('rF').value, true));
}

function revHTML([id, r], capa, vao = '') {
  const a = A(r.k); if (!a) return ''; const meu = r.by === uid, fechado = r.sp && !vistos.has(id) && !meu, longo = String(r.x || '').length > 260;
  return `<article class="rev${capa ? ' capa' : ''}${longo ? ' longo' : ''}" data-ch="${esc(id)}" style="${mundo(a)}${vao}"><button class="re-a" data-act="ficha" data-k="${esc(a.k)}" aria-label="Ver ficha de ${esc(a.t)}">${reviewBanner(a, capa, r.f)}</button><div class="re-score"><p class="re-n">${nota(+r.n || 0)}</p>${favoritePortrait(a, r.f)}</div><div class="re-q">${rosto(r.by, capa ? 64 : 48)}<p><b>${esc(nomeDe(r.by))}</b><span>${ESTA[r.st] || 'viu'} ${esc(a.t)}</span></p></div>
${fechado ? `<button class="bt vazado" data-act="spoiler" data-id="${esc(id)}">Tem spoiler. Mostrar o texto</button>` : r.x ? `<p class="re-x">${esc(r.x)}</p>` : ''}
<div class="re-s">${SUB.map(([k, t]) => `<div><span>${t}</span><b>${+r.s?.[k] || 0}</b><i><i style="transform:scaleX(${(+r.s?.[k] || 0) / 10})"></i></i></div>`).join('')}</div><p class="re-m">${dia(r.at)}${r.ed ? ', editada' : ''}</p>
<div class="re-r">${Object.entries(REA).map(([v, t]) => { const n = [...D.reacts.values()].filter(x => x.r === id && x.v === v).length; return `<button data-act="reage" data-id="${esc(id)}" data-v="${v}" aria-pressed="${D.reacts.get(id + '~' + uid)?.v === v}">${t}${n ? ` <b>${n}</b>` : ''}</button>`; }).join('')}${meu ? `<button data-act="editaRes" data-k="${esc(r.k)}">Editar</button><button data-act="apagaRes" data-id="${esc(id)}">Apagar</button>` : isAdmin()?`<button class="mod-remove" data-act="moderate" data-kind="review" data-id="${esc(id)}">Remover resenha</button>`:""}</div></article>`;
}
// grade sem buraco: cada fileira fecha a largura; s3 para telas largas, s2 para duas colunas
const gradeRev = l => { const n = l.length; return `<div class="rev-c">${l.map((x, i) => { const s3 = n < 3 ? 6 / n : n % 3 === 1 && i >= n - 4 ? 3 : n % 3 === 2 && i >= n - 2 ? 3 : 2; return revHTML(x, false, `;--s3:${s3};--s2:${n % 2 && i === n - 1 ? 6 : 3}`); }).join('')}</div>`; };
function resenhas() {
  const R = [...D.reviews].filter(x => A(x[1].k)).sort((a, b) => b[1].at - a[1].at), ks = [...new Set(R.map(x => x[1].k))]; if (fRev !== 'todos' && !ks.includes(fRev)) fRev = 'todos';
  html('fRev', ks.length > 1 ? filtro('fRev', 'todos', 'Todas', fRev === 'todos') + ks.map(k => filtro('fRev', k, A(k).t, fRev === k)).join('') : '');
  const l = R.filter(x => fRev === 'todos' || x[1].k === fRev), c = l.find(([, r]) => r.x && !r.sp) || l[0], resto = l.filter(x => x !== c);
  html('revC', c ? revHTML(c, true) + (resto.length ? gradeRev(resto) : '') : `<p class="rev-v">${[...D.animes.values()].some(x => x.st) ? 'Ninguém escreveu ainda. A primeira resenha vira a capa desta página.' : 'Já viu algo da lista? Escreva a primeira resenha do grupo.'}</p>`);
}

// ---------- placar ----------
function placar(T) {
  const q = s => T.filter(a => est(a.k).st === s).length, ne = T.reduce((s, a) => s + eps(a.k), 0), min = T.reduce((s, a) => s + eps(a.k) * a.dur, 0), done = q('done'), drop = q('dropped'), hh = Math.round(min / 60);
  const te = totalEps();
  html('nums', [[te, `episódios somando os ${T.length} animes`], [done, done === 1 ? 'anime terminado' : 'animes terminados'], [drop, drop === 1 ? 'dropado' : 'dropados'], [ne, ne === 1 ? 'episódio visto' : 'episódios vistos'], [hh, hh === 1 ? 'hora na frente da tela' : 'horas na frente da tela']].map(([n, t]) => `<p><b data-n="${n}">${nf(n)}</b><span>${t}</span></p>`).join(''));
  const r = T.map(a => [a, mediaG(a.k)]).filter(x => x[1] != null).sort((a, b) => b[1] - a[1]);
  html('rank', r.length ? `<ol>${r.map(([a, g], i) => { const d = a.mal.score ? g - a.mal.score : null, difere = d == null ? '' : Math.abs(d) < .05 ? 'igual ao MAL' : `${n1(Math.abs(d))} ${d > 0 ? 'acima' : 'abaixo'} do MAL`; return `<li data-ch="${esc(a.k)}" style="${mundo(a)}"><button data-act="ficha" data-k="${esc(a.k)}"><span class="rk-c">${i ? rostoDe(a, 64) : poster(a)}</span><span class="rk-t">${i ? `<b>${esc(a.t)}</b>` : letreiro(a)}<span>${difere}</span></span><b class="rk-n">${n1(g)}</b></button></li>`; }).join('')}</ol>` : '<p class="nada">O ranking começa com a primeira resenha.</p>');
  $('placar').classList.toggle('zerado', !r.length && !D.draws.size && !D.people.size);
  const ids = [...new Set([...D.people.keys(), ...[...D.reviews.values()].map(x => x.by)])];
  html('gente', ids.map(id => { const m = [...D.reviews.values()].filter(x => x.by === id), g = m.length ? m.reduce((s, x) => s + (+x.n || 0), 0) / m.length : null, v = [...D.hype.keys()].filter(x => x.endsWith('~' + id)).length; return [m.length, `<div data-ch="${esc(id)}">${rosto(id, 88)}<p><b>${esc(nomeDe(id))}${id === uid && pessoa(id).nick ? ' (você)' : ''}</b><span>${plural(m.length, 'resenha', 'resenhas')}, ${plural(v, 'voto', 'votos')}</span>${g == null ? '' : `<span>Nota média ${n1(g)}</span>`}</p></div>`]; }).sort((a, b) => b[0] - a[0]).map(x => x[1]).join('') + (pessoa(uid).nick ? '' : `<button class="gente-eu" data-act="eu">${ico('mais')}<span>${ids.length ? 'Entrar na lista' : 'Criar o primeiro perfil'}</span></button>`));
  html('hist', [...D.draws].filter(([, d]) => A(d.k)).sort((a, b) => b[1].at - a[1].at).slice(0, 12).map(([id, d]) => { const a = A(d.k), s = d.res === 'recusado' ? 'Recusado' : d.res === 'pendente' && !sorteado(d.k) ? 'Sem decisão' : 'Aceito'; return `<li data-ch="${esc(id)}" class="${s === 'Aceito' ? '' : 'nao'}">${rostoDe(a, 48)}<p><b>${esc(a.t)}</b><span>${esc(nomeDe(d.by))} girou em ${dia(d.at)}</span></p><span class="hi-r">${s}</span></li>`; }).join('') || '<li class="nada">Nenhum giro ainda.</li>');
}

// ---------- ficha ----------
function abreFicha(k) { if (!A(k)) return; if (revelando) fechaRevela(); fechaTudo(); fichaK = k; fichaHTML(); som('abre', .7); $('ficha').showModal(); $('ficha').scrollTop = 0; focos.previa = null; marcaFoco('ficha', k, 0); }
function fichaHTML() {
  const a = A(fichaK); if (!a) return; const e = est(a.k), m = a.mal, l = a.al, g = mediaG(a.k), dk = `data-k="${esc(a.k)}"`, linha = (t, v) => v ? `<div><dt>${t}</dt><dd>${esc(v)}</dd></div>` : '';
  const S = m.st, ST = S && [['Completaram', S.c], ['Vendo', S.w], ['Planejam ver', S.p], ['Pausaram', S.h], ['Droparam', S.d]], tt = S && ST.reduce((s, x) => s + x[1], 0), dv = m.dist?.reduce((s, x) => s + x, 0), dm = m.dist && Math.max(...m.dist), res = resDe(a.k), seguro = /^https:\/\//.test(a.link || '');
  html('fichaC', `<article class="fc" data-ch="${esc(a.k)}" style="${mundo(a)}"><button class="fech" data-act="fecha" aria-label="Fechar ficha">${ico('x')}</button>
<header class="fc-h"><div class="fc-b">${banner(a, true)}</div>${japones(a)}${boneco(a)}<div class="fc-t"><h2 class="so">${esc(a.t)}</h2><div aria-hidden="true">${letreiro(a, 'div')}</div>${a.jp ? `<p lang="ja">${esc(a.jp)}</p>` : ''}<p class="fc-hook">${esc(a.hook)}</p></div></header>
<div class="fc-g"><p>${credit(a)} ${e.st ? `<b>${SIT[e.st]}</b>${eps(a.k) ? `, ${eps(a.k)}${a.eps ? ' de ' + a.eps : ''} episódios` : ''}${g != null ? `, nota do grupo ${n1(g)}` : ''}` : e.off ? '<b>Fora da roda por enquanto</b>' : `<b>${chance(a.k)} de chance</b>, ${plural(votos(a.k), 'voto', 'votos')}`}</p>
<div class="acoes">${!e.st?botaoVoto(a,true):""}<button class="bt" data-act="resenhar" ${dk}>Escrever resenha</button>${!e.st && !e.off ? `<button class="bt vazado" data-act="naRoda" ${dk}>Mostrar na roda</button>` : ''}${a.novo && D.custom.get(a.k)?.by===uid ? `<button class="bt vazado" data-act="apagaNovo" ${dk}>Apagar da lista</button>` : ''}</div><div class="ar-sit">${situacoes(a.k)}</div></div>
<div class="fc-c"><div class="fc-syn"><p>${esc(a.syn)}</p>${a.extra?`<a class="bt vazado" href="${a.al.url}" target="_blank" rel="noopener">Ver no AniList</a>`:""}${a.warn ? `<p class="fc-w"><b>Fique sabendo</b> ${esc(a.warn)}</p>` : ''}${a.novo && seguro ? `<p><a class="bt vazado" href="${esc(a.link)}" target="_blank" rel="noopener">Abrir a página do anime${ico('fora')}</a></p>` : ''}</div>
<dl class="fatos">${linha('Formato', a.fmt && !a.eps ? a.fmt : a.fmt ? `${a.fmt}, ${a.eps} episódios` : a.eps && `${a.eps} episódios`)}${linha('Tempo total', dur(a) && `${tempo(dur(a))}, com ${a.dur} min por episódio`)}${linha('Exibição', a.from ? `${dISO(a.from)}${a.to ? ' a ' + dISO(a.to) : ''}` : a.yr)}${linha('Estúdio', a.studio)}${linha('Direção', a.dir)}${linha('Autor original', a.author)}${linha('Origem', a.src)}${linha('Classificação no MAL', a.rat)}${linha('Gêneros', a.gen.join(', '))}${linha('Temas', a.themes.join(', '))}${linha('Continua em', a.rel.join('; '))}</dl></div>
${a.novo || a.extra ? '' : `<section class="fc-n"><div class="fc-nt"><a href="${esc(m.url)}" target="_blank" rel="noopener"><b>${n1(m.score, 2)}</b><span>MyAnimeList${ico('fora')}</span></a><p>${nf(m.votes)} avaliações. ${nf(m.rank)}º em nota e ${nf(m.pop)}º em popularidade, com ${mil(m.mem)} membros e ${nf(m.fav)} favoritos.</p></div><div class="fc-nt"><a href="${esc(l.url)}" target="_blank" rel="noopener"><b>${l.avg}%</b><span>AniList${ico('fora')}</span></a><p>Média simples de ${l.mean}%. Está na lista de ${mil(l.pop)} pessoas e tem ${nf(l.fav)} favoritos.${l.best ? ` ${esc(maiuscula(l.best))}.` : ''}</p></div>
<div class="fc-dist"><h3>Como votaram no MAL</h3><ol>${m.dist.map((v, i) => `<li><span>${Math.round(v / dv * 100)}%</span><i style="transform:scaleY(${(v / dm).toFixed(3)})"></i><b>${i + 1}</b></li>`).join('')}</ol></div><div class="fc-st"><h3>O que fizeram com ele no MAL</h3>${ST.map(([t, v]) => `<p><span>${t}</span><b>${n1(v / tt * 100)}%</b><i><i style="transform:scaleX(${(v / tt).toFixed(4)})"></i></i></p>`).join('')}</div></section>
<section class="fc-e"><h3>Personagens</h3><ul>${a.ch.map(([n, p, va, fv], i) => `<li>${rostoXY(i, a.row, 240)}<b>${esc(n)}</b><span>${esc(p)}${va ? `, voz de ${esc(va)}` : ''}</span><span>${plural(fv, 'favorito', 'favoritos')}</span></li>`).join('')}</ul></section>
<section class="fc-m">${boneco(a, 2)}<div><h3>Músicas oficiais</h3><div class="ofs">${oficiais(a)}</div></div><div><h3>${a.posterOnly?"Classificação":"Onde ver"}</h3><div class="acoes">${a.yt ? `<a class="bt" href="https://www.youtube.com/watch?v=${esc(a.yt)}" target="_blank" rel="noopener">Ver o trailer${ico('fora')}</a>` : ''}${a.ver.map(([n, u]) => `<a class="bt vazado" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}${ico('fora')}</a>`).join('')}</div><p>${a.posterOnly ? esc(a.rat) : a.ver.length ? 'Os serviços vêm do AniList e podem variar no Brasil.' : 'O AniList não lista nenhum streaming oficial para ele.'}</p></div></section>`}
${res.length ? `<section class="fc-r"><h3>Resenhas do grupo</h3>${gradeRev(res)}</section>` : ''}</article>`);
}

// ---------- formulários ----------
function opcoes() {
  const T = todos(), o = l => l.map(a => `<option value="${esc(a.k)}">${esc(a.t)}</option>`).join('');
  const pos = (id, h) => { const s = $(id); if (document.activeElement === s || s._h === h) return; const v = s.value; s._h = h; s.innerHTML = h; if ([...s.options].some(x => x.value === v)) s.value = v; };
  const sv = T.slice().sort((a, b) => est(b.k).sAt - est(a.k).sAt); pos('mkA', o(T.filter(a => !sorteado(a.k)))); pos('rA', o(sv)); $('rOk').disabled = !sv.length; $('fMarcar').hidden = !isAdmin() || !T.some(a => !sorteado(a.k)); $('fRes').classList.toggle('fechado', !sv.length);
  const ja = D.reviews.has($('rA').value + '~' + uid); $('resTit').textContent = !sv.length ? 'Sorteie um anime para liberar as resenhas' : ja ? 'Editar a sua' : 'Escrever a sua'; $('rOk').textContent = ja ? 'Salvar mudanças' : 'Publicar resenha'; favs(); previewFavorite();
  if (pronto && !rascOk && sv.length) { rascOk = true; poeRas(ler('rasc.'+uid, null)); }
}
let rascOk = false;
const favs = () => { const a = A($('rA').value), h = '<option value="">Nenhum</option>' + (a?.ch || []).map(c => `<option>${esc(c[0])}</option>`).join(''), s = $('rF'); if (s._h !== h) { const v = s.value; s._h = h; s.innerHTML = h; if ([...s.options].some(x => x.value === v)) s.value = v; } };
const CAMPOS = ['rA', 'rS', 'rN', 'rH', 'rV', 'rT', 'rD', 'rF', 'rX'];
const enche = i => i.style.setProperty('--v', (i.value - i.min) / (i.max - i.min) * 100 + '%');
const saidas = () => { previewFavorite(); $('rNo').textContent = nota(+$('rN').value); for (const k of 'HVTD') $(`r${k}o`).textContent = $('r' + k).value; document.querySelectorAll('#fRes [type=range]').forEach(enche); };
const pegaRas = () => ({ ...Object.fromEntries(CAMPOS.map(i => [i, $(i).value])), rP: $('rP').checked });
function poeRas(r) { if (!r) return puxaRes(); if (![...$('rA').options].some(o => o.value === r.rA)) return puxaRes(); $('rA').value = r.rA; favs(); for (const i of CAMPOS) if (r[i] != null) $(i).value = r[i]; $('rP').checked = !!r.rP; saidas(); }
function puxaRes() { const k = $('rA').value, r = D.reviews.get(k + '~' + uid), s = est(k).st; favs(); $('rS').value = r?.st || (s === 'paused' ? 'watching' : s) || 'done'; $('rN').value = r?.n ?? 8; for (const [c, i] of [['h', 'rH'], ['v', 'rV'], ['t', 'rT'], ['d', 'rD']]) $(i).value = r?.s?.[c] ?? 8; $('rF').value = r?.f || ''; $('rX').value = r?.x || ''; $('rP').checked = !!r?.sp; saidas(); guardar('rasc.'+uid, null); opcoes(); }
$('rA').addEventListener('change', () => { $('rA').blur(); puxaRes(); });
$('fRes').addEventListener('input', e => { saidas(); if (e.target.id !== 'rA') { guardar('rasc.'+uid, pegaRas()); } });
$('fRes').addEventListener('submit', async e => {
  e.preventDefault(); const k = $('rA').value; if (!k) return; if (!escreve) { if(!uid) guardar('guestReview',pegaRas()); return abreConta(() => $('fRes').requestSubmit()); } if (!pessoa(uid).nick) return abreEu(() => $('fRes').requestSubmit());
  const id = k + '~' + uid, at = D.reviews.get(id), r = { k, by: uid, n: +$('rN').value, s: { h: +$('rH').value, v: +$('rV').value, t: +$('rT').value, d: +$('rD').value }, st: $('rS').value, f: $('rF').value, x: $('rX').value.trim(), sp: $('rP').checked, at: at?.at || Date.now() }; if (at) r.ed = Date.now();
  if (await grava('reviews/' + id, r)) { guardar('rasc.'+uid, null); som('salva'); toast(at ? 'Resenha atualizada' : 'Resenha publicada'); fRev = 'todos'; pinta(); $('revC').scrollIntoView({ block: 'start', behavior: rolar }); }
});
$('fMarcar').addEventListener('submit', e => { e.preventDefault(); if ($('mkA').value) situacao($('mkA').value, $('mkS').value); });
$('fSessao').addEventListener('submit', async e => { e.preventDefault(); const v = $('sesQ').value; if (!v) return toast('Escolha o dia e a hora.'); if (await grava('state/sessao', { at: new Date(v).getTime(), nota: $('sesN').value.trim(), by: uid })) { document.activeElement?.blur(); som('salva'); toast('Sessão marcada'); } });
let novoK = '';
function preVer() { if (!novoK) novoK = 'c' + Date.now().toString(36); const a = deCustom(novoK, { t: $('nT').value.trim() || 'Nome do anime' }); feitos.delete(novoK); html('novoV', `<div style="${mundo(a)}">${poster(a)}</div>`); }
$('nT').addEventListener('input', preVer);
$('fNovo').addEventListener('submit', async e => {
  e.preventDefault(); const t = $('nT').value.trim(); if (!t) return; if (todos().some(a => a.t.toLowerCase() === t.toLowerCase())) return toast('Esse já está na lista.');
  const k = novoK; if (await grava('custom/' + k, { t, eps: num($('nE').value), dur: num($('nD').value) || 24, yr: num($('nA').value), nota: num($('nN').value), url: $('nL').value.trim(), hook: $('nP').value.trim(), by: uid })) { e.target.reset(); novoK = ''; $('novo').close(); som('moeda'); toast(`${t} entrou na roleta`); }
});
$('q').addEventListener('input', pinta); $('ord').value = ler('ord', 'voto'); $('ord').addEventListener('change', () => { guardar('ord', $('ord').value); pinta(); });
document.querySelectorAll('[name=modo]').forEach(i => i.addEventListener('change', async () => {
  if(!isAdmin() || savingMode || spinningRequest || girando)return;
  savingMode=true; pinta();
  try { if(await grava('state/modo',{mode:i.value}))som('liga'); }
  finally { savingMode=false; pinta(); }
}));
let euDepois = null, euAv = '';
const poeRosto = () => { const [x, y] = euAv.split('-'); $('euV').innerHTML = euAv ? rostoXY(x, y, 112) : rosto(uid, 112); };
function abreEu(depois) {
  euDepois = depois || null; const p = pessoa(uid); $('euN').value = p.nick || ''; euAv = /^\d+-\d+$/.test(p.av || '') ? p.av : '0-0';
  $('euF').innerHTML = ANIMES.flatMap((a) => a.ch.map((c, x) => `<button type="button" role="radio" aria-checked="${euAv === x + '-' + a.row}" data-av="${x}-${a.row}" aria-label="${esc(c[0])}, ${esc(a.t)}" title="${esc(c[0])}">${rostoXY(x, a.row, 60)}</button>`)).join(''); poeRosto(); pintaEuConta(); $('quem').showModal();
}
$('euF').addEventListener('click', e => { const b = e.target.closest('[data-av]'); if (!b) return; euAv = b.dataset.av; $('euF').querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b)); poeRosto(); som('clique'); });
$('euF').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], l = [...$('euF').children], i = l.indexOf(document.activeElement); if (!d || i < 0) return; e.preventDefault(); const b = l[(i + d + l.length) % l.length]; b.focus(); b.click(); });


document.querySelectorAll('.fech,#aviso button').forEach(b => b.innerHTML = ico('x'));
pintaSom(); if (!Mus) $('bSom').hidden = true;


function abreConta(after){
 if(uid)return abreEu(after)
 guardar('openWall',location.hash==='#mural')
 const a=A(focoK)||ANIMES[0]
 html('contaA',poster(a.novo?ANIMES[0]:a))
 html('contaC',`<h2 id="tConta">Entre na roda</h2><p>Escolha seu apelido e seu personagem para votar, acompanhar os sorteios e escrever resenhas com a turma.</p><a class="ct-g" target="_top" href="${esc(session.login||'/signin-with-chatgpt?return_to=%2F')}">Entrar com ChatGPT</a><p class="ct-q">Seu e-mail fica privado. O perfil e o que você publicar ficam visíveis para quem tiver o link.</p>`)
 $('conta').showModal()
}
let pendingFile=null
function pintaEuConta(){
 const p=pessoa(uid)
 pendingFile=null;$('sprite').value='';$('removeImage').checked=false;$('removeLabel').hidden=!p.image
 $('bio').value=p.note||'';$('walking').checked=p.walking!==false
 $('euErro').textContent='';$('euConta').hidden=false
 html('euConta',`${isAdmin()?'<strong>Administração da roleta</strong>':''}<p>Seu apelido, avatar, personagem e recado ficam visíveis para quem tiver o link.</p><a target="_top" class="lig" href="${esc(session.logout)}">Sair da conta</a>`)
 showSprite()
}
function showSprite(){
 const p=pessoa(uid)
 $('spritePreview').innerHTML=pendingFile?`<img alt="" src="${pendingFile.url}">`:p.image&&!$('removeImage').checked?`<img alt="" src="/api/avatar?id=${p.image}">`:''
}
$('removeImage').onchange=()=>{if($('removeImage').checked){pendingFile=null;$('sprite').value=''}showSprite()}
$('sprite').onchange=async()=>{
 const f=$('sprite').files[0]
 pendingFile=null;showSprite()
 if(!f)return
 const btn=$('fEu').querySelector('button.bt')
 btn.disabled=true
 try{
  if(f.type!=='image/png'||f.size>4000000)throw Error()
  const header=new DataView(await f.slice(0,24).arrayBuffer())
  if(header.getUint32(0)!==0x89504e47||header.getUint32(16)>4096||header.getUint32(20)>4096)throw Error()
  const bitmap=await createImageBitmap(f),canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const ratio=192/Math.max(bitmap.width,bitmap.height),w=bitmap.width*ratio,h=bitmap.height*ratio
  canvas.getContext('2d').drawImage(bitmap,(192-w)/2,192-h,w,h)
  bitmap.close()
  pendingFile={url:canvas.toDataURL(),blob:await new Promise(r=>canvas.toBlob(r,'image/png'))}
  $('removeImage').checked=false;showSprite();$('euErro').textContent=''
 }catch{$('euErro').textContent='Escolha um PNG de até 4 MB e 4096 px por lado.';$('sprite').value=''}
 finally{btn.disabled=false}
}
$('fEu').onsubmit=async e=>{
 e.preventDefault()
 const btn=e.submitter
 if(btn)btn.disabled=true
 try{
  const fresh=!pessoa(uid).nick
  await post('people/'+uid,{nick:$('euN').value.trim(),av:euAv||'0-0',note:$('bio').value.trim(),walking:$('walking').checked,removeImage:$('removeImage').checked})
  if(pendingFile)await request('/api/avatar',{method:'POST',headers:{'Content-Type':'image/png'},body:pendingFile.blob})
  await post('presence/'+uid,{}).catch(()=>{})
  await sync()
  $('quem').close();som('sucesso')
  const next=euDepois;euDepois=null
  toast(fresh?'Você entrou na roda!':'Perfil atualizado')
  if(typeof next==='function')setTimeout(next,250)
 }catch(e){$('euErro').textContent=e.message}
 finally{if(btn)btn.disabled=false}
}
const walker=(id,p,i)=>{
 const name=esc(p.nick),image=p.image?`<img alt="" class="cutout" src="/api/avatar?id=${p.image}">`:`<span class="bot"><i></i>${rosto(id,50)}<i></i></span>`
 return `<button type="button" data-ch="${id}" class="walker" style="--lane:${i%3};--time:${17+(i*7)%16}s;--offset:${-3-i*5}s;--pos:${10+(i*37)%78}%" title="Ver recado de ${name}" data-act="visit" data-id="${id}"><b>${name}</b><span class="step">${image}</span></button>`
}
let paused=parado||ler('paused',false)

function showModerator(b){
 if(!isAdmin())return
 const id=b.dataset.id,kind=b.dataset.kind
 const review=kind==='review'?D.reviews.get(id):null
 const person=pessoa(review?.by||id)
 const label=kind==='review'?'resenha':kind==='image'?'imagem':'mensagem'
 const name=person.nick||'participante'
 const expected=kind==='review'?review:person[kind]
 if(!expected)return toast('O conteúdo não está mais disponível.')
 const dialog=$('moderation')
 $('modTitle').textContent=kind==='image'?'Remover PNG?':kind==='review'?'Remover resenha?':'Remover recado?'
 $('modText').textContent=kind==='review'?`A resenha de ${name} sobre ${A(review.k)?.t} e as reações serão apagadas.`:kind==='image'?`O PNG de ${name} será apagado. O personagem voltará a usar o avatar do perfil.`:`O recado de ${name} será apagado do mural.`
 $('modImage').hidden=kind!=='image'
 if(kind==='image')$('modImage').src='/api/avatar?id='+expected
 else $('modImage').removeAttribute('src')
 $('modError').textContent=''
 const ok=$('modConfirm')
 ok.disabled=false
 ok.onclick=async()=>{
  if(!isAdmin())return dialog.close()
  ok.disabled=true
  try{
   if(kind==='review'){
    if(JSON.stringify(D.reviews.get(id))!==JSON.stringify(expected))throw Error('A resenha mudou. Confira antes de remover.')
    await post('reviews/'+id,null)
   }else await post('moderate/'+id,{field:kind,expected})
   await sync()
   dialog.close()
   toast(kind==='image'?'PNG removido.':kind==='review'?'Resenha removida.':'Recado removido.')
  }catch(e){$('modError').textContent=e.message;ok.disabled=false}
 }
 dialog.showModal()
}
function modTools(id,p){
 if(!isAdmin()||id===uid||(!p.image&&!p.note))return ''
 return `<div class="mod-tools">${p.image?`<button type="button" data-act="moderate" data-id="${id}" data-kind="image"><img alt="" src="/api/avatar?id=${p.image}">Remover PNG</button>`:''}${p.note?`<button type="button" data-act="moderate" data-id="${id}" data-kind="note">Remover recado</button>`:''}</div>`
}

function wall(){
 const profiles=[...D.people],walkers=profiles.filter(([,p])=>p.walking)
 html('street',walkers.map(([id,p],i)=>walker(id,p,i)).join('')||`<div class="emptyStreet"><strong>Quem chega primeiro?</strong><p>Escolha um avatar ou envie um PNG para passear pelo mural.</p><button data-act="eu" class="bt">Criar meu personagem</button></div>`)
 $('street').classList.toggle('paused',paused)
 $('pauseStreet').textContent=paused?'Animar mural':'Pausar mural'
 $('pauseStreet').hidden=!walkers.length
 $('wallEdit').textContent=escreve?'Meu personagem':'Entrar no mural'
 html('notes',profiles.map(([id,p])=>{
  const heart=id+'~'+uid,n=[...D.hearts.keys()].filter(k=>k.startsWith(id+'~')).length
  return `<article data-ch="${id}" id="member-${id}"><div>${rosto(id,46)}<b>${esc(p.nick)}</b>${naSala.some(([k])=>id===k)?'<small>Na sala</small>':''}</div><p>${esc(p.note||'')}</p><button class="like" data-act="${id===uid?'eu':'love'}" data-id="${id}" aria-pressed="${D.hearts.has(heart)}">${ico('coracao')} ${n} · ${id===uid?'Editar perfil':D.hearts.has(heart)?'Curti':'Curtir'}</button>${modTools(id,p)}</article>`
 }).join(''))
 html('friends',FRIENDS.map(name=>{
  const count=ANIMES.filter(a=>a.friend===name).length
  return `<button data-ch="${name}" data-act="recommendations" data-name="${name}"><img alt="" src="friends/${name}.png"><span>${name}</span><small>${count}</small></button>`
 }).join(''))
}
Object.assign(atos,{
 visit:b=>{const note=$('member-'+b.dataset.id);note?.scrollIntoView({behavior:rolar,block:'center'});note?.animate([{outline:'3px solid var(--luz)'},{outline:'3px solid transparent'}],{duration:1800})},
 love:b=>{const k=b.dataset.id+'~'+uid;grava('hearts/'+k,D.hearts.has(k)?null:{})},
 pauseWall:()=>{paused=!paused;guardar('paused',paused);wall()},
 share:async()=>{try{await navigator.clipboard.writeText(location.origin+'/');toast('Link copiado')}catch{prompt('Copie o link da roleta',location.origin+'/')}},
 recommendations:b=>{const name=b.dataset.name;$('q').value=$('q').value===name?'':name;listagem(todos());$('lista').scrollIntoView({behavior:rolar})},
})
$('novo').addEventListener('close',()=>{novoK='';$('tNovo').textContent='Colocar outro anime'})

// ---------- reações ao ponteiro: inclinação do pôster e prévia do mundo de cada anime ----------
const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches; let sobre = null, tPrevia = 0;
$('listaC').addEventListener('pointerover', e => { if (!mouse) return; const p = e.target.closest('.pz'); if (p === sobre) return; if (sobre) sobre.removeAttribute('data-previa'); sobre = p; clearTimeout(tPrevia); tPrevia = setTimeout(() => { if (p) p.setAttribute('data-previa', ''); marcaFoco('previa', p?.dataset.k || null, 0); }, p ? 420 : 250); });
$('listaC').addEventListener('pointerleave', () => { if (!sobre) return; sobre.removeAttribute('data-previa'); sobre = null; clearTimeout(tPrevia); marcaFoco('previa', null, 250); });
if (mouse && !parado) $('listaC').addEventListener('pointermove', e => { const q = e.target.closest('.pz-q'); if (!q) return; const r = q.getBoundingClientRect(); q.style.setProperty('--mx', ((e.clientX - r.left) / r.width - .5).toFixed(3)); q.style.setProperty('--my', ((e.clientY - r.top) / r.height - .5).toFixed(3)); });
// gráfico e barras se iluminam juntos
const aponta = k => { for (const n of document.querySelectorAll('#disp .pt,#barras li')) n.toggleAttribute('data-luz', n.dataset.k === k); };
for (const id of ['disp', 'barras']) { $(id).addEventListener('pointerover', e => aponta(e.target.closest('[data-k]')?.dataset.k)); $(id).addEventListener('pointerleave', () => aponta(null)); $(id).addEventListener('focusin', e => aponta(e.target.closest('[data-k]')?.dataset.k)); $(id).addEventListener('focusout', () => aponta(null)); }

// ---------- menu e seção na tela ----------
$('nav').innerHTML = SECOES.slice(1).map(([id, t]) => `<a href="#${id}">${t}</a>`).join('');
$('menuL').innerHTML = SECOES.map(([id, t]) => `<button data-act="vai" data-s="${id}">${t}</button>`).join('');
const focoSecao = { noar: () => arK, trilha: musDe };
const olho = new IntersectionObserver(l => {
  const v = l.filter(x => x.isIntersecting).pop(); if (!v) return; secaoVista = v.target.id;
  for (const a of $('nav').children) a.getAttribute('href') === '#' + secaoVista ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
  marcaFoco('secao', focoSecao[secaoVista]?.() || null); anelDisco();
}, { rootMargin: '-45% 0px -54% 0px' });
SECOES.forEach(([id]) => olho.observe($(id)));
// barras e contadores entram uma vez, quando aparecem; sem rolagem o valor final já está lá
const entra = new IntersectionObserver(l => { for (const x of l) if (x.isIntersecting) { entra.unobserve(x.target); x.target.classList.add('viu'); if (x.target.id === 'nums') contaNums(); } }, { threshold: .2 });
if (!parado) for (const id of ['nums', 'barras', 'disp']) entra.observe($(id));
function contaNums() {
  for (const b of $('nums').querySelectorAll('[data-n]')) { const n = +b.dataset.n, t0 = performance.now(), T = 700; if (!n) continue; const q = t => { const p = Math.min(1, (t - t0) / T), v = Math.round(n * (1 - (1 - p) ** 3)); b.firstChild.nodeValue = nf(p < 1 ? v : +b.dataset.n); if (p < 1) requestAnimationFrame(q); }; requestAnimationFrame(q); }
}
const sobe = () => $('topo').classList.toggle('cheio', scrollY > 30); addEventListener('scroll', sobe, { passive: true }); sobe();
addEventListener('resize', () => { if (contaCols() !== colunas) pinta(); });

setInterval(pinta, 60000);

// ---------- começo ----------
deck=window.createClubDeck({$,esc,html,ico,D,who:()=>escreve?uid:'',post,request,sync,login:()=>{guardar('backToSongs',true);abreConta()},admin:isAdmin,focus:k=>marcaFoco('secao',k,0),toast,parado,discoBate})
Object.assign(atos,deck.actions)
Palco.em('foco', k => { poeNome(k); marcaFoco('palco', k); });
// o aviso aumenta o topo: a cena e o anel descem junto
const medeTopo = () => { const extra = $('aviso').hidden ? 0 : $('aviso').offsetHeight, base = innerWidth < 820 ? 60 : 72; document.documentElement.style.setProperty('--extra', extra + 'px'); $('roleta').style.setProperty('--palco-topo', base + extra + 'px'); Palco.mede?.(); };
const obsTopo = new ResizeObserver(medeTopo); obsTopo.observe($('topo')); addEventListener('resize', medeTopo);
Palco.em('solta', k => { if (!girando) abreFicha(k); }); // toque no pôster da frente
Palco.monta({ raiz: $('palco'), animes: A, rotulo: 'Roleta de animes' });
focaAnime(primeiroFoco, 'palco');
saidas(); pintaJa(); liga();
// as larguras dos letreiros só ficam certas com as fontes carregadas
Promise.all(ANIMES.map(a => document.fonts.load(`400 40px "${a.fl}"`, a.t).catch(() => { }))).then(() => { ems.clear(); poeNome(Palco.foco); pinta(); });
}
