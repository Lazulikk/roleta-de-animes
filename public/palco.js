/* Palco: anel 3D de pôsteres, mundo do anime em foco, giro e revelação do sorteado.
   API pública no fim do arquivo (window.Palco). Nada aqui decide o sorteio: só mostra.

   Partes, na ordem:
   1 contas puras (fatias, destino e trajeto do giro)   2 ajustes por anime
   3 fundo em retícula (WebGL2)                          4 anel (WebGL2) e anel de reserva (CSS 3D)
   5 palco: medidas, estado, laço, entrada               6 letreiro e personagem
   7 giro                                                8 revelação */
(() => {
'use strict';

const TAU = Math.PI * 2, POSTER = 2 / 3;
const lim = (v, a, b) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const suave = (a, b, v) => { const t = lim((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mod = (a, n) => ((a % n) + n) % n;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hex = h => { const n = parseInt(String(h || '#000').slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const mqReduz = matchMedia('(prefers-reduced-motion: reduce)');
const poucoMov = () => mqReduz.matches;
const som = (nome, o) => { try { window.Musica?.efeito?.(nome, o); } catch { } };

// ---------------------------------------------------------------- 1. contas puras
// O anel é uma fita de comprimento T dividida pelos pesos. x é o ponto da fita que está na frente.
const MIN_PAINEIS = 12;
function divide(lista) {
  const l = (lista || []).filter(x => x && x.k).map(x => ({ k: x.k, w: Math.max(1e-4, Number(x.w) || 1) }));
  const rep = !l.length ? 0 : l.length >= 10 ? 1 : Math.ceil(MIN_PAINEIS / l.length), p = [];
  let t = 0; for (let c = 0; c < rep; c++) for (const f of l) { p.push({ k: f.k, c, de: t, ate: t + f.w }); t += f.w; }
  return { T: t, p };
}
const quem = (d, x) => { const t = mod(x, d.T); return d.p.find(f => t >= f.de && t < f.ate) || d.p[d.p.length - 1]; };
const destino = (d, k, pos) => { const f = d.p.find(f => f.k === k); return f ? f.de + (f.ate - f.de) * lim(Number.isFinite(+pos) ? +pos : .5, .02, .98) : null; };
// Recuo, disparo, velocidade plena e freada. Faltando s segundos, resta arrasto·s² + c·s⁴ painéis: a parcela em s² é a roda
// se arrastando pelos últimos painéis, a em s⁴ é a corrida. c sai da distância total, então o fim é exato.
const GIRO = { dur: 7.6, recuo: .62, arranca: 1.5, plena: 2.05, arrasto: .46, paineis: 54 };
function trajeto(d, x0, k, pos) {
  const alvo = destino(d, k, pos); if (alvo === null) return null;
  const um = d.T / d.p.length, falta = mod(alvo - x0, d.T), voltas = Math.max(1, Math.round((GIRO.paineis * um - falta) / d.T)), dist = falta + voltas * d.T;
  const { dur, recuo: a, arranca: b, plena: c } = GIRO, A = um * .42, x1 = x0 + dist;
  const D = dur - c, K = (b - a) / 2 + c - b, q = GIRO.arrasto * um, r = (dist + A - q * (2 * D * K + D * D)) / (4 * D ** 3 * K + D ** 4), V = 2 * q * D + 4 * r * D ** 3;
  return {
    x0, x1, alvo, dur, V,
    em(t) {
      if (t <= 0) return x0; if (t >= dur) return x1;
      if (t < a) return x0 - A * suave(0, a, t);
      if (t < b) return x0 - A + V * (t - a) * (t - a) / (b - a) / 2;
      if (t < c) return x0 - A + V * (b - a) / 2 + V * (t - b);
      const s = dur - t; return x1 - q * s * s - r * s ** 4;
    },
    vel(t) { return t < a ? 0 : t < b ? (t - a) / (b - a) : t < c ? 1 : t < dur ? (2 * q * (dur - t) + 4 * r * (dur - t) ** 3) / V : 0; }, // 0 a 1
  };
}

// ---------------------------------------------------------------- 2. ajustes por anime
// trama: [norma do grão (1 losango, 2 círculo, 8 quadrado, .6 estrela), ângulo em graus, célula em px, esticado, miolo vazado 0 a 1]
// linhas: quebra do letreiro japonês. rosto: ponto do pôster que não pode sair do recorte [x, y].
// banner: centro horizontal do recorte do banner. q1 e q2: rosto [x, y] no recorte do personagem e a cor do quadro atrás dele.
const AJUSTE = {
  charlotte: { trama: [1, -18, 24, 2, 0], linhas: ['シャー','ロット'], rosto: [.5,.35], banner:.5, q1:[.5,.36,'cor'],q2:[.5,.38,'luz'] },
overgeared:{ trama:[3,-18,17,8,0], linhas:["템빨"],rosto:[.5,.36],banner:.5,q1:[.5,.33,"cor"],q2:[.5,.38,"luz"]},
foolnight:{ trama:[3,-18,17,8,0], linhas:["フールナイト"],rosto:[.5,.36],banner:.5,q1:[.5,.33,"cor"],q2:[.5,.38,"luz"]},
blackbullet:{ trama:[3,-18,17,8,0], linhas:["ブラック・ブレット"],rosto:[.5,.36],banner:.5,q1:[.5,.33,"cor"],q2:[.5,.38,"luz"]},
  trinityseven:   { trama: [1, 0, 30, 1, 0],       linhas: ['トリニティ', 'セブン'],   rosto: [.5, .35],  banner: .48,  q1: [.5, .42, 'cor'],  q2: [.5, .34, 'luz'] },
  lv1maou:        { trama: [9, 0, 22, 1, 0],       linhas: ['Lv1', '魔王'],         rosto: [.48, .3],  banner: .23, q1: [.5, .34, 'luz'],  q2: [.5, .36, 'cor'] },
  oddtaxi:        { trama: [5, 90, 20, 2.2, 0],    linhas: ['オッド', 'タクシー'],   rosto: [.5, .3],   banner: .5,  q1: [.5, .25, 'cor'],  q2: [.5, .38, 'luz'] },
  greatpretender: { trama: [2, 45, 34, 1, 0],      linhas: ['グレ', 'プリ'],        rosto: [.5, .3],   banner: .5,  q1: [.5, .42, 'cor'],  q2: [.5, .36, 'luz'] },
  remake:         { trama: [2, 18, 26, 1.5, 0],    linhas: ['リメ', 'イク'],        rosto: [.6, .28],  banner: .3,  q1: [.5, .3, 'cor'],   q2: [.5, .42, 'luz'] },
  dxd:            { trama: [.62, 0, 34, 1, 0],     linhas: ['ハイスクール', 'D×D'],  rosto: [.4, .25],  banner: .52, q1: [.48, .38, 'luz'], q2: [.5, .42, 'cor'] },
  fourseasons:    { trama: [1.5, 32, 28, 1.7, 0],  linhas: ['春夏', '秋冬'],        rosto: [.55, .45], banner: .54, q1: [.5, .47, 'luz'],  q2: [.5, .45, 'cor'] },
  deathparade:    { trama: [1, 90, 38, 1.5, 0],    linhas: ['デス・', 'パレード'],   rosto: [.5, .25],  banner: .6,  q1: [.45, .34, 'cor'], q2: [.5, .45, 'luz'] },
  backstreet:     { trama: [2, 0, 40, 1, 0],       linhas: ['ゴクド', 'ルズ'],      rosto: [.45, .25], banner: .52, q1: [.5, .38, 'cor'],  q2: [.56, .2, 'luz'] },
  eizouken:       { trama: [3, 62, 15, 5.5, 0],    linhas: ['映像', '研'],          rosto: [.5, .55],  banner: .6,  q1: [.5, .3, 'cor'],   q2: [.4, .3, 'luz'] },
  sakamoto:       { trama: [3, -24, 17, 8, 0],     linhas: ['坂本', 'ですが？'],     rosto: [.4, .42],  banner: .64, q1: [.5, .36, 'cor'],  q2: [.4, .2, 'luz'] },
  hinamatsuri:    { trama: [2, 12, 46, 1, .62],    linhas: ['ヒナ', 'まつり'],      rosto: [.5, .45],  banner: .34, q1: [.5, .45, 'cor'],  q2: [.5, .42, 'luz'] },
  maoujou:        { trama: [2, 30, 32, 1, 0],      linhas: ['魔王', '城'],          rosto: [.5, .45],  banner: .5,  q1: [.5, .15, 'cor'],  q2: [.5, .4, 'luz'] },
  zetsubou:       { trama: [9, 0, 46, 1, 0],       linhas: ['絶望', '先生'],        rosto: [.6, .25],  banner: .5,  q1: [.5, .1, 'luz'],   q2: [.5, .38, 'cor'] },
  megane:         { trama: [2, 0, 50, 1, .74],     linhas: ['めが', 'ね'],          rosto: [.5, .4],   banner: .66, q1: [.52, .46, 'luz'], q2: [.5, .36, 'cor'] },
  insomnia:       { trama: [.7, 45, 30, 1, 0],     linhas: ['君は', '放課後'],       rosto: [.4, .5],   banner: .22, q1: [.5, .3, 'cor'],   q2: [.48, .38, 'luz'] },
  principal:      { trama: [1, 90, 26, 1.9, 0],    linhas: ['プリン', 'セス'],      rosto: [.5, .3],   banner: .5,  q1: [.5, .42, 'cor'],  q2: [.5, .4, 'luz'] },
  fournin: { trama: [.62, 20, 30, 1, 0], linhas: ['4人は','ウソをつく'], rosto: [.5, .35], banner: .5, q1: [.5, .36, 'cor'], q2: [.5, .38, 'luz'] },
};
// recortes que não precisam de quadro: de corpo inteiro ficam de pé na cena; grupos cortados na cintura precisam da base escondida
const INTEIROS = new Set(['eizouken_1', 'maoujou_1', 'zetsubou_1', 'sakamoto_2']), GRUPOS = new Set(['remake_1', 'insomnia_1']);
const TRAMA_GIRO = [3, 0, 15, 24, 0], PADRAO = { trama: [2, 45, 28, 1, 0], rosto: [.5, .35], banner: .5, q1: [.5, .4, 'cor'], q2: [.5, .4, 'luz'] };
const ajuste = k => AJUSTE[k] || PADRAO;
const temArte = a => !!a && !a.novo && (a.extra || !!AJUSTE[a.k]);

// ---------------------------------------------------------------- utilidades de WebGL
function programa(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o);
  }
  gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i), nome = a.name.replace('[0]', ''); u[nome] = gl.getUniformLocation(p, a.name); }
  return { p, u };
}
const contexto = (cv, o) => /[?&]semgl/.test(location.search) ? null : cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, depth: false, stencil: false, powerPreference: 'high-performance', ...o });

// ---------------------------------------------------------------- 3. fundo: uma folha de retícula viva
// Uma luz líquida é impressa em pontos, como trama de mangá. Cada anime tem o seu grão; a troca de anime é uma onda de tinta
// que nasce atrás do pôster, a batida da música é uma ondulação, e no giro o grão estica e vira linha de velocidade.
const FUNDO_FS = `
uniform vec2 uTela, uCentro; uniform float uEsc, uT, uGrave, uFrente, uRisco, uDesliza;
uniform vec3 uCA[4], uCB[4]; uniform float uGA[5], uGB[5]; uniform vec4 uOnda, uForca; out vec4 sai;
float luz(vec2 s){
  vec2 q = s / min(uTela.x, uTela.y * 1.5) * 2.6;
  q += .46 * vec2(sin(q.y * 1.7 + uT * .21), cos(q.x * 1.5 - uT * .17));
  q += .2 * vec2(sin(q.y * 3.4 - uT * .29), cos(q.x * 2.9 + uT * .25));
  return .5 + .5 * sin(q.x * 1.45 - q.y * 1.05 + uT * .15);
}
vec3 folha(vec2 s, vec3 c[4], float g[5], float risca, out vec2 cel){
  float a = radians(g[1]), ca = cos(a), sa = sin(a); mat2 m = mat2(ca, -sa, sa, ca);
  vec2 p = m * s + vec2(uDesliza * risca, 0.), t = vec2(g[2] * g[3], g[2]);
  float linha = floor(p.y / t.y), pula = mod(linha, 2.) * .5 * t.x; if (risca > 0.) pula = fract(sin(linha * 12.9898) * 43758.5) * t.x;
  vec2 id = floor(vec2(p.x + pula, p.y) / t), d = vec2(p.x + pula, p.y) - (id + .5) * t; cel = (vec2((id.x + .5) * t.x - pula, (id.y + .5) * t.y) - vec2(uDesliza * risca, 0.)) * m;
  vec2 n = cel / uTela; float v = smoothstep(.3, 1., luz(cel) + uGrave * .22);
  v *= mix(1., .35, smoothstep(.75, .1, n.x) * smoothstep(.45, .95, n.y)); v = mix(v, .25 + .6 * v, risca * uRisco);
  float r = length(cel - uCentro); vec4 o = (r - uOnda) / 70.; v += dot(uForca, exp(-o * o)) * .6;
  float borda = exp(-pow((r - uFrente) / 110., 2.)) * step(uFrente, 1e5); v = min(v + borda * .7, 1.35);
  vec2 e = abs(d) / vec2(g[3], 1.); float dist = pow(pow(e.x + .001, g[0]) + pow(e.y + .001, g[0]), 1. / g[0]), raio = sqrt(max(v, 0.)) * g[2] * .56, aa = .75 / uEsc;
  float tinta = smoothstep(raio + aa, raio - aa, dist) * step(.02, v); tinta *= mix(1., smoothstep(raio * g[4] - aa, raio * g[4] + aa, dist), step(.01, g[4]));
  vec2 f = s / uTela; vec3 papel = mix(c[0], c[1], smoothstep(.1, 1.05, f.y + .25 * (1. - f.x)));
  papel = mix(papel, c[2], .13 * exp(-dot((s - uCentro) / uTela.y, (s - uCentro) / uTela.y) * 2.2));
  return mix(papel, c[2], tinta * (.15 + .2 * min(v, 1.) + borda * .4));
}
void main(){
  vec2 s = vec2(gl_FragCoord.x, uTela.y * uEsc - gl_FragCoord.y) / uEsc, cb, ca;
  vec3 b = folha(s, uCB, uGB, uRisco > .001 ? 1. : 0., cb);
  if (length(cb - uCentro) > uFrente) b = folha(s, uCA, uGA, 0., ca);
  sai = vec4(b, 1.);
}`;
function criaFundo(cv) {
  const gl = contexto(cv, { alpha: false, antialias: false }); if (!gl) return null;
  const paleta = () => Array.from({ length: 12 }, () => 0);
  const F = { A: paleta(), B: paleta(), alvo: paleta(), gA: PADRAO.trama.slice(), gB: PADRAO.trama.slice(), frente: 1e6, ondas: [-1e4, -1e4, -1e4, -1e4], forca: [0, 0, 0, 0], vez: 0, risco: 0, desliza: 0, W: 1, H: 1, esc: 1, cx: 0, cy: 0 };
  let pr; const arma = () => { pr = programa(gl, 'in vec2 q; void main(){ gl_Position = vec4(q, 0., 1.); }', FUNDO_FS); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.useProgram(pr.p); };
  arma(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', arma);
  const cores = p => [p.fundo, p.fundo2, p.cor, p.luz].flatMap(hex);
  F.mede = (W, H, cx, cy) => { F.W = W; F.H = H; F.cx = cx; F.cy = cy; F.esc = Math.min(.8, 1150 / Math.max(W, H) + .15) * (W < 600 ? 1.5 : 1); cv.width = Math.round(W * F.esc); cv.height = Math.round(H * F.esc); };
  // onda de tinta de p e grão novos, ou só a cor (seguindo o que passa no giro)
  F.troca = (p, trama, seco) => {
    F.alvo = cores(p); const longe = Math.hypot(F.W, F.H);
    if (seco || !F.usou) { F.usou = true; F.A = F.alvo.slice(); F.B = F.alvo.slice(); F.gA = trama; F.gB = trama; F.frente = 1e6; return; }
    if (F.frente > longe * .5) { F.A = F.B.slice(); F.gA = F.gB; F.B = F.alvo.slice(); F.frente = 0; } F.gB = trama;
  };
  F.segue = p => { F.alvo = cores(p); };
  F.pulsa = f => { const i = F.vez++ % 4; F.ondas[i] = 0; F.forca[i] = f; };
  F.anda = dt => {
    const t = 1 - Math.exp(-dt * (F.risco > .3 ? 1.9 : 5)); for (let i = 0; i < 12; i++) F.B[i] = mix(F.B[i], F.alvo[i], t);
    if (F.frente < 1e5) { F.frente += dt * (900 + F.frente * 1.9); if (F.frente > Math.hypot(F.W, F.H) * 1.25) F.frente = 1e6; }
    for (let i = 0; i < 4; i++) { F.ondas[i] += dt * 760; F.forca[i] *= Math.exp(-dt * 2.1); }
  };
  F.vivo = () => F.frente < 1e5 || F.forca.some(f => f > .02);
  F.desenha = (t, grave) => {
    if (gl.isContextLost()) return; const u = pr.u; gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(u.uTela, F.W, F.H); gl.uniform2f(u.uCentro, F.cx, F.cy); gl.uniform1f(u.uEsc, F.esc); gl.uniform1f(u.uT, t); gl.uniform1f(u.uGrave, grave); gl.uniform1f(u.uFrente, F.frente); gl.uniform1f(u.uRisco, F.risco); gl.uniform1f(u.uDesliza, F.desliza);
    gl.uniform3fv(u.uCA, F.A); gl.uniform3fv(u.uCB, F.B); gl.uniform1fv(u.uGA, F.gA); gl.uniform1fv(u.uGB, F.gB); gl.uniform4fv(u.uOnda, F.ondas); gl.uniform4fv(u.uForca, F.forca); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return F;
}

// ---------------------------------------------------------------- 4. anel
// Unidade do mundo = px de CSS no plano do painel da frente. O mesmo cálculo existe em JS (projeta) para clique e moldura.
const ANEL_VS = `
in vec2 q; uniform vec2 uArco, uTela, uCentro; uniform float uR, uAlt, uSolta, uDist, uPuxa; uniform vec4 uGiro; out vec2 uv; out float vAng;
void main(){
  float a = mix(uArco.x, uArco.y, q.x), r = uR + uSolta; vec3 p = vec3(r * sin(a), (.5 - q.y) * uAlt, r * cos(a) - uR);
  p.z += uR; p.yz = vec2(p.y * uGiro.x - p.z * uGiro.y, p.y * uGiro.y + p.z * uGiro.x); p.z -= uR; p.y += uR * uGiro.y;
  p.xy = vec2(p.x * uGiro.z - p.y * uGiro.w, p.x * uGiro.w + p.y * uGiro.z);
  float w = uDist + uPuxa - p.z; vec2 s = uCentro + vec2(p.x, -p.y) * uDist / w;
  gl_Position = vec4((s / uTela * 2. - 1.) * vec2(1., -1.) * w, 0., w); uv = q; vAng = a;
}`;
const ANEL_FS = `
in vec2 uv; in float vAng; uniform sampler2D tP, tB; uniform vec2 uTam; uniform vec4 uRecP, uRecB; uniform vec3 uFundo, uSup;
uniform float uTrip, uBorra, uPronta, uVerso, uFoco, uBrilho; out vec4 sai;
vec3 arte(vec2 p){
  if (uTrip <= 0.) return texture(tP, uRecP.xy + p * uRecP.zw).rgb;
  float x = (p.x - .5) / uTrip + .5; // painel largo: pôster inteiro no meio, banner dos lados
  vec3 b = mix(texture(tB, uRecB.xy + p * uRecB.zw).rgb, uFundo, .34), c = texture(tP, vec2(clamp(x, 0., 1.), p.y)).rgb;
  float f = fwidth(x) + 1e-4; return mix(b, c, smoothstep(-f, f, x) * smoothstep(1. + f, 1. - f, x));
}
void main(){
  vec2 p = uv; if (uVerso > 0.) p.x = 1. - p.x; vec3 c;
  if (uBorra > .004) { float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5); c = vec3(0.); for (int i = 0; i < 7; i++) c += arte(vec2(clamp(p.x + ((float(i) + j) / 7. - .5) * uBorra, .004, .996), p.y)); c /= 7.; }
  else c = arte(p);
  c = mix(uSup, c, uPronta); float a = abs(vAng);
  float sombra = smoothstep(.06, 1.5, a) * .95; sombra = mix(sombra, sombra * .4, uFoco); c = mix(c, uFundo, sombra); c *= 1. + uBrilho * .22;
  if (uVerso > 0.) c = mix(uSup * .8, c, .16);
  vec2 d = abs(p - .5) * uTam - uTam * .5 + 5.; float s = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - 5., aa = fwidth(s) * .75 + 1e-4;
  float alfa = smoothstep(aa, -aa, s) * (uVerso > 0. ? .9 : 1.); sai = vec4(c * alfa, alfa);
}`;
function criaAnelGL(cv, pinta) {
  const gl = contexto(cv, { antialias: true }); if (!gl) return null;
  const SEG = 40, tex = new Map, fila = []; let pr, aniso, ocupado = false, W = 1, H = 1, dpr = 1;
  const G = { tipo: 'gl', custo: 1 };
  function arma() {
    pr = programa(gl, ANEL_VS, ANEL_FS); const v = []; for (let i = 0; i <= SEG; i++) v.push(i / SEG, 0, i / SEG, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(pr.p); gl.uniform1i(pr.u.tP, 0); gl.uniform1i(pr.u.tB, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); aniso = gl.getExtension('EXT_texture_filter_anisotropic'); tex.clear(); fila.length = 0;
  }
  arma(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { arma(); pinta(); });
  function sobe(img) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  }
  // um arquivo por vez e fora da linha principal, para a chegada das imagens não engasgar o anel
  async function imagem(url, larg) {
    try { const b = await (await fetch(url)).blob(); try { return await createImageBitmap(b, { resizeWidth: larg, resizeQuality: 'high' }); } catch { return await createImageBitmap(b); } }
    catch { const i = new Image; i.src = url; await i.decode(); return i; }
  }
  async function trabalha() { if (ocupado) return; ocupado = true; while (fila.length) { const f = fila.shift(); try { const i = await f.pega(); if (!gl.isContextLost()) { f.t[f.campo] = sobe(i); f.t[f.campo + 'A'] = i.width / i.height; f.t.desde ??= performance.now(); } i.close?.(); pinta(); await new Promise(r => setTimeout(r, 8)); } catch (e) { if (e.name === 'SecurityError') { G.quebrou?.(); break; } } } ocupado = false; }
  const larg = () => Math.min(900, Math.max(512, Math.round(G.alt * POSTER * dpr * 1.15)));
  G.alt = 500;
  G.pede = (a, jaja) => {
    let t = tex.get(a.k); if (!t) { tex.set(a.k, t = {}); const f = { t, campo: 'p', pega: temArte(a) ? () => imagem(`img/p_${a.k}.${a.extra?'jpg':'webp'}`, larg()) : () => cartaz(a) }; fila[jaja ? 'unshift' : 'push'](f); trabalha(); } return t;
  };
  const banner = (a, t) => { if (!t.pedeB && temArte(a)) { t.pedeB = true; fila.push({ t, campo: 'b', pega: () => imagem(`img/b_${a.k}.${a.extra?'jpg':'webp'}`, 1400) }); trabalha(); } };
  G.mede = (w, h, d, alt) => { W = w; H = h; dpr = d; G.alt = alt; G.ajusta(); };
  G.ajusta = () => { const e = dpr * G.custo; cv.width = Math.round(W * e); cv.height = Math.round(H * e); };
  G.desenha = s => {
    if (gl.isContextLost()) return; const u = pr.u; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uTela, W, H); gl.uniform2f(u.uCentro, s.cx, s.cy); gl.uniform1f(u.uR, s.R); gl.uniform1f(u.uDist, s.dist); gl.uniform1f(u.uPuxa, s.puxa); gl.uniform4f(u.uGiro, Math.cos(s.inc), Math.sin(s.inc), Math.cos(s.tomba), Math.sin(s.tomba)); gl.uniform3fv(u.uFundo, s.fundo);
    const agora = performance.now();
    for (const v of s.vis) {
      const a = v.a, t = G.pede(a), asp = v.larg / v.alt, r = ajuste(a.k).rosto, trip = asp > 1.02 ? POSTER / asp : 0;
      let x = 0, y = 0, w = 1, h = 1; if (asp < POSTER) { w = asp / POSTER; x = lim(r[0] - w / 2, 0, 1 - w); } else if (!trip) { h = POSTER / asp; y = lim(r[1] - h / 2, 0, 1 - h); }
      gl.uniform4f(u.uRecP, x, y, w, h); if (trip) { banner(a, t); const ab = t.bA || asp; let bw = 1, bh = 1; if (ab > asp) bw = asp / ab; else bh = ab / asp; gl.uniform4f(u.uRecB, (1 - bw) / 2, (1 - bh) * .3, bw, bh); }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.p || null); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t.b || t.p || null);
      const nova = t.p ? Math.min(1, (agora - t.desde) / 260) : 0; if (nova < 1) s.chegando = true;
      gl.uniform1f(u.uPronta, nova); gl.uniform1f(u.uTrip, trip); gl.uniform2f(u.uArco, v.de, v.ate); gl.uniform1f(u.uAlt, v.alt); gl.uniform1f(u.uSolta, v.solta); gl.uniform2f(u.uTam, v.larg, v.alt); gl.uniform3fv(u.uSup, v.sup);
      gl.uniform1f(u.uBorra, Math.min(.9, s.borra * s.larg / v.larg)); gl.uniform1f(u.uVerso, v.verso ? 1 : 0); gl.uniform1f(u.uFoco, v.foco); gl.uniform1f(u.uBrilho, v.foco * s.brilho); gl.drawArrays(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2);
    }
  };
  G.refaz = k => { const t = tex.get(k); if (t?.p) { gl.deleteTexture(t.p); tex.delete(k); } };
  return G;
}
// cartaz desenhado para anime colocado pelo grupo, que não tem arte: a cor dele, o grão e o título grande
async function cartaz(a) {
  try { await document.fonts.load('900 90px "Zen Kaku Gothic New"', a.t || 'A'); } catch { }
  const c = document.createElement('canvas'); c.width = 600; c.height = 900; const x = c.getContext('2d'), p = a.p; x.fillStyle = p.cor; x.fillRect(0, 0, 600, 900);
  if (a.vazio) { x.fillStyle = p.sup; x.fillRect(0, 0, 600, 900); x.globalAlpha = .3; x.fillStyle = p.cor; x.fillRect(0, 0, 600, 900); x.globalAlpha = 1; }
  const n = String(a.k || '').split('').reduce((s, l) => s * 31 + l.charCodeAt(0) | 0, 7) >>> 0, cel = 34 + n % 3 * 8, cx = 80 + n % 440, cy = 120 + (n >> 5) % 240; x.fillStyle = p.fundo;
  for (let j = 0; j * cel < 960; j++) for (let i = 0; i * cel < 680; i++) { const px = (i + (j % 2) / 2) * cel, py = j * cel, r = cel * .56 * Math.sqrt(lim(1.05 - Math.hypot(px - cx, py - cy) / 620, 0, 1)); if (r > 1) { x.globalAlpha = a.vazio ? .5 : .2; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill(); } }
  x.globalAlpha = 1; if (a.vazio) return c;
  const pal = String(a.t || '').split(/\s+/).filter(Boolean), fonte = t => `900 ${t}px "Zen Kaku Gothic New", "Hiragino Sans", "Yu Gothic", sans-serif`; let tam = 168, l;
  for (; tam > 30; tam -= 6) { x.font = fonte(tam); l = ['']; let cabe = true; for (const w of pal) { const t = (l[l.length - 1] + ' ' + w).trim(); if (x.measureText(t).width <= 500) l[l.length - 1] = t; else { l.push(w); } if (x.measureText(w).width > 500) cabe = false; } l = l.filter(Boolean); if (cabe && l.length * tam * 1.02 <= 640) break; }
  x.fillStyle = p.sobreCor || p.tinta; x.textBaseline = 'alphabetic'; l.forEach((t, i) => x.fillText(t, 46, 840 - (l.length - 1 - i) * tam * 1.02)); return c;
}
// anel de reserva, sem WebGL: painéis planos em CSS 3D
function criaAnelCSS(cv) {
  const raiz = document.createElement('div'); raiz.className = 'pl-anelcss'; raiz.setAttribute('aria-hidden', 'true'); cv.replaceWith(raiz); const els = [], G = { tipo: 'css', custo: 1, pede() { }, mede() { }, ajusta() { }, refaz() { } };
  G.desenha = s => {
    raiz.style.perspective = s.dist + 'px'; raiz.style.perspectiveOrigin = `${s.cx}px ${s.cy}px`;
    s.vis.forEach((v, i) => {
      let e = els[i]; if (!e) { e = els[i] = document.createElement('div'); e.innerHTML = '<b></b><i></i>'; raiz.append(e); } const a = v.a, m = (v.de + v.ate) / 2;
      if (e._k !== a.k) { e._k = a.k; const art = temArte(a); e.style.backgroundImage = art ? `url(img/p_${a.k}.${a.extra?'jpg':'webp'})` : 'none'; e.style.backgroundColor = a.vazio ? a.p.sup : a.p.cor; e.style.backgroundPosition = `50% ${ajuste(a.k).rosto[1] * 100}%`; e.firstChild.textContent = art || a.vazio ? '' : a.t; e.firstChild.style.color = a.p.sobreCor; }
      e.style.display = v.verso ? 'none' : ''; e.style.width = v.larg + 'px'; e.style.height = v.alt + 'px'; e.lastChild.style.background = s.fundoCss; e.lastChild.style.opacity = suave(.06, 1.5, Math.abs(m)) * (1 - v.foco * .6) * .95;
      e.style.transform = `translate3d(${s.cx - v.larg / 2}px,${s.cy - v.alt / 2}px,${-s.puxa - s.R}px) rotateZ(${-s.tomba}rad) translateY(${-s.R * Math.sin(s.inc)}px) rotateX(${-s.inc}rad) rotateY(${m}rad) translateZ(${(s.R + v.solta) * Math.cos((v.ate - v.de) / 2)}px)`; e.style.zIndex = i;
    }); for (let i = s.vis.length; i < els.length; i++) els[i].style.display = 'none';
  }; return G;
}

