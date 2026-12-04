/* 坤寶存摺・市場銀河（內嵌在市場頁的 3D）
   中心黑洞＝市值最大的一檔（幣圈是 BTC），其他依市值排在旋臂上（台股／美股的旋臂＝族群）：
   星點大小＝市值、紅漲綠跌（跟 App 一致）、閃爍＝交易特別熱。光軌只是示意資金往中心流。
   只是把行情畫出來，不是買賣訊號。three.js 走 jsDelivr 的 +esm（不用 import map）。 */
const V = "0.170.0", CDN = `https://cdn.jsdelivr.net/npm/three@${V}`;
async function mods() {
  if (window.__GX_MODS) return window.__GX_MODS;
  const [THREE, ec, rp, ub, op, sp] = await Promise.all([
    import(`${CDN}/+esm`),
    import(`${CDN}/examples/jsm/postprocessing/EffectComposer.js/+esm`),
    import(`${CDN}/examples/jsm/postprocessing/RenderPass.js/+esm`),
    import(`${CDN}/examples/jsm/postprocessing/UnrealBloomPass.js/+esm`),
    import(`${CDN}/examples/jsm/postprocessing/OutputPass.js/+esm`),
    import(`${CDN}/examples/jsm/postprocessing/ShaderPass.js/+esm`)]);
  return { THREE, EffectComposer: ec.EffectComposer, RenderPass: rp.RenderPass, UnrealBloomPass: ub.UnrealBloomPass, OutputPass: op.OutputPass, ShaderPass: sp.ShaderPass };
}

/* ───────── 資料 ───────── */
const STABLE = /^(USDT|USDC|DAI|FDUSD|USDE|TUSD|PYUSD|USDS|BUSD|USDD|USD1|RLUSD|USDTB|SUSDE|SUSDS|USD0|GHO|FRAX|EURC|XAUT|PAXG|WBTC|WETH|STETH|WSTETH|WEETH|CBBTC|RETH|METH|JITOSOL|BSC-USD|LBTC|SOLVBTC|EZETH|RSETH|WBETH|BNSOL|MSOL)$/;
async function cryptoData() {
  if (window.__GX_DATA) return window.__GX_DATA;
  const t = new Date().toTimeString().slice(0, 5);
  try {
    const r = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&price_change_percentage=24h", { cache: "no-store" });
    if (r.ok) {
      const list = (await r.json()).map((c) => ({ sym: String(c.symbol || "").toUpperCase(), name: c.name, px: c.current_price, ch: c.price_change_percentage_24h, cap: c.market_cap, vol: c.total_volume }))
        .filter((c) => c.sym && !STABLE.test(c.sym) && !/wrapped|staked|bridged/i.test(c.name || "") && isFinite(c.px) && c.cap > 0).slice(0, 70);
      if (list.length > 10) { list.forEach((c, i) => (c.rank = i + 1)); const b = list.findIndex((c) => c.sym === "BTC"); if (b > 0) list.unshift(list.splice(b, 1)[0]); return { idx: { n: "BTC", px: list[0].px, ch: list[0].ch, cur: "$" }, date: "24H・" + t, src: "CoinGecko", when: `24h・${t} 更新`, list, cur: "$", unit: "", chLab: "24h" }; }
    }
  } catch (e) {}
  const r = await fetch("https://api.binance.com/api/v3/ticker/24hr", { cache: "no-store" });
  if (!r.ok) throw new Error("幣價抓不到（" + r.status + "）");
  const list = (await r.json()).filter((x) => /USDT$/.test(x.symbol)).map((x) => ({ sym: x.symbol.replace(/USDT$/, ""), name: "", px: +x.lastPrice, ch: +x.priceChangePercent, cap: +x.quoteVolume, vol: +x.quoteVolume }))
    .filter((c) => c.sym && !/(UP|DOWN|BULL|BEAR)$/.test(c.sym) && !STABLE.test(c.sym) && c.px > 0).sort((a, b) => b.vol - a.vol).slice(0, 70);
  list.forEach((c, i) => (c.rank = i + 1)); const b = list.findIndex((c) => c.sym === "BTC"); if (b > 0) list.unshift(list.splice(b, 1)[0]);
  return { idx: { n: "BTC", px: list[0].px, ch: list[0].ch, cur: "$" }, date: "24H・" + t, src: "Binance・依成交額排", when: `24h・${t} 更新`, list, cur: "$", unit: "", chLab: "24h" };
}
function stockData(d, mk) {
  if (!d || !(d.stocks || []).length) throw new Error("市場資料還沒讀進來，回市場頁等它載入完再開");
  const list = d.stocks.filter((x) => x.liq !== false && x.mcap > 0 && isFinite(x.px)).sort((a, b) => b.mcap - a.mcap).slice(0, 150)
    .map((x, i) => ({ sym: String(x.c), name: x.n, px: x.px, ch: isFinite(x.ch) ? x.ch * 100 : NaN, cap: x.mcap, vol: x.tv, rank: i + 1, group: x.sec, pe: x.pe }));
  const secs = [...new Set(list.slice(1).map((x) => x.group))].map((g) => ({ g, cap: list.filter((x) => x.group === g).reduce((a, x) => a + x.cap, 0) })).sort((a, b) => b.cap - a.cap);
  const top = secs.slice(0, 6).map((x) => x.g);
  list.forEach((x) => (x.arm = top.includes(x.group) ? top.indexOf(x.group) : top.length));
  const bx = (d.benchmarks || []).find((b) => b.c === (mk === "TW" ? "^TWII" : "^GSPC"));
  const idx = bx ? { n: mk === "TW" ? "加權指數" : "S&P 500", px: bx.px, ch: isFinite(bx.ch) ? bx.ch * 100 : NaN } : null;
  return { idx, date: String(d.data_date || "").slice(5).replace("-", "/") + " CLOSE", src: mk === "TW" ? "台股" : "美股", when: `資料日 ${String(d.data_date || "").slice(5).replace("-", "/")} 收盤`, list, groups: secs.length > 6 ? [...top, "其他"] : top, cur: mk === "US" ? "$" : "", unit: mk === "TW" ? " 元" : "", chLab: "今日" };
}
const MODES = { tw: ["台股", "台股銀河"], us: ["美股", "美股銀河"], cr: ["幣圈", "幣圈銀河"] };
// 三個市場各一種星系：台股＝金色核心的族群旋臂；美股＝冰藍色、中間一條棒狀結構的寬鬆旋臂；幣圈＝洋紅紫、捲得很緊的漩渦
const THEMES = {
  tw: { pitch: 0.42, arms: 0, bar: 0, spread: 1, dust: ["#ffd9a8", "#5ec8ff", "#2f5bff", "#9b7bff"], neb: ["#1d4dff", "#0fb4c8"], gold: [1, 0.72, 0.25], cool: [0.1, 0.7, 1], ring: [1.25, 0.85, 0.5], acc: "#ffcf6e",
    disk: ["vec3(1.0,0.90,0.75)*1.5", "vec3(1.0,0.52,0.12)*1.2", "vec3(0.55,0.10,0.02)*0.6"] },
  us: { pitch: 0.24, arms: 0, bar: 0.22, spread: 1.5, dust: ["#f4f7ff", "#9cc8ff", "#4a63ff", "#e9a6ff"], neb: ["#3d5cff", "#7a8cff"], gold: [0.95, 0.95, 1], cool: [0.35, 0.6, 1], ring: [0.85, 1.0, 1.35], acc: "#a9ccff",
    disk: ["vec3(0.85,0.95,1.0)*1.5", "vec3(0.40,0.65,1.0)*1.2", "vec3(0.10,0.15,0.55)*0.6"] },
  cr: { pitch: 0.78, arms: 3, bar: 0, spread: 1.25, dust: ["#ffc2e6", "#c86bff", "#5a24ff", "#ff9a3c"], neb: ["#7a1dff", "#ff2fb4"], gold: [1, 0.55, 0.15], cool: [0.85, 0.25, 1], ring: [1.35, 0.6, 1.1], acc: "#ff7ad9",
    disk: ["vec3(1.0,0.85,0.95)*1.5", "vec3(1.0,0.25,0.70)*1.2", "vec3(0.35,0.05,0.60)*0.6"] },
};