// ---------------------------------------------------------------- 5. palco
const ouvintes = {}; const avisa = (n, ...a) => (ouvintes[n] || []).forEach(f => { try { f(...a); } catch (e) { console.error(e); } });
let raiz, achaAnime = () => null, rotulo = 'Roleta de animes', el = {}, fundo, anel, montado = false;
const E = { P: [], T: 0, R: 900, Ralvo: 900, x: 0, v: 0, modo: 'livre', alvoX: 0, foco: null, girando: false, giro: 0, brilho: 0, px: 0, py: 0, mx: 0, my: 0, sobre: null, batida: 0 };
const L = { W: 0, H: 0 };
let raf = 0, ult = 0, ativo = true, naTela = true, coberto = false, relogio = 0, acum = 0;
const APERTO = .62; // os painéis do lado são faixas mais estreitas que o pôster; o da frente abre inteiro
const VAZIO = { fundo: '#1d2a5c', fundo2: '#101a42', sup: '#2d3b74', cor: '#6f86e8', luz: '#ffd98a', tinta: '#080e28', sobreCor: '#080e28' };
const paletaDe = k => achaAnime(k)?.p || E.paleta || VAZIO;

function mede() {
  const r = raiz.getBoundingClientRect(); if (!r.width || !r.height) return; const cs = getComputedStyle(raiz), num = (n, p) => { const v = parseFloat(cs.getPropertyValue(n)); return Number.isFinite(v) ? v : p; };
  const W = r.width, H = r.height, largo = W >= 820 && W / H > 1.05; Object.assign(L, { W, H, largo, topo: num('--palco-topo', 64) });
  L.pe = num('--palco-pe', largo ? H * .2 : W < 560 ? H * .36 : H * .27); const livre = H - L.topo - L.pe;
  if (largo) { L.alt = Math.min((H - L.topo) * .6, W * .38); L.cx = W * .53; L.cy = L.topo + (H - L.topo) * .43; }
  else { L.alt = Math.min(livre * .74, W * (W < 560 ? .9 : .7)); L.cx = W * (W < 560 ? .41 : .4); L.cy = L.topo + livre * .93 - L.alt * .54; }
  L.dist = Math.max(L.alt * 2.9, W * .95); const dpr = Math.min(devicePixelRatio || 1, 2); raio(); E.R = E.Ralvo;
  fundo?.mede(W, H, L.cx, L.cy); anel.mede(W, H, dpr, L.alt);
  const s = raiz.style; s.setProperty('--pl-pe', L.pe + 'px'); s.setProperty('--pl-cx', L.cx + 'px'); raiz.classList.toggle('pl-largo', largo);
  if (E.foco || !E.P.length) { compoeNome(true); poeGente(); } acorda();
}
const raio = () => { const n = E.P.filter(p => p.alvo > 0).length || MIN_PAINEIS; E.Ralvo = n * L.alt * POSTER * APERTO / TAU; };

function fatias(lista) {
  if (G) { G.depois = lista; return; } // no meio do giro a lista não muda: entra quando parar
  const n = divide(lista), antes = new Map(E.P.map(p => [p.id, p])), ids = new Set, primeira = !E.P.length;
  const P = n.p.map(f => { const id = f.k + '#' + f.c, v = antes.get(id), alvo = f.ate - f.de; ids.add(id); return { id, k: f.k, w: v ? v.w : primeira || poucoMov() ? alvo : 0, alvo, sobre: v?.sobre || 0 }; });
  const frente = E.P.length ? E.P[indiceVivo(E.x)] : null, fra = frente ? (mod(E.x, E.T) - frente.de) / (frente.ate - frente.de) : .5;
  if (n.p.length && !poucoMov()) E.P.forEach((v, i) => { if (ids.has(v.id) || v.w < .01 || !v.alvo) return; let j = i - 1; while (j >= 0 && !ids.has(E.P[j].id)) j--; const em = j < 0 ? 0 : P.findIndex(p => p.id === E.P[j].id) + 1; P.splice(em, 0, { ...v, alvo: 0 }); });
  E.P = P; soma(); raio(); if (primeira) E.R = E.Ralvo;
  if (!P.length) { const antigo = E.foco; E.foco = null; E.T = 0; E.x = 0; E.modo = 'livre'; if (montado) { compoeNome(); poeGente(); papel(); } if (antigo) avisa('foco', null); return acorda(); }
  const mesmo = (E.foco && P.find(p => p.k === E.foco && p.alvo)) || null, f = frente && P.find(p => p.id === frente.id && p.alvo) || mesmo;
  if (f) { E.x = f.de + (f.ate - f.de) * (f.id === frente?.id ? fra : .5); if (E.modo === 'leva') E.modo = 'livre'; E.ancora = { id: f.id, fra: f.id === frente?.id ? fra : .5 }; if (E.modo !== 'arrasta' && !E.girando) E.ancora.centra = true; focaSe(f.k, true); }
  else { const g = P.find(p => p.alvo); E.x = (g.de + g.ate) / 2; E.ancora = { id: g.id, fra: .5 }; focaSe(g.k, true); }
  carrega(); acorda();
}
// imagens: a da frente primeiro, depois as vizinhas
function carrega() { const d = p => Math.abs(volta((p.de + p.ate) / 2 - E.x)); [...E.P].sort((a, b) => d(a) - d(b)).forEach(p => { const a = achaAnime(p.k); if (a) anel?.pede(a, p.k === E.foco); }); }
function soma() { let t = 0; for (const p of E.P) { p.de = t; p.ate = t += p.w; } E.T = t; }
// termina na hora a animação das fatias, sem tirar da frente o ponto que está nela
function assenta() { if (!E.P.some(p => p.w !== p.alvo)) return; const v = E.P[indiceVivo(E.x)], fra = E.ancora?.id === v.id ? E.ancora.fra : (mod(E.x, E.T) - v.de) / (v.ate - v.de); for (const p of E.P) p.w = p.alvo; E.P = E.P.filter(p => p.alvo); soma(); raio(); const n = E.P.find(p => p.id === v.id); E.x = n ? n.de + (n.ate - n.de) * fra : mod(E.x, E.T); }
const indiceVivo = x => { const t = mod(x, E.T), i = E.P.findIndex(p => t >= p.de && t < p.ate); return i < 0 ? Math.max(0, E.P.length - 1) : i; };
const volta = d => { const m = mod(d, E.T); return m > E.T / 2 ? m - E.T : m; };