/* ───────── 工具 ───────── */
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function mulberry(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const big = (v) => !isFinite(v) ? "－" : v >= 1e12 ? (v / 1e12).toFixed(2) + " 兆" : v >= 1e8 ? (v / 1e8).toFixed(v >= 1e10 ? 0 : 1) + " 億" : v >= 1e4 ? (v / 1e4).toFixed(0) + " 萬" : v.toFixed(0);
const pxf = (v) => !isFinite(v) ? "－" : v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: v >= 1e4 ? 0 : 1 }) : v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(4) : v.toPrecision(3);
const pct = (v) => !isFinite(v) ? "－" : (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2) + "%";

const CSS = `
.gxroot{position:absolute;inset:0;background:#000;color:#d6e6f3;overflow:hidden;-webkit-user-select:none;user-select:none;font-family:"Noto Sans TC",-apple-system,sans-serif;-webkit-tap-highlight-color:transparent}
.gxroot canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y}
.gxroot .u{color:#ff5a64}.gxroot .d{color:#35d08a}.gxroot .y{color:#f2bf1e}
.gxroot .gxfr i{position:absolute;width:12px;height:12px;border:0 solid var(--gxacc,rgba(200,225,245,.55));opacity:.6;pointer-events:none}
.gxroot .gxfr i:nth-child(1){left:8px;top:8px;border-width:1px 0 0 1px}.gxroot .gxfr i:nth-child(2){right:8px;top:8px;border-width:1px 1px 0 0}
.gxroot .gxfr i:nth-child(3){left:8px;bottom:8px;border-width:0 0 1px 1px}.gxroot .gxfr i:nth-child(4){right:8px;bottom:8px;border-width:0 1px 1px 0}
.gxroot .gxhud{position:absolute;left:16px;right:16px;top:14px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;font-family:Jost,"Noto Sans TC",sans-serif}
.gxroot .gxhud .l{display:flex;flex-direction:column;gap:3px}
.gxroot .gxhud small{font-size:9.5px;letter-spacing:.24em;color:var(--gxacc,#6c879f);opacity:.85;line-height:1}
.gxroot .gxhud b{font-weight:500;font-size:17px;color:#fff;letter-spacing:.02em;line-height:1;font-variant-numeric:tabular-nums lining-nums}
.gxroot .gxhud b em{font-style:normal;font-size:12px;font-weight:600;margin-left:7px;letter-spacing:.02em}
.gxroot .gxhud .r{font-size:9.5px;letter-spacing:.22em;color:#6c879f;line-height:1;text-align:right}
.gxroot .gxhud .r i{display:inline-block;width:5px;height:5px;border-radius:50%;background:#ff5a64;margin-right:6px;vertical-align:1px;animation:gxBlink 2s infinite}
@keyframes gxBlink{50%{opacity:.25}}
.gxroot .gxfoot{position:absolute;left:16px;right:16px;bottom:13px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;font:500 9.5px/1 Jost,"Noto Sans TC",sans-serif;letter-spacing:.2em;color:#5f7a92}
.gxroot .gxfoot .rp{display:flex;align-items:center;gap:7px}
.gxroot .gxfoot{transition:opacity .3s}.gxroot.gxsel .gxfoot{opacity:0}
.gxroot .gxback{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;gap:7px;height:32px;padding:0 16px;margin:0;border:1px solid rgba(200,225,245,.5);border-radius:16px;background:rgba(4,9,16,.78);color:#dce9f5;font:600 12px/1 Jost,"Noto Sans TC",sans-serif;letter-spacing:.12em;text-indent:.12em;white-space:nowrap;cursor:pointer;opacity:0;pointer-events:none;transition:opacity .3s;-webkit-tap-highlight-color:transparent}
.gxroot .gxback svg{display:block;flex:none}
.gxroot.gxsel .gxback{opacity:1;pointer-events:auto}
.gxroot .gxfoot .rp i{display:block;width:64px;height:3px;background:linear-gradient(90deg,#19e08a,#2a3a48 50%,#ff3348)}
.gxroot svg.gxov{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.gxroot .gxlb{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;will-change:transform;line-height:1;padding:0 0 4px;border-bottom:.75px solid rgba(200,225,245,.35)}
.gxroot .gxlb .s{font:500 12.5px/1 Jost,"Noto Sans TC",sans-serif;color:#fff;letter-spacing:.1em;text-shadow:0 0 8px #000,0 0 2px #000}
.gxroot .gxlb .s.zh{font-family:"Noto Sans TC",sans-serif;font-weight:700;letter-spacing:.04em}
.gxroot .gxlb .c{font:400 10.5px/1 Jost,sans-serif;margin-left:7px;letter-spacing:.04em;text-shadow:0 0 6px #000}
.gxroot .gxlb .s.y{color:#f2bf1e}
.gxroot .gxlb i{display:inline-block;width:6px;height:6px;background:#f2bf1e;margin-right:6px;vertical-align:1px}
.gxroot .gxlb.ctr{border-bottom-color:rgba(242,191,30,.6)}
.gxroot .gxarm{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:9.5px;letter-spacing:.28em;color:#4f6a82;will-change:transform}
.gxroot .gxmsg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;font-size:13px;color:#7f9bb3;letter-spacing:.14em;line-height:1.9;width:80%}
`;