// troca de foco: no máximo três por segundo, com a última sempre valendo
let tFoco = 0, pendFoco = 0;
function focaSe(k, ja) {
  clearTimeout(pendFoco); if (k === E.foco || !k) return; const espera = ja ? 0 : 340 - (performance.now() - tFoco);
  if (espera > 0) { pendFoco = setTimeout(() => { if (!E.girando) focaSe(E.P.length && E.modo !== 'leva' ? E.P[indiceVivo(E.x)].k : k); }, espera); return; }
  tFoco = performance.now(); E.foco = k; mundo(k); avisa('foco', k);
}
function mundo(k, o = {}) {
  papel(k, o); if (o.soCor) return; compoeNome(o.seco); poeGente(); rotula();
}
function papel(k = E.foco, o = {}) {
  const p = paletaDe(k); E.paleta = p; E.cF = hex(p.fundo); if (!montado) return; const s = raiz.style; s.setProperty('--pl-fundo', p.fundo); s.setProperty('--pl-fundo2', p.fundo2); s.setProperty('--pl-cor', p.cor); s.setProperty('--pl-luz', p.luz); s.setProperty('--pl-sup', p.sup);
  if (o.soCor) fundo?.segue(p); else fundo?.troca(p, ajuste(k).trama, poucoMov() || !k || !E.estreia); if (k && !E.estreia) E.estreia = performance.now(); acorda();
}
function rotula() { const a = achaAnime(E.foco), t = el.toque, ks = [...new Set(E.P.filter(p => p.alvo).map(p => p.k))], i = ks.indexOf(E.foco); if (!t) return; t.setAttribute('aria-valuemin', 1); t.setAttribute('aria-valuemax', Math.max(1, ks.length)); t.setAttribute('aria-valuenow', i + 1 || 1); t.setAttribute('aria-valuetext', a ? `${a.t}, ${i + 1} de ${ks.length}` : 'Nenhum anime na roleta'); }

// ---------- laço
const ligado = () => montado && L.W && !coberto && !document.hidden && (naTela || E.girando);
function acorda() { ativo = true; if (!raf && ligado()) { ult = performance.now(); raf = requestAnimationFrame(quadro); } }
let lento = 0;
function quadro(agora) {
  raf = 0; if (!ligado()) return; const ms = agora - ult; if (!ativo && ms < 30) { raf = requestAnimationFrame(quadro); return; } // parado: cerca de 30 por segundo
  ult = agora; const dt = lim(ms / 1000, .001, .05), rm = poucoMov(); relogio += rm ? 0 : dt; let mexe = false;
  // telas lentas: baixa a resolução do anel em vez de perder quadros
  if (ativo && ms < 200) { lento = lento * .94 + ms * .06; if (lento > 24 && anel.custo > .55 && agora - acum > 900) { acum = agora; anel.custo *= .8; anel.ajusta(); lento = 16; } }
  // fatias mudando de tamanho
  if (E.P.some(p => p.w !== p.alvo)) {
    const t = rm ? 1 : 1 - Math.exp(-dt * 9); for (const p of E.P) { p.w = Math.abs(p.w - p.alvo) < .004 ? p.alvo : mix(p.w, p.alvo, t); } const antes = E.P.length; E.P = E.P.filter(p => p.w > .004 || p.alvo); soma(); mexe = true;
    const a = E.ancora && E.P.find(p => p.id === E.ancora.id); if (a && !E.girando) { if (E.ancora.centra) E.ancora.fra = mix(E.ancora.fra, .5, t); E.x = a.de + (a.ate - a.de) * E.ancora.fra; } if (antes !== E.P.length) raio();
  } else if (E.ancora) { const a = E.ancora; E.ancora = null; if (a.centra && E.modo === 'livre' && Math.abs(a.fra - .5) > .01) centra(); }
  if (Math.abs(E.R - E.Ralvo) > .5) { E.R = mix(E.R, E.Ralvo, 1 - Math.exp(-dt * 8)); mexe = true; } else E.R = E.Ralvo;
  // movimento do anel
  const um = E.T / (E.P.length || 1); let pv = 0;
  if (E.modo === 'gira') { passoGiro(agora); mexe = true; pv = E.v / um; }
  else if (E.modo === 'leva') { const w = 7.5, a = E.x - E.alvoX, b = E.v + w * a, e = Math.exp(-w * dt); E.x = E.alvoX + (a + b * dt) * e; E.v = (E.v - w * b * dt) * e; pv = E.v / um; mexe = true; passa(); if (Math.abs(E.x - E.alvoX) < um * .0008 && Math.abs(E.v) < um * .01) { E.x = mod(E.alvoX, E.T); E.v = 0; E.modo = 'livre'; } }
  else if (E.modo === 'arrasta') { pv = E.v / um; E.v *= Math.exp(-dt * 10); mexe = true; }
  // câmera, ponteiro e música
  const s3 = 1 - Math.exp(-dt * 5), nv = window.Musica?.nivel?.() || null, toca = nv && window.Musica.tocando !== false; E.px = mix(E.px, rm ? 0 : E.mx, s3); E.py = mix(E.py, rm ? 0 : E.my, s3); if (Math.abs(E.px - E.mx) + Math.abs(E.py - E.my) > .004 && !rm) mexe = true;
  const bat = rm || !toca ? 0 : lim(nv.batida || 0, 0, 1); if (bat > .6 && E.batida < .4 && agora - (E.tOnda || 0) > 320) { E.tOnda = agora; fundo?.pulsa(.35 + bat * .4); } const b1 = Math.max(bat, E.batida * Math.exp(-dt * 7)); if (Math.abs(b1 - (E.bEscrita ?? -1)) > .012) { raiz.style.setProperty('--batida', b1.toFixed(3)); E.bEscrita = b1; } E.batida = b1;
  // estreia: o anel chega girando de longe, uma vez só
  E.chega = rm || !E.estreia ? 0 : Math.pow(1 - lim((agora - E.estreia) / 1700, 0, 1), 3); if (E.chega) mexe = true;
  E.brilho *= Math.exp(-dt * 3.2); if (E.brilho > .01) mexe = true;
  for (const p of E.P) { const a = p.id === E.sobre && !E.girando ? 1 : 0; if (Math.abs(p.sobre - a) > .004) { p.sobre = mix(p.sobre, a, 1 - Math.exp(-dt * 12)); mexe = true; } else p.sobre = a; }
  const cena = monta3D(pv, rm); anel.desenha(cena); if (cena.chegando) mexe = true;
  if (fundo) { fundo.risco = E.giro; fundo.desliza += dt * E.giro * 2600; if (E.giro > .001 || fundo.vivo()) mexe = true; fundo.anda(rm ? 1 : dt); fundo.desenha(relogio + 40, rm || !toca ? 0 : nv.grave || 0); }
  poeDOM(cena, agora, rm); ativo = mexe; if (!rm || mexe) raf = requestAnimationFrame(quadro);
}
// posição de cada painel neste instante, de trás para a frente
function monta3D(pv, rm) {
  const { R } = E, respira = rm || E.girando || E.modo !== 'livre' ? 0 : 1; E.resp = mix(E.resp || 0, respira, .04);
  const ch = E.chega || 0, yaw = Math.sin(relogio * .55) * .02 * E.resp - E.px * .03 + ch * 2.4, g = Math.max(E.giro, ch * .9), s = { cx: mix(L.cx, L.W * .5, g), cy: L.cy + g * L.H * .02, R, dist: L.dist, puxa: g * L.dist * (L.largo ? .36 : .5) + (E.mergulho || 0), inc: .03 + g * .17 + E.py * .014 + Math.sin(relogio * .4) * .004 * E.resp, tomba: (L.largo ? -.022 : -.018) - g * .085, fundo: corViva(), borra: Math.abs(pv) / 60 * 1.1, larg: L.alt * POSTER * APERTO, brilho: E.brilho, vis: [] }; s.fundoCss = E.paleta?.fundo;
  const P = E.P.length ? E.P : VAZIOS, T = E.P.length ? E.T : MIN_PAINEIS, x = E.P.length ? E.x : 0, calma = 1 - lim(Math.abs(pv) / 3, 0, 1), alt = L.alt;
  const f = E.P.length ? E.P[indiceVivo(x)] : P[0], meio = p => { const m = mod((p.de + p.ate) / 2 - x, T); return m > T / 2 ? m - T : m; }, meiaF = (f.ate - f.de) / 2, o = Math.abs(meio(f)) / meiaF, fo = (1 - suave(.74, 1, o)) * calma;
  const lf = (f.ate - f.de) / T * TAU * R, abre = (Math.max(lf, alt * POSTER) * 1.06 - lf) / R / 2 * fo, folga = 5 / R, mf = meio(f), lim2 = g > .02 ? 4 : 1.75;
  for (const p of P) {
    if (p.ate - p.de < .004) continue; const m = meio(p); let a = m / T * TAU, h = (p.ate - p.de) / T * TAU / 2; const eu = p === f; if (eu) h += abre; else a += Math.sign(volta2(m - mf, T) || 1) * abre;
    a += yaw; if (Math.abs(a) - h > lim2) continue; const an = achaAnime(p.k) || { k: p.k, t: p.k, p: E.paleta || VAZIO, novo: true, vazio: !p.k }; if (!an.p) continue;
    const cres = eu ? 1 + .075 * fo : 1, c = Math.cos(a); s.vis.push({ p, a: an, de: a - h + folga, ate: a + h - folga, meio: a, larg: (h - folga) * 2 * R, alt: alt * cres, solta: (eu ? alt * .07 * fo : 0) + p.sobre * alt * .035, foco: eu ? Math.max(fo, p.sobre * .3) : p.sobre * .5, z: c, verso: c < -.32, sup: an.sup3 ||= hex(an.p.sup) });
  }
  s.vis.sort((a, b) => (a.p === f) - (b.p === f) || a.z - b.z); E.cena = s; return s;
}
const volta2 = (d, T) => { const m = mod(d, T); return m > T / 2 ? m - T : m; };
const VAZIOS = Array.from({ length: MIN_PAINEIS }, (_, i) => ({ id: 'v' + i, k: '', de: i - .5, ate: i + .5, sobre: 0 }));
const corViva = () => fundo ? fundo.B.slice(0, 3) : E.cF || hex(VAZIO.fundo);
function projeta(s, ang, y, r = s.R) {
  let X = r * Math.sin(ang), Z = r * Math.cos(ang), Y = y; const ci = Math.cos(s.inc), si = Math.sin(s.inc), ct = Math.cos(s.tomba), st = Math.sin(s.tomba); [Y, Z] = [Y * ci - Z * si, Y * si + Z * ci]; Z -= s.R; Y += s.R * si; [X, Y] = [X * ct - Y * st, X * st + Y * ct];
  const e = s.dist / (s.dist + s.puxa - Z); return [s.cx + X * e, s.cy - Y * e, e];
}
const cantos = (s, v) => { const r = s.R + v.solta, h = v.alt / 2; return [projeta(s, v.de, h, r), projeta(s, v.ate, h, r), projeta(s, v.ate, -h, r), projeta(s, v.de, -h, r)]; };
function painelEm(x, y) {
  const s = E.cena; if (!s || !E.P.length) return null; for (let i = s.vis.length - 1; i >= 0; i--) { const v = s.vis[i]; if (v.verso) continue; const c = cantos(s, v); let d = true; for (let j = 0; j < 4; j++) { const a = c[j], b = c[(j + 1) % 4]; if ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]) < 0) { d = false; break; } } if (d) return v; } return null;
}
function retanguloDaFrente() { const s = E.cena, v = s?.vis[s.vis.length - 1]; if (!v) return null; const c = cantos(s, v), x0 = Math.min(c[0][0], c[3][0]), x1 = Math.max(c[1][0], c[2][0]), m = (v.de + v.ate) / 2, t = projeta(s, m, v.alt / 2, s.R + v.solta)[1], b = projeta(s, m, -v.alt / 2, s.R + v.solta)[1]; return { x: x0, y: t, w: x1 - x0, h: b - t }; }

let agulhaY = -1, pancada = 0;
function poeDOM(s, agora, rm) {
  const v = s.vis[s.vis.length - 1]; if (v) { const r = retanguloDaFrente(); pancada *= .86; if (Math.abs(pancada) > .01) ativo = true; const y = r.y - 6; el.agulha.style.transform = `translate3d(${s.cx.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(pancada * -26).toFixed(2)}deg)`; if (el.toque.matches(':focus-visible')) { const t = el.moldura.style; t.transform = `translate3d(${r.x - 8}px,${r.y - 8}px,0)`; t.width = r.w + 16 + 'px'; t.height = r.h + 16 + 'px'; } }
  el.agulha.style.opacity = E.P.length ? 1 : 0;
  const px = E.px, py = E.py; el.nome.style.transform = `translate3d(${(px * 16).toFixed(1)}px,${(py * 8).toFixed(1)}px,0)`; el.gente.style.transform = `translate3d(${(-px * 20).toFixed(1)}px,${(Math.abs(py) * 6 + Math.sin(relogio * .8) * 2 + 2).toFixed(1)}px,0)`;
}

// ---------- entrada: arrastar com inércia e encaixe, clique, teclado
function leva(x, v = 0) { E.alvoX = x; E.v = v; E.modo = 'leva'; E.ancora = null; if (poucoMov()) { E.x = mod(x, E.T); E.v = 0; E.modo = 'livre'; } acorda(); }
function centra() { if (!E.P.length) return; const p = E.P[indiceVivo(E.x)]; leva(E.x + volta((p.de + p.ate) / 2 - E.x)); }
let ultIdx = null, tTique = 0;
// cada painel que cruza a agulha dá um tique
function passa(vol = .45) { const i = E.P[indiceVivo(E.x)]?.id; if (i === ultIdx) return false; const primeiro = ultIdx === null; ultIdx = i; const agora = performance.now(); if (primeiro || agora - tTique < 42) return false; tTique = agora; pancada = lim(Math.sign(E.v || 1), -1, 1); som('tique', { vol, tom: 1 }); avisa('tique', E.P[indiceVivo(E.x)].k); return true; }
function leveAte(k, o = {}) {
  if (E.girando || !E.P.length) return false; assenta(); const c = E.P.filter(p => p.k === k && p.alvo); if (!c.length) return false; let m = null, d = Infinity; for (const p of c) { const r = volta((p.de + p.ate) / 2 - E.x); if (Math.abs(r) < Math.abs(d)) { d = r; m = p; } }
  if (o.suave === false) { E.x = mod(E.x + d, E.T); E.v = 0; E.modo = 'livre'; E.ancora = null; ultIdx = null; acorda(); } else leva(E.x + d, E.modo === 'leva' ? E.v : 0); focaSe(k, true); return true;
}
function passo(n) { if (E.girando || !E.P.length) return; assenta(); const base = E.modo === 'leva' ? E.alvoX : E.x; let i = indiceVivo(base); const l = E.P.length; i = mod(i + n, l); const p = E.P[i]; let d = volta((p.de + p.ate) / 2 - base); if (n > 0 && d < 0) d += E.T; if (n < 0 && d > 0) d -= E.T; leva(base + d, E.v); focaSe(p.k); }
function ouve() {
  const t = el.toque; let ar = null; const pos = e => { const r = raiz.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  t.addEventListener('pointerdown', e => { if (E.girando || !E.P.length || e.button) return; assenta(); const [x, y] = pos(e); ar = { id: e.pointerId, x0: x, y0: y, x, t: performance.now(), foi: 0, t0: performance.now(), mexeu: false }; });
  t.addEventListener('pointermove', e => {
    const [x, y] = pos(e); if (e.pointerType === 'mouse') { E.mx = lim(x / L.W * 2 - 1, -1, 1); E.my = lim(y / L.H * 2 - 1, -1, 1); if (!ar) { const v = painelEm(x, y); E.sobre = v?.p.id || null; t.style.cursor = v ? 'pointer' : 'grab'; } acorda(); }
    if (!ar || ar.id !== e.pointerId || E.girando) return; if (!ar.mexeu) { if (Math.abs(x - ar.x0) < 6) return; ar.mexeu = true; ar.x = x; E.modo = 'arrasta'; E.ancora = null; E.sobre = null; E.v = 0; t.classList.add('pl-arrasta'); try { t.setPointerCapture(e.pointerId); } catch { } }
    const agora = performance.now(), dx = -(x - ar.x) / E.R / TAU * E.T; E.x += dx; const dt = Math.max(1, agora - ar.t); E.v = mix(E.v, dx / dt * 1000, .45); ar.x = x; ar.t = agora; passa(); focaSe(E.P[indiceVivo(E.x)].k); acorda();
  });
  const solta = e => {
    if (!ar || ar.id !== e.pointerId) return; const a = ar; ar = null; t.classList.remove('pl-arrasta'); if (E.girando) return;
    if (a.mexeu) { if (performance.now() - a.t > 90) E.v = 0; const um = E.T / E.P.length, v = lim(E.v, -um * 26, um * 26), ate = E.x + v * .26, p = E.P[indiceVivo(ate)]; leva(ate + volta((p.de + p.ate) / 2 - ate), v); focaSe(p.k); return; }
    if (e.type !== 'pointerup') return; const [x, y] = pos(e), v = painelEm(x, y); if (!v) return; if (v.p.k === E.foco && v.p === E.P[indiceVivo(E.x)]) avisa('solta', v.p.k); else { leva(E.x + volta((v.p.de + v.p.ate) / 2 - E.x)); focaSe(v.p.k, true); }
  };
  t.addEventListener('pointerup', solta); t.addEventListener('pointercancel', solta); t.addEventListener('pointerleave', () => { E.mx = E.my = 0; E.sobre = null; acorda(); });
  t.addEventListener('keydown', e => { const k = e.key; if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === 'ArrowRight') passo(1); else if (k === 'ArrowLeft') passo(-1); else if (k === 'Home') leveAte(E.P.find(p => p.alvo)?.k); else if (k === 'End') leveAte(E.P.findLast(p => p.alvo)?.k); else if ((k === 'Enter' || k === ' ') && E.foco && !E.girando) avisa('solta', E.foco); else return; e.preventDefault(); });
  let roda = 0; t.addEventListener('wheel', e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || E.girando || !E.P.length) return; e.preventDefault(); roda += e.deltaX; if (Math.abs(roda) > 60) { passo(Math.sign(roda)); roda = 0; } }, { passive: false });
}

function monta(o) {
  if (montado) return; raiz = o.raiz; achaAnime = o.animes || achaAnime; if (typeof o.rotulo === 'string') rotulo = o.rotulo; raiz.classList.add('palco');
  raiz.innerHTML = `<canvas class="pl-fundo" aria-hidden="true"></canvas><div class="pl-nome" aria-hidden="true"></div><canvas class="pl-anel" aria-hidden="true"></canvas><svg class="pl-agulha" viewBox="0 0 40 46" width="40" height="46" aria-hidden="true"><path d="M8 12h24a3 3 0 0 1 2.700 4.300L22.600 43a2.900 2.900 0 0 1-5.200 0L5.300 16.300A3 3 0 0 1 8 12z"/></svg><div class="pl-sombra"></div><div class="pl-gente" aria-hidden="true"></div><div class="pl-veu"></div><div class="pl-toque" tabindex="0" role="slider" aria-label="${esc(rotulo)}" aria-roledescription="anel de pôsteres"></div><div class="pl-moldura"></div>`;
  for (const n of ['fundo', 'nome', 'anel', 'agulha', 'gente', 'toque', 'moldura']) el[n] = raiz.querySelector('.pl-' + n);
  try { fundo = criaFundo(el.fundo); } catch (e) { console.warn('Palco: fundo sem WebGL', e); } raiz.classList.toggle('pl-semgl', !fundo);
  try { anel = criaAnelGL(el.anel, acorda); } catch (e) { console.warn('Palco: anel sem WebGL', e); }
  if (anel) anel.quebrou = () => { anel = criaAnelCSS(el.anel); mede(); }; else anel = criaAnelCSS(el.anel);
  montado = true; ouve(); papel(E.foco, {}); mede();
  new ResizeObserver(() => { const r = raiz.getBoundingClientRect(); if (Math.abs(r.width - L.W) > .5 || Math.abs(r.height - L.H) > .5) mede(); }).observe(raiz);
  new IntersectionObserver(e => { naTela = e[e.length - 1].isIntersecting; if (naTela) acorda(); }).observe(raiz); document.addEventListener('visibilitychange', acorda); mqReduz.addEventListener?.('change', mede);
  if (E.P.length) { carrega(); rotula(); }
}