/* 掛進 host（市場頁卡片裡的黑色區塊）。回傳 { pause, resume, destroy } */
export async function mountGalaxy(host, opt = {}) {
  const mode = MODES[opt.mode] ? opt.mode : "tw";
  const held = new Set(((opt.held || {})[mode] || []).map((s) => String(s).toUpperCase()));
  if (!document.getElementById("gxcss")) { const st = document.createElement("style"); st.id = "gxcss"; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement("div"); root.className = "gxroot"; root.setAttribute("role", "img"); root.setAttribute("aria-label", MODES[mode][1]); root.style.setProperty("--gxacc", THEMES[mode].acc);
  root.innerHTML = `<div class="gxmsg">載入銀河中…</div><svg class="gxov"></svg><div class="gxlbs"></div>
    <div class="gxfr"><i></i><i></i><i></i><i></i></div><div class="gxhud"></div>
    <div class="gxfoot"><span>星越大・市值越大</span><span class="rp">跌<i></i>漲</span></div>
    <button type="button" class="gxback"><svg width="11" height="11" viewBox="0 0 11 11"><path d="M1 4V1h3M10 4V1H7M1 7v3h3M10 7v3H7" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>回到全景</button>`;
  host.innerHTML = ""; host.appendChild(root);
  const $ = (s) => root.querySelector(s);
  let alive = true, raf = 0, paused = false, kick = null; const cleanup = [];
  const ctl = {
    destroy() { alive = false; cancelAnimationFrame(raf); cleanup.forEach((f) => { try { f(); } catch (e) {} }); root.remove(); },
    pause() { paused = true; cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!alive || !paused) return; paused = false; if (kick) kick(); },
  };
  let M, data;
  try { [M, data] = await Promise.all([mods(), mode === "cr" ? cryptoData() : stockData(mode === "tw" ? opt.tw : opt.us, mode === "tw" ? "TW" : "US")]); }
  catch (e) { $(".gxmsg").innerHTML = `銀河載入失敗<br><span style="font-size:11px;letter-spacing:.04em">${esc(e.message || e)}</span>`; ctl.failed = true; return ctl; }
  if (!alive) return ctl;
  $(".gxmsg").remove();
  build(M, data);
  return ctl;

  function build(M, data) {
    const { THREE, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass } = M;
    const rnd = mulberry(77031);
    const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    let W = root.clientWidth, H = root.clientHeight;
    const lite = W * H * DPR * DPR > 2.2e6 || /iPhone|iPad|Android/.test(navigator.userAgent);
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!window.__GX_TEST });
    renderer.setPixelRatio(DPR); renderer.setSize(W, H);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    root.prepend(renderer.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
    const camera = new THREE.PerspectiveCamera(W < H ? 58 : 40, W / H, 0.02, 1500);
    const PXK = () => (H * DPR / 2) / Math.tan((camera.fov / 2) * Math.PI / 180);
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.8, 0.55, 0.2); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uFade: { value: 0 }, uAsp: { value: W / H }, uBH: { value: new THREE.Vector3(0.5, 0.5, 0) }, uBand: { value: new THREE.Vector3(0.5, 0.01, 0) } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uFade,uAsp;uniform vec3 uBH,uBand;varying vec2 vUv;
        void main(){vec2 asp=vec2(uAsp,1.);vec2 q=(vUv-uBH.xy)*asp;float rq=length(q);
        float rs=uBH.z*1.25;float lens=rs>0.0?clamp(rs*rs/max(rq*rq,1e-5),0.,1.)*smoothstep(rs*0.95,rs*1.6,rq)*0.5:0.0;
        vec2 uv=vUv-(q/asp)*lens;vec2 d=uv-.5;float l=length(d*asp);vec2 o=d*l*0.004;
        vec3 c=vec3(texture2D(tDiffuse,uv+o).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-o).b);
        float db=length((vUv-uBH.xy)*asp);float band=uBand.z*exp(-pow((vUv.y-uBand.x)/uBand.y,2.));
        c*=mix(smoothstep(uBH.z*0.9,uBH.z*1.03,db),1.0,band);
        c*=1.0-0.42*pow(l*0.95,2.4);gl_FragColor=vec4(c*uFade,1.);}`
    });
    composer.addPass(grade);

    // ── 粒子層 ──
    const ptFS = `uniform float uA;varying vec3 vC;void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d)*4.;float a=exp(-r*5.);if(a<.02)discard;gl_FragColor=vec4(vC*a*uA,1.);}`;
    const mats = [];
    function layer(n, attrs, vs, scale, alpha, extraU = {}) {
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      for (const [k, [arr, sz]] of Object.entries(attrs)) g.setAttribute(k, new THREE.BufferAttribute(arr, sz));
      const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: ptFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: Object.assign({ uT: { value: 0 }, uS: { value: PXK() * scale }, uA: { value: alpha } }, extraU) });
      m.userData.scale = scale; mats.push(m);
      const p = new THREE.Points(g, m); p.frustumCulled = false; scene.add(p); cleanup.push(() => { g.dispose(); m.dispose(); });
      return p;
    }
    const ROT = (r, t) => (t * 0.13) / (0.6 + r * 0.16);   // 轉慢一點：手機上標籤才不會一直被擠來擠去
    const TH = THEMES[mode], PITCH = TH.pitch;
    const RMAX = 15, RIN = 3.0, ARMS = data.groups ? data.groups.length : TH.arms || 4;
    const armAng = (k) => (k * 2 * Math.PI) / ARMS;
    const armPt = () => { const arm = Math.floor(rnd() * ARMS); const r = RIN + Math.pow(rnd(), 1.25) * (RMAX - RIN); return { r, ang: armAng(arm) + r * PITCH + gauss() * (0.06 + 0.14 * (1 - r / RMAX)) * TH.spread }; };
    // 星系本體：近鏡頭的星塵淡出、尺寸封頂，不會糊成大圓點
    {
      const n = lite ? 48000 : 95000, R = new Float32Array(n), A = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), C = new Float32Array(n * 3), E = new Float32Array(n);
      const [c1, c2, c3, c4] = TH.dust.map((h) => new THREE.Color(h)), tc = new THREE.Color();
      for (let i = 0; i < n; i++) {
        let r, ang, y;
        if (rnd() < TH.bar) { r = RIN * 0.6 + rnd() * (RIN + 3.2); ang = (rnd() < 0.5 ? 0 : Math.PI) + gauss() * 0.42 / (0.4 + r * 0.35); y = gauss() * 0.12; }   // 美股：中間的棒狀結構
        else if (rnd() < 0.12) { r = RIN * 0.75 + Math.abs(gauss()) * 2.2; ang = rnd() * 6.283; y = gauss() * 0.25 * Math.exp(-(r - 2) / 3); }
        else { ({ r, ang } = armPt()); y = gauss() * 0.14 * Math.exp(-r / 7); }
        R[i] = r; A[i] = ang; Y[i] = y; E[i] = rnd();
        const k = clamp((r - RIN) / (RMAX - RIN), 0, 1);
        if (r < RIN + 1.4) tc.copy(c1).lerp(c2, clamp((r - RIN * 0.75) / 2.5, 0, 1)); else tc.copy(c2).lerp(c3, k);
        if (rnd() < 0.04) tc.copy(c4);
        const b = (0.25 + rnd() * 0.75) * (r < RIN + 1 ? 0.35 : 1) * (lite ? 1.3 : 1); C.set([tc.r * b, tc.g * b, tc.b * b], i * 3);
        S[i] = rnd() < 0.015 ? 2.4 + rnd() * 1.6 : 0.6 + rnd() * 1.2;
      }
      layer(n, { aR: [R, 1], aA: [A, 1], aY: [Y, 1], aS: [S, 1], aC: [C, 3], aE: [E, 1] },
        `attribute float aR,aA,aY,aS,aE;attribute vec3 aC;uniform float uT,uS;varying vec3 vC;
        void main(){float a=aA+uT*0.13/(0.6+aR*0.16);vec4 mv=modelViewMatrix*vec4(cos(a)*aR,aY,sin(a)*aR,1.);gl_Position=projectionMatrix*mv;
        float z=-mv.z;vC=aC*(0.8+0.2*sin(uT*2.5+aE*50.))*smoothstep(0.5,2.8,z);gl_PointSize=clamp(aS*uS/z,0.7,7.);}`, lite ? 0.016 : 0.013, 0.6);
    }
    {
      const n = 150, R = new Float32Array(n), A = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), C = new Float32Array(n * 3), E = new Float32Array(n);
      for (let i = 0; i < n; i++) { const { r, ang } = armPt(); R[i] = r; A[i] = ang; Y[i] = gauss() * 0.1; E[i] = rnd(); S[i] = 70 + rnd() * 110; const c = new THREE.Color(rnd() < 0.6 ? TH.neb[0] : TH.neb[1]); const b = 0.016 + rnd() * 0.02; C.set([c.r * b, c.g * b, c.b * b], i * 3); }
      layer(n, { aR: [R, 1], aA: [A, 1], aY: [Y, 1], aS: [S, 1], aC: [C, 3], aE: [E, 1] },
        `attribute float aR,aA,aY,aS,aE;attribute vec3 aC;uniform float uT,uS;varying vec3 vC;void main(){float a=aA+uT*0.13/(0.6+aR*0.16);vec4 mv=modelViewMatrix*vec4(cos(a)*aR,aY,sin(a)*aR,1.);gl_Position=projectionMatrix*mv;vC=aC*smoothstep(1.,4.,-mv.z);gl_PointSize=clamp(aS*uS/(-mv.z),1.,600.);}`, 0.03, 1);
    }
    // 遠方星空：圓點、會微微閃
    {
      const n = lite ? 2600 : 5000, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) { const v = new THREE.Vector3(gauss(), gauss() * 0.6, gauss()).normalize().multiplyScalar(400 + rnd() * 300); p.set([v.x, v.y, v.z], i * 3); sz[i] = (rnd() < 0.06 ? 2.4 : 1.1 + rnd() * 0.8) * DPR; ph[i] = rnd() * 6.28; }
      g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aS", new THREE.BufferAttribute(sz, 1)); g.setAttribute("aP", new THREE.BufferAttribute(ph, 1));
      const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute float aS,aP;uniform float uT;varying float vB;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vB=0.55+0.45*sin(uT*1.3+aP);gl_PointSize=aS;}`,
        fragmentShader: `varying float vB;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d));if(a<.02)discard;gl_FragColor=vec4(vec3(.62,.71,.86)*a*vB*.8,1.);}` });
      mats.push(m); const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); cleanup.push(() => { g.dispose(); m.dispose(); });
    }
    // ── 中心黑洞 ──
    const RH = 0.55;
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(RH, 48, 24), new THREE.MeshBasicMaterial({ color: 0 })));
    const camR = new THREE.Vector3(), camU = new THREE.Vector3(), diskU = { uRight: { value: camR }, uUp: { value: camU }, uEdge: { value: 1 } };
    const diskVS = (halo) => `attribute float aR,aA,aY,aS,aE;uniform float uT,uS;uniform vec3 uRight,uUp;uniform float uEdge;varying vec3 vC;
      void main(){float a=aA+uT*1.6/pow(aR,1.5);vec3 p;float k=(aR-0.75)/2.6;
      ${halo ? `float rr=0.64+(aR-0.75)*0.22+aY*2.;p=(cos(a)*uRight+sin(a)*uUp)*rr;` : `p=vec3(cos(a)*aR,aY,sin(a)*aR);`}
      vec3 vel=normalize(vec3(-sin(a),0.,cos(a)));vec3 toC=normalize(cameraPosition-vec3(cos(a)*aR,aY,sin(a)*aR));
      float dop=clamp(1.+0.8*dot(vel,toC),0.2,1.9);
      vec3 hot=${TH.disk[0]},mid=${TH.disk[1]},cold=${TH.disk[2]};
      vec3 c=mix(hot,mid,smoothstep(0.,.3,k));c=mix(c,cold,smoothstep(.3,1.,k));
      float b=(0.55+0.45*aE)*pow(dop,2.2)*(1.-0.75*k);${halo ? `b*=uEdge*(0.25+0.75*abs(sin(a)))*0.55;` : ``}
      vC=c*b;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aS*uS/(-mv.z),0.8,30.);}`;
    const diskAttrs = (n, thin) => { const R = new Float32Array(n), A = new Float32Array(n), Y = new Float32Array(n), S = new Float32Array(n), C = new Float32Array(n * 3), E = new Float32Array(n);
      for (let i = 0; i < n; i++) { R[i] = 0.75 + Math.pow(rnd(), 1.7) * 2.6; A[i] = rnd() * 6.283; Y[i] = gauss() * thin * (0.4 + R[i] * 0.25); S[i] = 0.5 + rnd() * 1.1; E[i] = rnd(); }
      return { aR: [R, 1], aA: [A, 1], aY: [Y, 1], aS: [S, 1], aC: [C, 3], aE: [E, 1] }; };
    layer(lite ? 24000 : 45000, diskAttrs(lite ? 24000 : 45000, 0.018), diskVS(false), lite ? 0.014 : 0.011, 0.55, diskU);
    layer(lite ? 9000 : 18000, diskAttrs(lite ? 9000 : 18000, 0.006), diskVS(true), lite ? 0.012 : 0.009, 0.55, diskU);
    const photon = new THREE.Mesh(new THREE.RingGeometry(RH * 1.02, RH * 1.09, 128), new THREE.MeshBasicMaterial({ color: new THREE.Color(...TH.ring), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    scene.add(photon);

    // ── 標的：依市值排進旋臂 ──
    const list = data.list, center = list[0], others = list.slice(1);
    const zh = mode === "tw", lbl = (c) => (zh ? c.name : c.sym);
    const maxK = Math.max(...others.map((c) => c.cap || 0), 1);
    const coins = others.map((c, i) => {
      const r = RIN + 0.9 + (RMAX - RIN - 1.6) * Math.pow(i / Math.max(others.length - 1, 1), 0.8) + (hash(c.sym + "r") - 0.5) * 0.6;
      const arm = c.arm != null ? c.arm : Math.floor(hash(c.sym) * ARMS);
      return { ...c, r, ang: armAng(arm) + r * PITCH + (hash(c.sym + "a") - 0.5) * 0.3, y: (hash(c.sym + "y") - 0.5) * 0.08,
        s: 0.8 + 1.9 * Math.sqrt((c.cap || 0) / maxK), hot: c.cap > 0 && c.vol / c.cap > (mode === "cr" ? 0.25 : 0.02), seed: hash(c.sym + "s"), held: held.has(String(c.sym).toUpperCase()) };
    });
    center.held = held.has(String(center.sym).toUpperCase());
    const NC = coins.length, cP = new Float32Array(NC * 3), cS = new Float32Array(NC), cC = new Float32Array(NC * 3), cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.BufferAttribute(cP, 3)); cg.setAttribute("aS", new THREE.BufferAttribute(cS, 1)); cg.setAttribute("aC", new THREE.BufferAttribute(cC, 3));
    const CK = lite ? 0.5 : 0.28;
    const coinMat = new THREE.ShaderMaterial({ uniforms: { uS: { value: PXK() * CK } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS;attribute vec3 aC;uniform float uS;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;vC=aC;gl_PointSize=clamp(aS*uS/(-mv.z),16.,120.);}`,
      fragmentShader: `varying vec3 vC;void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.;float core=smoothstep(.16,0.,r);float halo=exp(-r*r*7.)*.6;
        float spike=(exp(-abs(d.x)*90.)+exp(-abs(d.y)*90.))*exp(-r*2.5)*.45;float ring=smoothstep(.07,0.,abs(r-.5))*.55;float a=core*1.5+halo+spike+ring;if(a<.01)discard;gl_FragColor=vec4(vC*a+vec3(core*.9),1.);}` });
    coinMat.userData.scale = CK; mats.push(coinMat);
    const coinPts = new THREE.Points(cg, coinMat); coinPts.frustumCulled = false; scene.add(coinPts); cleanup.push(() => { cg.dispose(); coinMat.dispose(); });
    const UP = new THREE.Color("#ff3348"), DN = new THREE.Color("#19e08a"), FLAT = new THREE.Color("#a9c6e2");
    const coinPos = (c, t, o) => { const a = c.ang + ROT(c.r, t); return o.set(Math.cos(a) * c.r, c.y, Math.sin(a) * c.r); };

    // ── 光軌：往中心流 ──
    const NS = lite ? 300 : 560, SEG = 6, sP = new Float32Array(NS * SEG * 6), sC = new Float32Array(NS * SEG * 6), streams = [];
    for (let i = 0; i < NS; i++) { const { r, ang } = armPt(); streams.push({ r0: r, a0: ang, ph: rnd(), sp: 0.05 + rnd() * 0.06, gold: rnd() < 0.3, y: gauss() * 0.05 }); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sP, 3)); sg.setAttribute("color", new THREE.BufferAttribute(sC, 3));
    const sMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const sMesh = new THREE.LineSegments(sg, sMat); sMesh.frustumCulled = false; scene.add(sMesh); cleanup.push(() => { sg.dispose(); sMat.dispose(); });
    function updStreams(t) { let k = 0;
      for (const s of streams) { const u0 = (s.ph + t * s.sp) % 1;
        for (let j = 0; j < SEG; j++) for (const e of [j, j + 1]) { const u = clamp(u0 - e * 0.012, 0, 1), r = lerp(s.r0, 0.8, Math.pow(u, 1.35)), a = s.a0 + ROT(s.r0, t) + 3.4 * u * u;
          sP[k * 3] = Math.cos(a) * r; sP[k * 3 + 1] = s.y * (1 - u); sP[k * 3 + 2] = Math.sin(a) * r;
          const f = sm(0, 0.12, u) * (1 - sm(0.9, 1, u0)) * Math.pow(1 - e / SEG, 2) * 0.75;
          const sc = s.gold ? TH.gold : TH.cool; sC[k * 3] = sc[0] * f; sC[k * 3 + 1] = sc[1] * f; sC[k * 3 + 2] = sc[2] * f;
          k++; } }
      sg.attributes.position.needsUpdate = sg.attributes.color.needsUpdate = true; }

    // ── 鏡頭：開場從黑洞邊拉遠，之後交給手指 ──
    const cam = { az: 0.45, el: 0.8, dist: W < H ? 33 : 27, tg: new THREE.Vector3() };   // 自己管鏡頭：只左右轉，上下滑留給頁面捲動
    const endR = cam.dist, INTRO = 3.2;
    let follow = null, fly = null;
    const tmp = new THREE.Vector3(), pv = new THREE.Vector3();
    const proj = (p) => { pv.copy(p).project(camera); return { x: (pv.x * 0.5 + 0.5) * W, y: (-pv.y * 0.5 + 0.5) * H, vis: pv.z < 1 && Math.abs(pv.x) < 1.15 && Math.abs(pv.y) < 1.15 }; };

    // ── 標籤 ──
    const lbWrap = $(".gxlbs"), ov = $("svg.gxov");
    const labeled = coins.filter((c, i) => i < (W < 500 ? 6 : 10) || c.held);
    const mkLb = (c, ctr) => { const d = document.createElement("div"); d.className = "gxlb" + (ctr ? " ctr" : "");
      d.innerHTML = `${c.held ? "<i></i>" : ""}<span class="s${zh ? " zh" : ""}${ctr ? " y" : ""}">${esc(lbl(c))}</span><span class="c ${c.ch >= 0 ? "u" : "d"}">${pct(c.ch)}</span>`; lbWrap.appendChild(d); return d; };
    labeled.forEach((c) => (c.el = mkLb(c)));
    const ctrEl = mkLb(center, true);
    const armEls = (data.groups || []).map((g, k) => { const d = document.createElement("div"); d.className = "gxarm"; d.textContent = g; lbWrap.appendChild(d); return { k, d }; });
    const mover = coins.slice(0, 40).filter((c) => isFinite(c.ch)).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch))[0];
    if (data.idx) $(".gxhud").innerHTML = `<div class="l"><small>${esc(data.idx.n === "BTC" ? "BITCOIN" : data.idx.n === "S&P 500" ? "S&P 500" : "TAIEX　加權指數")}</small><b>${data.idx.cur || ""}${pxf(data.idx.px)}<em class="${data.idx.ch >= 0 ? "u" : "d"}">${pct(data.idx.ch)}</em></b></div><div class="r"><i></i>${esc(data.date)}</div>`;
    { const ranked = coins.slice(0, 40).filter((c) => isFinite(c.ch)), up = ranked.slice().sort((a, b) => b.ch - a.ch)[0], dn = ranked.slice().sort((a, b) => a.ch - b.ch)[0], h = [center, ...coins].find((c) => c.held);
      const pk = (k, c) => c && { k, sym: c.sym, name: lbl(c), zh, ch: c.ch, chs: pct(c.ch) };
      if (opt.onInfo) opt.onInfo(`${data.src}・${data.when}`, [pk("漲最多", up), pk("跌最多", dn), h ? pk("你持有", h) : pk("中心", center)].filter(Boolean)); }

    // ── 點星看資料 ──
    function showCard(c) {   // 資料卡交給頁面畫在銀河下方（不蓋在畫布上）
      const isC = c === center;
      const tn = c.cap > 0 && isFinite(c.vol) ? ((c.vol / c.cap) * 100).toFixed(1) + "%" : "－";
      const cells = mode === "cr" ? [["市值", "$" + big(c.cap)], ["24h 成交額", "$" + big(c.vol)], ["換手率", tn]]
        : [["市值", data.cur + big(c.cap)], ["成交值", data.cur + big(c.vol)], ["本益比", isFinite(c.pe) && c.pe > 0 ? c.pe.toFixed(1) : "－"]];
      root.classList.add("gxsel");
      if (opt.onSelect) opt.onSelect({ name: lbl(c), zh, sub: `${zh ? c.sym : c.name || ""}${c.group ? "・" + c.group : ""}・市值第 ${c.rank} 名${isC ? "・中心" : ""}`, held: !!c.held,
        price: data.cur + pxf(c.px), unit: data.unit.trim(), ch: c.ch, chs: pct(c.ch), cells });
    }
    const hideCard = () => { if (!root.classList.contains("gxsel")) return; root.classList.remove("gxsel"); if (opt.onSelect) opt.onSelect(null); follow = null; fly = { c: null, t0: performance.now(), from: cam.tg.clone(), d0: cam.dist, d1: endR, e0: cam.el, e1: 0.8 }; };
    function goTo(c) { fly = { c, t0: performance.now(), from: cam.tg.clone(), d0: cam.dist, d1: c === center ? 4.6 : 4.4, e0: cam.el, e1: c === center ? 0.25 : 0.42 }; follow = c === center ? null : c; showCard(c); }
    let down = null, vaz = 0;
    const pd = (e) => { down = { x: e.clientX, y: e.clientY, az: cam.az, lx: e.clientX, drag: false }; };
    const pm = (e) => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { down.drag = true; fly = null; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (x) {} }
      if (down.drag) { vaz = -(e.clientX - down.lx) * 0.006; down.lx = e.clientX; cam.az = down.az - dx * 0.006; } };
    const pu = (e) => {
      if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), wasDrag = down.drag; down = null;
      if (wasDrag || moved > 8) return;
      const r = renderer.domElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null, bd = 32;
      const b0 = proj(tmp.set(0, 0, 0)); if (b0.vis) { const d = Math.hypot(b0.x - x, b0.y - y); if (d < Math.max(bd, bhPx * 1.3)) { best = center; bd = d; } }
      for (const c of coins) { const s = proj(coinPos(c, T, tmp)); if (!s.vis) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = c; } }
      if (best) goTo(best); else hideCard();
    };
    const pc = () => { down = null; };
    // 兩指縮放（手機）／觸控板捏合（電腦）；放到夠遠就自動回全景
    const ZMIN = 2.2, ZMAX = endR * 1.3; let pinch = null;
    const tdist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const zoomTo = (d) => { if (T < INTRO) return; fly = null; cam.dist = clamp(d, ZMIN, ZMAX); };
    const zoomEnd = () => { if (root.classList.contains("gxsel") && cam.dist > endR * 0.6) hideCard(); };
    const ts = (e) => { if (e.touches.length === 2) { e.preventDefault(); down = null; pinch = { d0: tdist(e.touches) || 1, cd: cam.dist }; } };
    const tm = (e) => { if (pinch && e.touches.length === 2) { e.preventDefault(); zoomTo(pinch.cd * pinch.d0 / (tdist(e.touches) || 1)); } };
    const te = (e) => { if (pinch && e.touches.length < 2) { pinch = null; zoomEnd(); } };
    let wt = 0; const wh = (e) => { if (!e.ctrlKey) return; e.preventDefault(); zoomTo(cam.dist * Math.exp(e.deltaY * 0.01)); clearTimeout(wt); wt = setTimeout(zoomEnd, 250); };
    const cv = renderer.domElement;
    cv.addEventListener("touchstart", ts, { passive: false }); cv.addEventListener("touchmove", tm, { passive: false }); cv.addEventListener("touchend", te); cv.addEventListener("touchcancel", te); cv.addEventListener("wheel", wh, { passive: false });
    $(".gxback").addEventListener("click", (e) => { e.stopPropagation(); hideCard(); });
    renderer.domElement.addEventListener("pointerdown", pd); renderer.domElement.addEventListener("pointermove", pm); renderer.domElement.addEventListener("pointerup", pu); renderer.domElement.addEventListener("pointercancel", pc);
    const onResize = () => { if (!root.clientWidth) return; W = root.clientWidth; H = root.clientHeight; camera.aspect = W / H; camera.updateProjectionMatrix(); renderer.setSize(W, H); composer.setSize(W, H); grade.uniforms.uAsp.value = W / H; mats.forEach((m) => { if (m.uniforms.uS) m.uniforms.uS.value = PXK() * m.userData.scale; }); };
    const ro = new ResizeObserver(onResize); ro.observe(root); cleanup.push(() => ro.disconnect());
    let inView = true; const io = new IntersectionObserver((es) => { inView = es[0].isIntersecting; if (inView && !raf && !paused && alive) raf = requestAnimationFrame(frame); }, { threshold: 0.02 }); io.observe(root); cleanup.push(() => io.disconnect());   // 捲出畫面就不畫
    kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    cleanup.push(() => { renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss(); });

    // ── 每一格 ──
    const t0 = performance.now(); let T = 0, bhPx = 0;
    const p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    function frame(now) {
      raf = 0;
      if (!alive || paused || !root.isConnected || !inView || document.hidden) return;
      T = window.__GX_T != null ? window.__GX_T : (now - t0) / 1000;
      if (T < INTRO) {
        const e = ease(clamp(T / INTRO, 0, 1));
        cam.tg.set(0, 0, 0); cam.dist = Math.exp(lerp(Math.log(4.1), Math.log(endR), e)); cam.el = lerp(0.06, 0.8, e); cam.az = lerp(-0.5, 0.45, e);
      } else if (fly) {
        const u = ease(clamp((now - fly.t0) / 1300, 0, 1)), dest = fly.c && fly.c !== center ? coinPos(fly.c, T, tmp) : tmp.set(0, 0, 0);
        cam.tg.copy(fly.from).lerp(dest, u); cam.dist = lerp(fly.d0, fly.d1, u); cam.el = lerp(fly.e0, fly.e1, u);
        if (u >= 1) fly = null;
      } else if (follow) cam.tg.copy(coinPos(follow, T, tmp));
      if (T >= INTRO && !(down && down.drag)) { cam.az += vaz; vaz *= 0.92; if (Math.abs(vaz) < 0.0007) vaz = 0; if (!vaz && !follow) cam.az += 0.0007; }
      camera.position.set(cam.tg.x + cam.dist * Math.cos(cam.el) * Math.sin(cam.az), cam.tg.y + cam.dist * Math.sin(cam.el), cam.tg.z + cam.dist * Math.cos(cam.el) * Math.cos(cam.az));
      camera.lookAt(cam.tg);
      camera.updateMatrixWorld();
      camR.setFromMatrixColumn(camera.matrixWorld, 0); camU.setFromMatrixColumn(camera.matrixWorld, 1);
      diskU.uEdge.value = Math.pow(1 - Math.abs(camera.position.clone().normalize().y), 1.5);
      photon.quaternion.copy(camera.quaternion);
      mats.forEach((m) => { if (m.uniforms.uT) m.uniforms.uT.value = T; });
      coins.forEach((c, i) => { coinPos(c, T, p); cP[i * 3] = p.x; cP[i * 3 + 1] = p.y; cP[i * 3 + 2] = p.z;
        const col = !isFinite(c.ch) || Math.abs(c.ch) < 0.05 ? FLAT : c.ch > 0 ? UP : DN, k = 0.85 + 0.8 * Math.min(Math.abs(c.ch || 0) / (mode === "cr" ? 10 : 6), 1);
        let s = c.s; if (c.hot) s *= 1 + 0.45 * Math.max(0, Math.sin(T * 6 + c.seed * 20));
        if (c === mover) s *= 1.12 + 0.12 * Math.sin(T * 5);
        cS[i] = s; cC[i * 3] = col.r * k; cC[i * 3 + 1] = col.g * k; cC[i * 3 + 2] = col.b * k; });
      cg.attributes.position.needsUpdate = cg.attributes.aS.needsUpdate = cg.attributes.aC.needsUpdate = true;
      updStreams(T);
      grade.uniforms.uFade.value = sm(0, 0.8, T);
      { const s0 = proj(tmp.set(0, 0, 0)), e = proj(tmp.set(0, 0, 0).addScaledVector(camR, RH)); bhPx = Math.hypot(e.x - s0.x, e.y - s0.y); const rr = bhPx / H;
        grade.uniforms.uBH.value.set(s0.x / W, 1 - s0.y / H, s0.vis && rr > 0.008 ? rr : 0);
        const n2 = proj(tmp.set(camera.position.x, 0, camera.position.z).normalize().multiplyScalar(0.9));
        grade.uniforms.uBand.value.set(1 - n2.y / H, Math.max(0.004, rr * 0.12), 0.95); }
      composer.render();

      // 標籤：找星點四周的空位，找不到就先不顯示；選取中只留選到的那顆
      const la = sm(INTRO - 0.6, INTRO + 0.2, T), selC = fly ? fly.c : follow, boxes = []; let svg = "";
      const SL = [[14, -30], [-1, -30], [14, 14], [-1, 14], [14, -56], [-1, -56], [14, 40], [-1, 40]];   // -1＝放左邊
      const place = (el, wp, dim) => {   // 標籤記住上一次的位置，能用就不換；要換也用滑的，出現消失用淡入淡出
        const st = el._s || (el._s = { slot: -1, x: 0, y: 0, a: 0, init: false });
        const s = proj(wp), want = la * (typeof dim === "number" ? dim : dim ? 0.25 : 1), bw = el.offsetWidth || 80, bh = 18;
        const ok = (k, loose) => { const [ox, oy] = SL[k], x = s.x + (ox < 0 ? -bw - 14 : ox), y = s.y + oy, e = loose ? 8 : 0, g = loose ? -10 : 6, gy = loose ? -7 : 4;   // 已經在顯示的標籤放寬條件，擦邊不讓位
          if (x < 12 - e || x + bw > W - 12 + e || y < 58 - e || y + bh > H - 36 + e) return null;
          if (boxes.some((b) => x < b.x + b.w + g && x + bw + g > b.x && y < b.y + b.h + gy && y + bh + gy > b.y)) return null; return [x, y]; };
        // 標籤固定在星星旁邊同一個相對位置，跟著星星走；位置被擋住時「先淡出、再在新位置淡入」，不在畫面上滑來滑去
        const can = s.vis && want > 0.02, cur = can && st.slot >= 0 ? ok(st.slot, st.a > 0.05) : null; let tgt = 0, nk = -1;
        if (!cur && can) for (let k = 0; k < SL.length; k++) if (ok(k)) { nk = k; break; }
        if (!cur && nk >= 0 && (st.slot < 0 || st.a < 0.05)) st.slot = nk;
        const use = can && st.slot >= 0 ? ok(st.slot, st.a > 0.05) : null;
        if (st.slot >= 0) { const [ox, oy] = SL[st.slot]; st.x = s.x + (ox < 0 ? -bw - 14 : ox); st.y = s.y + oy; st.init = true; }
        if (use) { tgt = want; boxes.push({ x: st.x, y: st.y, w: bw, h: bh }); }
        st.a += (tgt - st.a) * (tgt > st.a ? 0.12 : 0.22); if (st.a < 0.004) st.a = 0;
        el.style.opacity = st.a.toFixed(3); el.style.transform = `translate(${st.x.toFixed(1)}px,${st.y.toFixed(1)}px)`;
        if (st.a < 0.03) return;
        const ax = SL[Math.max(0, st.slot)][0] > 0 ? st.x : st.x + bw, ay = st.y + bh, dx = ax - s.x, dy = ay - s.y, dl = Math.hypot(dx, dy) || 1, sx = s.x + dx / dl * 9, sy = s.y + dy / dl * 9;
        svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="rgba(200,225,245,${(st.a * 0.38).toFixed(2)})" stroke-width=".75"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="1.4" fill="rgba(220,235,250,${(st.a * 0.8).toFixed(2)})"/>`; };
      { const s = proj(tmp.set(0, 0, 0)); ctrEl.style.opacity = 0; if (s.vis && la > 0.02) { const rb = Math.max(bhPx * 1.6, 20), bw = ctrEl.offsetWidth || 110, x = clamp(s.x - bw / 2, 8, W - bw - 8), y = s.y - rb - 30;
        ctrEl.style.opacity = la * (selC && selC !== center ? 0.25 : 1); ctrEl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; boxes.push({ x, y, w: bw, h: 18 }, { x: s.x - rb, y: s.y - rb, w: rb * 2, h: rb * 2 }); } }
      if (selC && selC !== center) { if (!selC.el) selC.el = mkLb(selC); place(selC.el, coinPos(selC, T, p), false); }
      // 放大時改成標「離鏡頭最近、畫面裡看得到的」那幾顆；全景時標固定的那幾顆
      const zoomed = T >= INTRO && cam.dist < endR * 0.55;
      let show = labeled;
      if (zoomed) { const cand = [];
        for (const c of coins) { if (c === selC) continue; const wp = coinPos(c, T, tmp), s = proj(wp); if (!s.vis || s.x < 10 || s.x > W - 10 || s.y < 60 || s.y > H - 40) continue;
          cand.push([c, camera.position.distanceTo(wp) * (c.el && c.el._s && c.el._s.a > 0.05 ? 0.8 : 1)]); }   // 正在顯示的加分，名單不會一直換
        show = cand.sort((a, b) => a[1] - b[1]).slice(0, W < 500 ? 7 : 12).map((x) => x[0]); }
      const showSet = new Set(show);
      for (const c of coins) if (c.el && c !== selC && !showSet.has(c)) { const st = c.el._s; if (st && st.a > 0) { st.a *= 0.78; if (st.a < 0.01) st.a = 0; c.el.style.opacity = st.a.toFixed(3); } }   // 不在名單裡的淡出
      // 已經顯示中的標籤先排位置（優先權高），沒顯示的才去找空位——避免「回來的標籤把正在顯示的擠掉」一直輪流閃
      show.map((c, i) => [c, i, (c.el && c.el._s && c.el._s.a > 0.05) ? 0 : 1]).sort((a, b) => a[2] - b[2] || a[1] - b[1]).forEach(([c]) => { if (c === selC) return; if (!c.el) c.el = mkLb(c); place(c.el, coinPos(c, T, p), zoomed ? (selC ? 0.8 : 1) : !!selC); });
      armEls.forEach(({ k, d }) => { const r = RMAX + 0.6, a = armAng(k) + r * PITCH + ROT(r, T), s = proj(tmp.set(Math.cos(a) * r, 0, Math.sin(a) * r));
        const st = d._s || (d._s = { a: 0 }); const w = d.offsetWidth || 60, x = clamp(s.x - w / 2, 12, W - w - 12), y = clamp(s.y - 6, 58, H - 46);
        const free = s.vis && la > 0.02 && !boxes.some((b) => x < b.x + b.w + 6 && x + w + 6 > b.x && y < b.y + b.h + 4 && y + 12 + 4 > b.y);   // 族群名稱不壓到標籤
        if (free) boxes.push({ x, y, w, h: 12 });
        st.a += ((free ? la * (selC ? 0.3 : 0.9) : 0) - st.a) * 0.12; d.style.opacity = st.a.toFixed(3); d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
      if (selC && selC !== center) { const s = proj(coinPos(selC, T, p)); if (s.vis) { const g = 20, L = 7, col = selC.ch >= 0 ? "255,90,100" : "53,208,138";
        svg += `<path d="M${s.x - g} ${s.y - g + L}V${s.y - g}H${s.x - g + L}M${s.x + g - L} ${s.y - g}H${s.x + g}V${s.y - g + L}M${s.x + g} ${s.y + g - L}V${s.y + g}H${s.x + g - L}M${s.x - g + L} ${s.y + g}H${s.x - g}V${s.y + g - L}" fill="none" stroke="rgb(${col})" stroke-width="1.5"/>
          <circle cx="${s.x}" cy="${s.y}" r="${g * 1.55}" fill="none" stroke="rgba(${col},.4)" stroke-width="1" stroke-dasharray="2 6" transform="rotate(${(-T * 50).toFixed(1)} ${s.x} ${s.y})"/>`; } }
      ov.innerHTML = svg;
      raf = requestAnimationFrame(frame);
    }
    window.__GX_STEP = (t) => { window.__GX_T = t; frame(performance.now()); cancelAnimationFrame(raf); };
    window.__GX_DBG = () => ({ az: cam.az, el: cam.el, dist: cam.dist, tg: cam.tg.toArray(), pos: camera.position.toArray(), bh: grade.uniforms.uBH.value.toArray(), band: grade.uniforms.uBand.value.toArray(), fade: grade.uniforms.uFade.value, W, H });
    window.__GX_RUN = () => { window.__GX_T = null; kick(); };
    ctl.select = (sym) => { const c = sym === center.sym ? center : coins.find((x) => x.sym === sym); if (c) goTo(c); };
    window.__GX_TAP = (sym) => { const c = sym === center.sym ? center : coins.find((x) => x.sym === sym); if (c) goTo(c); };
    raf = requestAnimationFrame(frame);
  }
}