// ---------------------------------------------------------------- 6. letreiro e personagem
const regua = document.createElement('canvas').getContext('2d'); const largEm = (t, f) => { regua.font = `${f === 'Zen Kaku Gothic New' ? '900 ' : ''}100px "${f}", sans-serif`; return regua.measureText(t).width / 100; };
let vezNome = 0;
async function compoeNome(seco) {
  if (!montado || !L.W) return; const eu = ++vezNome, a = achaAnime(E.foco), velhos = [...el.nome.children], rm = poucoMov(), atual = velhos[velhos.length - 1]; if (atual?._k === E.foco && a && !seco && !E.semNome) return; const some = v => { v._k = null; if (seco || rm) return v.remove(); for (const l of v.querySelectorAll('span')) l.animate([{ opacity: 0, transform: 'translate3d(0,-14%,0)' }], { duration: 190, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => v.remove(), 210); };
  if (!a || (E.girando && E.semNome)) return velhos.forEach(some); const t = a.jc || (a.novo ? a.t : ''); if (!t) return velhos.forEach(some); const fonte = a.jc && a.fj ? a.fj : 'Zen Kaku Gothic New';
  try { await document.fonts.load(`${a.jc ? '' : '900 '}80px "${fonte}"`, t); } catch { } if (eu !== vezNome) return; [...el.nome.children].forEach(some);
  let linhas = !L.largo ? [[...t].slice(0, 14).join('')] : a.jc ? ajuste(a.k).linhas : null; // de pé, uma linha só no alto, como título de revista
  if (!linhas) { const c = [...t]; if (c.length < 4) linhas = [t]; else { const esp = t.indexOf(' ', Math.floor(c.length * .35)), m = esp > 0 ? esp : Math.ceil(c.length / 2); linhas = [t.slice(0, m).trim(), t.slice(m).trim().slice(0, 14)]; } }
  const { W, H, topo } = L, b = document.createElement('div'); b.className = 'pl-bloco'; b._k = a.k; if (!a.jc) b.style.fontWeight = 900; b.style.fontFamily = `"${fonte}", "Zen Kaku Gothic New", sans-serif`; const lg = linhas.map(l => Math.max(.6, largEm(l, fonte))); let n = 0;
  linhas.forEach((l, i) => {
    const d = document.createElement('div'); d.className = 'pl-linha'; d.innerHTML = [...l].map(c => `<span style="--i:${n++}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join(''); const s = d.style;
    if (L.largo) { // duas linhas: a primeira sai pela esquerda, a segunda pela direita
      const fs = Math.min((H - topo) * .56, W * 1.02 / lg[i]), lw = fs * lg[i]; s.fontSize = fs + 'px'; s.left = (i ? W - lw + fs * .07 : -fs * .07) + 'px'; s.top = (i ? topo + (H - topo) * .5 + ((H - topo) * .5 - fs) * .3 : topo + ((H - topo) * .5 - fs) * .35) + 'px';
    } else { const fs = Math.min((H - L.pe - topo) * .36, W * 1.07 / lg[i]), tp = L.cy - L.alt * .54; s.fontSize = fs + 'px'; s.left = (W - fs * lg[i]) / 2 + 'px'; s.top = Math.max(topo - 8, tp - fs * (lg[i] > 4.5 ? 1.02 : .8)) + 'px'; }
    b.append(d);
  }); el.nome.append(b);
  if (!seco && !rm) b.querySelectorAll('span').forEach((s, i) => s.animate([{ opacity: 0, transform: `translate3d(${i % 2 ? 6 : -6}%,42%,0) rotate(${i % 2 ? 5 : -5}deg)` }, { opacity: 1, offset: .35 }, { opacity: 1, transform: 'none' }], { duration: 620, delay: 90 + i * 45, easing: 'cubic-bezier(.16,1.15,.3,1)', fill: 'backwards' }));
}
let vezGente = 0; const url = (k, n) => achaAnime(k)?.extra ? `img/p_${k}.jpg` : `img/u_${k}_${n}.webp`;
// Quadro de mangá: um recorte inclinado, de borda seca, que esconde as bordas esfumadas do desenho (6% dos lados, 3,5% no topo).
// Os de corpo inteiro e os grupos ficam soltos (livre) e podem passar da moldura.
function emQuadro(k, n, img, livre, so) {
  const d = document.createElement('div'), c = ajuste(k)['q' + n][2]; d.className = 'qd' + (livre ? ' qd-livre' : '') + (so ? ' qd-so' : ''); d._k = k; d._n = n; d._img = img; img.alt = ''; img.draggable = false; d.style.setProperty('--qd-tom', `var(--qd-${c})`);
  const v = document.createElement('div'); v.className = 'qd-corte'; const p = document.createElement('div'); p.className = 'qd-papel'; v.append(p); d.append(v); (livre ? d : p).append(img); return d;
}
// põe o rosto dentro do recorte de w por h; devolve nada, só mede a imagem
function enquadra(d, w, h, desvio = 0) { // desvio: quanto o centro visível do recorte foge do meio
  const i = d._img, iw = i.naturalWidth, ih = i.naturalHeight, s = i.style; if (d.classList.contains('qd-livre')) { const e = Math.min(h / ih, w / iw); s.width = iw * e + 'px'; s.height = ih * e + 'px'; s.left = (w - iw * e) / 2 + desvio + 'px'; s.top = h - ih * e + 'px'; return; }
  const [fx, fy] = ajuste(d._k)['q' + d._n], lado = .065, topo = .04, e = Math.max(w / iw / (1 - lado * 2), h / ih / (1 - topo)), cw = w / iw / e, ch = h / ih / e, x = lim(fx - cw / 2 - desvio / iw / e, lado, 1 - lado - cw), y = lim(fy - ch * .47, topo, 1 - ch);
  s.width = iw * e + 'px'; s.height = ih * e + 'px'; s.left = -x * iw * e + 'px'; s.top = -y * ih * e + 'px';
}
// Source, horizontal center, hairline and visible height (fractions of the original).
const portraits = {
  blackbullet: ['stage/blackbullet.png', .195, .058, .265],
  charlotte: ['stage/charlotte.png', .463, .017, .49],
  deathparade: ['stage/deathparade.png', .51, 0, .375],
  dxd: ['stage/dxd.png', .51, .03, .475],
  foolnight: ['stage/foolnight.webp', .50, .038, .38],
  fournin: ['stage/fournin.png', .47, 0, .485],
  fourseasons: ['stage/fourseasons.png', .51, .09, .525],
  greatpretender: ['stage/greatpretender.png', .50, .065, .36],
  hinamatsuri: ['stage/hinamatsuri.png', .225, .06, .51],
  insomnia: ['u_insomnia_1.webp', .5, 0, .97],
  lv1maou: ['stage/lv1maou.png', .51, .019, .46],
  maoujou: ['u_maoujou_1.webp', .5, 0, .62],
  megane: ['stage/megane.png', .5, 0, .48],
  oddtaxi: ['stage/oddtaxi.webp', .5, 0, .84],
  overgeared: ['stage/overgeared.png', .45, .022, .96],
  principal: ['stage/principal.webp', .5, .02, .55],
  remake: ['stage/remake.png', .455, .045, .44],
  sakamoto: ['u_sakamoto_2.webp', .5, 0, .76],
  trinityseven: ['stage/trinityseven.png', .40, 0, .45],
  zetsubou: ['u_zetsubou_1.webp', .5, 0, .5]
};

function portraitFor(a) {
  return a && !a.novo && Object.hasOwn(portraits, a.k) ? portraits[a.k] : null;
}

async function poeGente() {
  if (!montado || !L.W) return;
  const turn = ++vezGente, k = E.foco, a = achaAnime(k), reduced = poucoMov();
  const current = el.gente.lastElementChild;
  if (current && current.dataset.anime === k && !E.semNome && !current.exiting) return medeGente(current);
  for (const old of [...el.gente.children]) {
    if (old.exiting) continue;
    old.exiting = true;
    if (reduced) old.remove();
    else old.animate([{ opacity: 0, transform: 'translateX(8%)' }],
      { duration: 150, easing: 'ease-in', fill: 'forwards' }).onfinish = () => old.remove();
  }
  if (!a || E.semNome) return;
  const card = document.createElement('div');
  card.className = 'stage-art';
  card.dataset.anime = k;
  card.innerHTML = '<div class="stage-panel"></div><div class="stage-window"></div><i></i>';
  const windowArt = card.querySelector('.stage-window');
  const art = portraitFor(a);
  const sources = [];
  if (art) sources.push('img/' + art[0]);
  if (temArte(a)) sources.push('img/b_' + k + (a.extra ? '.jpg' : '.webp'), 'img/p_' + k + (a.extra ? '.jpg' : '.webp'));
  for (const src of sources) {
    const img = new Image();
    img.alt = '';
    img.draggable = false;
    img.src = src;
    try { await img.decode(); } catch { if (turn !== vezGente) return; continue; }
    if (turn !== vezGente) return;
    if (art && src === 'img/' + art[0]) {
      const [, center, top, height] = art;
      img.style.height = 96 / height + '%';
      img.style.top = 3 - 96 * top / height + '%';
      img.style.transform = 'translateX(-' + center * 100 + '%)';
    } else {
      card.classList.add('stage-scene');
      img.style.objectPosition = 100 * ajuste(k).banner + '% 35%';
    }
    windowArt.append(img);
    break;
  }
  if (!windowArt.firstChild) {
    card.classList.add('stage-type');
    windowArt.textContent = a.t;
  }
  medeGente(card);
  el.gente.append(card);
  if (!reduced) card.animate([
    { opacity: 0, transform: 'translate3d(14%,4%,0) rotate(3deg) scale(.95)' },
    { opacity: 1, offset: .42 },
    { opacity: 1, transform: 'none' }
  ], { duration: 420, easing: 'cubic-bezier(.17,.82,.24,1)' });
}

function medeGente(card) {
  const { W, H, topo, pe, largo, cx, cy, alt } = L;
  const edge = largo ? cx + alt * POSTER * .54 : Math.min(W * .58, cx + alt * POSTER * .46);
  const gap = largo ? Math.max(24, W * .035) : 5;
  const space = W - edge - gap;
  const limit = largo ? H - pe - 118 : H - pe + 5;
  const h = Math.min(limit - topo - 8, space * 1.28, largo ? 680 : alt * .91);
  const w = Math.min(space, h * 1.04);
  const x = edge + (space - w) * .53;
  const y = Math.max(topo + 4, Math.min(limit - h, cy - h * .56 + (largo ? 0 : alt * .24)));
  Object.assign(card.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
}

// ---------------------------------------------------------------- 7. giro
let G = null;
function gira({ k, pos, lista, from }, { reduzido, start = performance.now() } = {}) {
  if (G) return G.prom; const rapido = reduzido ?? poucoMov(); if (lista) fatias(lista); assenta(); raio(); E.ancora = null; E.x = mod(E.x, E.T);
  const d = { T: E.T, p: E.P };
  E.x = destino(d, from, .5) ?? E.x;
  const tr = trajeto(d, E.x, k, pos); if (!tr) return Promise.reject(new Error('Palco: anime fora da lista'));
  const g = G = { k, pos, tr, rapido, t0: start, tCor: 0 }; if (rapido) { const dx = volta(tr.alvo - E.x); g.x0 = E.x; g.x1 = E.x + dx; g.t0 += (tr.dur - .6) * 1000; g.dur = .6; } else g.dur = tr.dur;
  E.girando = true; E.modo = 'gira'; E.sobre = null; ultIdx = null; clearTimeout(pendFoco); raiz.classList.add('pl-gira'); el.toque.setAttribute('aria-disabled', 'true'); const portrait = portraitFor(achaAnime(k)); if (portrait) new Image().src = 'img/' + portrait[0];
  if (!rapido) { E.semNome = true; compoeNome(); poeGente(); fundo?.troca(E.paleta, TRAMA_GIRO); som('arranque'); }
  g.prom = new Promise(r => { g.fim = r; }); g.relogio = setTimeout(() => chega(g), Math.max(0, g.t0 + g.dur * 1000 - performance.now()) + 120); acorda(); return g.prom; // o relógio garante o fim com a aba oculta
}
function passoGiro(agora) {
  const g = G; if (!g) { E.modo = 'livre'; return; } const t = (agora - g.t0) / 1000, um = E.T / E.P.length;
  if (g.rapido) { const u = suave(0, g.dur, t); E.x = mix(g.x0, g.x1, u); E.v = 0; if (t >= g.dur) chega(g); return; }
  if (t >= g.dur) return chega(g); if (!g.subiu && t > g.dur - 1.9) { g.subiu = true; som('subida'); }
  const v = g.tr.vel(t), pps = g.tr.V * v / um; E.x = g.tr.em(t); E.v = g.tr.V * v; E.giro = suave(g.dur * .03, 1.5, t) * suave(.02, .34, v + (t < 1.5 ? 1 : 0)); E.mergulho = -L.dist * .07 * suave(3.2, g.dur, t) * (1 - E.giro);
  const k = E.P[indiceVivo(E.x)].k; if (t > .55) passa(lim(.35 + (1 - v) * .55, 0, 1));
  if (k !== E.foco && t > .7 && agora - g.tCor > 360) {
    g.tCor = agora; tFoco = agora; E.foco = k;
    if (t > 3 && pps < 2.6) { E.semNome = false; mundo(k); } else papel(k, { soCor: true }); avisa('foco', k);
  } else if (t > 3 && pps < 2.6 && E.semNome) { E.semNome = false; mundo(E.foco); }
}
function chega(g) {
  if (G !== g) return; G = null; clearTimeout(g.relogio); E.x = mod(g.tr.alvo, E.T); E.v = 0; E.giro = 0; E.modo = 'livre'; E.girando = false; E.semNome = false; E.brilho = 1; raiz.classList.remove('pl-gira'); el.toque.removeAttribute('aria-disabled');
  const mudou = E.foco !== g.k; E.foco = g.k; tFoco = performance.now(); mundo(g.k); if (mudou) avisa('foco', g.k); fundo?.pulsa(1.1); som('impacto'); if (!g.rapido) { const de = E.mergulho || 0, t0 = performance.now(), volta = () => { const u = suave(0, 900, performance.now() - t0); E.mergulho = G ? 0 : de * (1 - u); if (u < 1 && !G) { acorda(); requestAnimationFrame(volta); } }; volta(); }
  avisa('para', g.k); setTimeout(() => { if (E.girando) return; if (g.depois) fatias(g.depois); if (E.modo === 'livre') centra(); }, 1400); acorda(); g.fim(g.k);
}

// ---------------------------------------------------------------- 8. revelação do sorteado
let RV = null;
// quebra o título em linhas e acha o maior corpo que cabe na caixa
function ajustaTitulo(t, fonte, larg, alt, teto, maxLinhas) {
  const p = String(t).split(/\s+/).filter(Boolean), dois = String(t).match(/^(.+:)\s+(.+)$/); let melhor = { corpo: 0, linhas: [t] };
  // fonte de largura fixa tem espaço largo demais entre palavras: aperta
  const esp = largEm(' ', fonte) || .25, ws = esp > .5 ? .34 - esp : 0, largL = x => largEm(x, fonte) + ws * (x.split(' ').length - 1);
  for (let n = 1; n <= Math.min(maxLinhas, p.length); n++) {
    const w = p.map(x => largEm(x, fonte)), sp = esp + ws, tot = w.reduce((a, b) => a + b, 0) + sp * (p.length - 1); let lo = Math.max(...w, tot / n), melhorL = null;
    for (let m = lo; m <= tot + .01; m += Math.max(.05, tot * .01)) { const l = [[]]; let c = 0; p.forEach((x, i) => { if (c && c + sp + w[i] > m + .001) { l.push([]); c = 0; } c += (c ? sp : 0) + w[i]; l[l.length - 1].push(x); }); if (l.length <= n) { melhorL = { linhas: l.map(x => x.join(' ')), m }; break; } }
    if (!melhorL) continue; const maior = Math.max(...melhorL.linhas.map(largL)), corpo = Math.min(teto, larg / maior, alt / (melhorL.linhas.length * 1.04)); if (corpo > melhor.corpo * 1.06) melhor = { corpo, linhas: melhorL.linhas };
  }
  // título com dois-pontos quebra ali, se não custar muito tamanho
  if (dois && maxLinhas > 1) { const l = dois.slice(1, 3), corpo = Math.min(teto, larg / Math.max(...l.map(largL)), alt / 2.08); if (corpo > melhor.corpo * .8) melhor = { corpo, linhas: l }; }
  // letras com cauda comprida passam da linha: diz quanto, para o texto de baixo não encostar
  const m = (regua.font = `${fonte === 'Zen Kaku Gothic New' ? '900 ' : ''}${melhor.corpo}px "${fonte}", sans-serif`, l => regua.measureText(l)), pri = m(melhor.linhas[0]), ult = m(melhor.linhas[melhor.linhas.length - 1]), lh = melhor.corpo * 1.04, base = (lh - pri.fontBoundingBoxAscent - pri.fontBoundingBoxDescent) / 2 + pri.fontBoundingBoxAscent;
  return { ...melhor, ws, sobraCima: Math.max(0, pri.actualBoundingBoxAscent - base) || 0, sobraBaixo: Math.max(0, ult.actualBoundingBoxDescent - (lh - base)) || 0 };
}
async function revela(a, { html = '', fechar } = {}) {
  if (RV) await fechaRevela(); const rm = poucoMov(), art = temArte(a), p = a.p, fonte = a.fl || 'Zen Kaku Gothic New', aj = ajuste(a.k), d = document.createElement('dialog'); d.className = 'revela' + (art ? '' : ' rv-semarte'); d.setAttribute('aria-label', 'Saiu ' + a.t);
  for (const [n, c] of Object.entries({ fundo: p.fundo, fundo2: p.fundo2, sup: p.sup, cor: p.cor, luz: p.luz, tinta: p.tinta, 'sobre-cor': p.sobreCor })) d.style.setProperty('--rv-' + n, c);
  d.innerHTML = `<div class="rv-cena" aria-hidden="true"><div class="rv-poster"></div><div class="rv-campo"></div><canvas class="rv-trama"></canvas>${art ? `<div class="rv-faixa"><div class="rv-vao"><img alt="" src="img/b_${a.k}.${a.extra?'jpg':'webp'}"></div></div>` : ''}</div><div class="rv-base"><div class="rv-chao"></div><div class="rv-dentro"><h2 class="rv-titulo" aria-label="${esc(a.t)}"></h2><div class="rv-html">${html}</div></div></div><canvas class="rv-papel" aria-hidden="true"></canvas><button type="button" class="rv-x" aria-label="${typeof fechar === 'string' ? esc(fechar) : 'Fechar'}"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>`;
  const q = s => d.querySelector(s), eu = RV = { d, anims: [], pronto: false, partes: null, raf: 0 }; eu.prom = new Promise(r => { eu.fim = () => { r(); if (typeof fechar === 'function') fechar(); }; });
  const r = montado && E.foco === a.k && naTela && raiz.getBoundingClientRect().bottom > 80 ? retanguloDaFrente() : null, rr = raiz?.getBoundingClientRect(), W = innerWidth, H = innerHeight, o = r ? { x: r.x + rr.left, y: r.y + rr.top, w: r.w, h: r.h } : { x: W / 2 - 90, y: H / 2 - 135, w: 180, h: 270 };
  const ps = q('.rv-poster'); if (art) ps.style.backgroundImage = `url(img/p_${a.k}.${a.extra?'jpg':'webp'})`; Object.assign(ps.style, { left: o.x + 'px', top: o.y + 'px', width: o.w + 'px', height: o.h + 'px' });
  if (art && !a.extra && !a.posterOnly) for (const n of [2, 1]) { const i = new Image; i.src = url(a.k, n); const x = emQuadro(a.k, n, i, INTEIROS.has(a.k + '_' + n) || GRUPOS.has(a.k + '_' + n)); x.classList.add('rv-q', 'rv-q' + n); q('.rv-cena').append(x); }
  document.body.append(d); try { await Promise.race([Promise.all([document.fonts.load(`80px "${fonte}"`, a.t).catch(() => { }), ...[...d.querySelectorAll('.rv-cena img')].map(i => i.decode().catch(() => { }))]), new Promise(r => setTimeout(r, 1500))]); } catch { }
  if (RV !== eu) return eu.prom; d.showModal(); d.focus?.(); coberto = !!rm; document.documentElement.classList.add('rv-aberta');
  try { window.Musica?.toca?.(a.k, { motivo: 'premio' }); } catch { } som('fanfarra', { vol: .9 });
  // medidas
  const mede2 = () => {
    const W = d.clientWidth, H = d.clientHeight, largo = W >= 820, t = q('.rv-titulo'), est = getComputedStyle(q('.rv-dentro')), wt = q('.rv-dentro').clientWidth - parseFloat(est.paddingLeft) - parseFloat(est.paddingRight);
    const f = ajustaTitulo(a.t, fonte, wt * .985, largo ? H * .25 : H * .2, largo ? Math.min(H * .2, 190) : 92, largo ? 2 : 4), vis = t.dataset.l === f.linhas.join('|'); t.style.fontSize = f.corpo + 'px'; t.style.wordSpacing = f.ws + 'em'; t.style.marginTop = f.sobraCima + 'px'; t.style.marginBottom = f.sobraBaixo + (largo ? 18 : 14) + 'px'; t.style.fontFamily = `"${fonte}", "Zen Kaku Gothic New", sans-serif`; if (!a.fl) t.style.fontWeight = 900;
    if (!vis) { t.dataset.l = f.linhas.join('|'); let n = 0; t.innerHTML = f.linhas.map(l => `<span class="rv-linha" aria-hidden="true">${l.split(' ').map(w => `<span class="rv-pal">${[...w].map(c => `<b style="--i:${n++}">${esc(c)}</b>`).join('')}</span>`).join(' ')}</span>`).join(''); }
    const cena = H - q('.rv-base').offsetHeight, hc = cena + 30; d.style.setProperty('--rv-cena', hc + 'px'); tramaFixa(q('.rv-trama'), W, hc, p, aj.trama); if (!art) return;
    // página de mangá: dois quadros dos lados e o banner no meio; no celular, banner em cima e os dois embaixo
    const poe = (e, x, y, w, h, corte) => { Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' }); e.style.setProperty('--corte', `polygon(${corte.map(([a, b]) => `${a}px ${b}px`).join(',')})`); };
    const g = largo ? 12 : 8, q1 = q('.rv-q1'), q2 = q('.rv-q2'), fx = q('.rv-faixa'); let w2, w1, fw, fh;
    if (!q1 || !q2) {
      fw = W; fh = Math.max(1,hc);
      poe(fx, 0, 0, fw, fh, [[0,0],[fw,0],[fw,fh],[0,fh]]);
    } else if (largo) {
      const t = W * .07, a = W * .235, b = W * .675; // t: quanto as linhas inclinam de cima a baixo
      w2 = a + t / 2; poe(q2, 0, 0, w2, hc, [[0, 0], [a + t / 2, 0], [a - t / 2, hc], [0, hc]]);
      fw = b - a - g + t; fh = hc; poe(fx, a + g - t / 2, 0, fw, hc, [[t, 0], [fw, 0], [fw - t, hc], [0, hc]]);
      w1 = W - b - g + t / 2; poe(q1, b + g - t / 2, 0, w1, hc, [[t, 0], [w1, 0], [w1, hc], [0, hc]]); enquadra(q2, w2, hc, -t / 2); enquadra(q1, w1, hc, t / 2);
    } else {
      const y = hc * .4, t = W * .09, m = W * .46, h = hc - y - g, s = 12; fw = W; fh = y + s; poe(fx, 0, 0, W, fh, [[0, 0], [W, 0], [W, y - s], [0, y + s]]);
      w2 = m + t / 2; poe(q2, 0, y + g - s, w2, h + s, [[0, s * 2], [w2, s * 2 - w2 / W * s * 2], [m - t / 2, h + s], [0, h + s]]); w1 = W - m - g + t / 2; poe(q1, m + g - t / 2, y + g - s, w1, h + s, [[t, w1 / W * s * 2], [w1, 0], [w1, h + s], [0, h + s]]); enquadra(q2, w2, h + s, -t / 4); enquadra(q1, w1, h + s, t / 4);
    }
    const bi = fx.querySelector('img'), ar = bi.naturalWidth / bi.naturalHeight || 3, bw = Math.max(fw, fh * ar), bh = bw / ar; Object.assign(bi.style, { width: bw + 'px', height: bh + 'px', left: -lim(bw * aj.banner - fw / 2, 0, bw - fw) + 'px', top: -(bh - fh) * .25 + 'px' });
  }; mede2(); eu.ro = new ResizeObserver(() => { if (RV === eu) mede2(); }); eu.ro.observe(d);
  // entrada
  const an = (s, k, o) => { const e = typeof s === 'string' ? q(s) : s; if (!e) return null; const x = e.animate(k, { fill: 'both', ...o }); eu.anims.push(x); return x; }, escala = Math.max(W / o.w, H / o.h) * 1.06, peso = 'cubic-bezier(.2,1.1,.3,1)', saiF = 'cubic-bezier(.16,1,.3,1)';
  if (rm) { ps.style.opacity = 0; if (art) q('.rv-trama').style.opacity = 0; an(d, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 }); }
  else {
    an(ps, [{ transform: 'none' }, { transform: 'scale(.94)', offset: .22, easing: 'cubic-bezier(.7,0,.2,1)' }, { transform: `translate(${W / 2 - o.x - o.w / 2}px,${H * .46 - o.y - o.h / 2}px) scale(${escala})` }], { duration: 620 });
    an('.rv-campo', [{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 560, delay: 430, easing: 'cubic-bezier(.6,0,.25,1)' });
    an('.rv-trama', art ? [{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 1, offset: .6 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: art ? 900 : 300, delay: 840 }); // some no fim: entre os quadros fica a cor lisa
    if (art) { // cada quadro bate no lugar vindo de um lado, com a arte correndo ao contrário dentro dele
      const bate = (e, de, t, o = 520) => { an(e, [{ transform: de }, { transform: 'none' }], { duration: o, delay: t, easing: 'cubic-bezier(.15,.9,.2,1)' }); };
      const largo = W >= 820; bate('.rv-faixa', largo ? 'translateY(-102%)' : 'translateX(-102%)', 700); an('.rv-faixa img', [{ transform: largo ? 'translateY(46%) scale(1.2)' : 'translateX(40%) scale(1.2)' }, { transform: 'none' }], { duration: 1000, delay: 700, easing: saiF });
      bate('.rv-q2', 'translateX(-104%)', 900); an(q('.rv-q2')?._img, [{ transform: 'translateX(52%) scale(1.18)' }, { transform: 'none' }], { duration: 900, delay: 900, easing: saiF });
      bate('.rv-q1', 'translateX(106%)', 1080, 560); an(q('.rv-q1')?._img, [{ transform: 'translateX(-52%) scale(1.22)' }, { transform: 'none' }], { duration: 1000, delay: 1080, easing: saiF });
    }
    an('.rv-chao', [{ transform: 'translateY(102%)' }, { transform: 'none' }], { duration: 480, delay: 1080, easing: saiF });
    const ls = d.querySelectorAll('.rv-titulo b'), cada = Math.min(52, 620 / ls.length); ls.forEach((l, i) => an(l, [{ opacity: 0, transform: `translateY(-150%) rotate(${i % 2 ? 14 : -14}deg) scale(1.3)`, easing: 'cubic-bezier(.55,0,.85,.5)' }, { opacity: 1, offset: .3 }, { opacity: 1, transform: 'translateY(6%) scale(1.04,.94)', offset: .6, easing: 'ease-out' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 1360 + i * cada }));
    an('.rv-cena', [{ transform: 'none' }, { transform: 'translateY(9px)', offset: .3 }, { transform: 'translateY(-4px)', offset: .65 }, { transform: 'none' }], { duration: 300, delay: 1640, fill: 'none' });
    an('.rv-html', [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 2020, easing: saiF }); an('.rv-x', [{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 1500 });
    eu.tFesta = setTimeout(() => festa(q('.rv-papel'), p, aj.trama, eu), 1560);
    eu.tCob = setTimeout(() => { coberto = true; }, 1000);
  }
  const foca = () => { if (RV !== eu || eu.focou) return; eu.focou = true; if (!d.contains(document.activeElement) || document.activeElement === d) (q('.rv-html button, .rv-html a[href]') || q('.rv-x')).focus({ preventScroll: true }); };
  eu.pula = () => { if (eu.pronto) return; eu.pronto = true; clearTimeout(eu.tFim); eu.anims.forEach(x => { try { x.finish(); } catch { } }); if (eu.tFesta && !eu.partes && !rm) { clearTimeout(eu.tFesta); festa(q('.rv-papel'), p, aj.trama, eu); } coberto = true; foca(); };
  eu.tFim = setTimeout(() => { eu.pronto = true; foca(); }, rm ? 260 : 2400);
  d.addEventListener('click', e => { if (e.target.closest('.rv-x')) { e.stopPropagation(); return fechaRevela(); } if (!eu.pronto) { e.preventDefault(); e.stopPropagation(); eu.pula(); } }, true);
  d.addEventListener('keydown', e => { if (e.key === 'Escape') return; if (!eu.pronto && !['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); eu.pula(); } }, true);
  d.addEventListener('cancel', e => { e.preventDefault(); fechaRevela(); }); d.addEventListener('close', () => limpa(eu)); return eu.prom;
}
function limpa(eu) { if (eu.limpo) return; eu.limpo = true; if (RV === eu) RV = null; for (const t of ['tFesta', 'tCob', 'tFim']) clearTimeout(eu[t]); cancelAnimationFrame(eu.raf); eu.ro?.disconnect(); eu.d.remove(); coberto = false; document.documentElement.classList.remove('rv-aberta'); if (montado) { if (E.modo === 'livre') centra(); acorda(); } eu.fim(); }
function fechaRevela() {
  const eu = RV; if (!eu) return Promise.resolve(); if (eu.saindo) return eu.prom; eu.saindo = true; coberto = false; acorda(); if (!eu.d.open) { limpa(eu); return eu.prom; }
  const f = () => { if (eu.d.open) eu.d.close(); limpa(eu); }; if (poucoMov()) f(); else { eu.d.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }); setTimeout(f, 200); } return eu.prom;
}
// a mesma retícula do anime, impressa uma vez: nasce no alto e some para baixo
function grao(x, g, t, cx, cy, r) { // desenha um grão da trama centrado em cx, cy
  const [n, , , e, oco] = g, rx = r * Math.min(e, 2.4); x.beginPath(); if (n > 1.8 && n < 2.5) x.ellipse(cx, cy, rx, r, 0, 0, TAU); else { const m = n > 6 ? 4 : 24, q = n > 6 ? [[1, 1], [-1, 1], [-1, -1], [1, -1]] : null; for (let i = 0; i < m; i++) { if (q) { x.lineTo(cx + q[i][0] * rx * .86, cy + q[i][1] * r * .86); continue; } const a = i / m * TAU, c = Math.cos(a), s = Math.sin(a); x.lineTo(cx + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * rx, cy + Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * r); } x.closePath(); } if (oco) { x.moveTo(cx + rx * oco, cy); x.ellipse(cx, cy, rx * oco, r * oco, 0, 0, TAU, true); }
}
function tramaFixa(cv, W, H, p, g) {
  const e = Math.min(devicePixelRatio || 1, 2); if (cv._a === W + 'x' + H) return; cv._a = W + 'x' + H; cv.width = W * e; cv.height = H * e; cv.style.height = H + 'px'; const x = cv.getContext('2d'); x.scale(e, e); x.fillStyle = p.fundo; x.translate(W / 2, H / 2); x.rotate(g[1] * Math.PI / 180);
  const cy = Math.max(26, g[2] * 1.15), cx = cy * Math.min(g[3], 2.4), D = Math.hypot(W, H) / 2 + cy, s = Math.sin(g[1] * Math.PI / 180), c = Math.cos(g[1] * Math.PI / 180);
  for (let j = -Math.ceil(D / cy); j * cy < D; j++) for (let i = -Math.ceil(D / cx); i * cx < D; i++) { const px = (i + (j & 1) / 2) * cx, py = j * cy, v = (px * s + py * c) / H + .5 + .12 * Math.sin((px * c - py * s) / W * 5), r = cy * .62 * Math.sqrt(lim((v - .18) * 1.25, 0, 1)); if (r < 1) continue; grao(x, g, 0, px, py, r); x.fill(); }
}
// papel picado no formato do grão do anime: dois jatos dos cantos da cena, curto
function festa(cv, p, g, eu) {
  const W = cv.clientWidth, H = cv.clientHeight, e = Math.min(devicePixelRatio || 1, 2); if (!W) return; cv.width = W * e; cv.height = H * e; const x = cv.getContext('2d'), cores = [p.cor, p.luz, '#fff', p.luz, p.sup], n = W < 600 ? 90 : 170, base = H - eu.d.querySelector('.rv-base').offsetHeight; const gr = g.slice(); gr[3] = Math.min(gr[3], 1.7);
  eu.partes = Array.from({ length: n }, (_, i) => { const l = i % 2 ? 1 : -1, f = .55 + Math.random() * .75, a = (58 + Math.random() * 34) * Math.PI / 180; return { x: W / 2 + l * W * (W < 600 ? .46 : .4), y: base + 6, vx: -l * Math.cos(a) * f * W * (W < 600 ? 1.1 : .75), vy: -Math.sin(a) * f * Math.min(1500, H * 1.75), r: 4 + Math.random() * (W < 600 ? 6 : 9), g: Math.random() * TAU, vg: (Math.random() - .5) * 9, v: Math.random() * TAU, vv: 5 + Math.random() * 9, c: cores[i % 5], t: 1.7 + Math.random() * .9 }; });
  let ant = performance.now(), t = 0; const q = agora => { if (RV !== eu) return; const dt = Math.min(.04, (agora - ant) / 1000); ant = agora; t += dt; x.setTransform(e, 0, 0, e, 0, 0); x.clearRect(0, 0, W, H); let vivos = 0;
    for (const c of eu.partes) { if (t > c.t || c.y > H + 30) continue; vivos++; const ar = Math.exp(-dt * 1.5); c.vx *= ar; c.vy = c.vy * ar + 1150 * dt; c.x += (c.vx + Math.sin(c.v) * 34) * dt; c.y += c.vy * dt; c.g += c.vg * dt; c.v += c.vv * dt; x.setTransform(e, 0, 0, e, c.x * e, c.y * e); x.rotate(c.g); x.scale(1, Math.max(.12, Math.abs(Math.cos(c.v)))); x.globalAlpha = Math.min(1, (c.t - t) * 3) * (c.vy > 0 ? 1 - suave(base - 10, base + 110, c.y) : 1); x.fillStyle = c.c; grao(x, gr, 0, 0, 0, c.r); x.fill(); }
    if (vivos) eu.raf = requestAnimationFrame(q); else { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); } }; eu.raf = requestAnimationFrame(q);
}

// ---------------------------------------------------------------- API
window.Palco = {
  monta, fatias, gira, revela, fechaRevela, foca: leveAte,
  get foco() { return E.foco; }, get girando() { return E.girando; }, get revelando() { return !!RV; }, get batida() { return E.batida; },
  // onde o anel parou: anime na frente e o ponto dentro da fatia dele
  get parada() { if (!E.P.length) return null; const p = E.P[indiceVivo(E.x)]; return { k: p.k, pos: (mod(E.x, E.T) - p.de) / (p.ate - p.de) }; },
  em(n, f) { (ouvintes[n] ||= []).push(f); return () => { ouvintes[n] = ouvintes[n].filter(x => x !== f); }; },
  atualiza(k) { anel?.refaz(k); acorda(); }, mede: () => montado && mede(),
  puro: { divide, quem, destino, trajeto, GIRO }, get tipo() { return `${anel?.tipo || '-'} / ${fundo ? 'gl' : 'css'}`; },
};
})();
