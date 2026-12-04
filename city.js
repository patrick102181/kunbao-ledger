/* 坤寶存摺・市場城市（內嵌在市場頁的 3D 夜景）
   每棟樓＝一檔：樓高＝市值、樓頂燈與頂層光帶紅漲綠跌（跟 App 一致）、樓頂燈閃＝交易特別熱、你持有的樓頂有黃色光柱。
   中間最高那棟＝市值最大的一檔（幣圈是 BTC），市值越大蓋得越靠中間。街上的車流只是氣氛。
   三個市場三種夜色：台股暖金、美股冰藍、幣圈霓虹洋紅。只是把行情畫出來，不是買賣訊號。three.js 走 jsDelivr 的 +esm。 */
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
const MODES = { tw: ["台股", "台股城市"], us: ["美股", "美股城市"], cr: ["幣圈", "幣圈城市"] };
// 三個市場三種夜色：win＝窗戶燈色、grid＝街道線、car＝車流（頭燈／尾燈）、fog＝遠處霧色、sky＝地平線微光、acc＝角框與指數名
const THEMES = {
  tw: { win: [1.0, 0.72, 0.38], grid: [0.95, 0.62, 0.25], car: [[1.0, 0.82, 0.5], [1.0, 0.25, 0.12]], fog: "#07090e", sky: [0.30, 0.18, 0.08], acc: "#ffcf6e" },
  us: { win: [0.62, 0.82, 1.0], grid: [0.35, 0.62, 1.0], car: [[0.85, 0.93, 1.0], [1.0, 0.25, 0.2]], fog: "#05080f", sky: [0.08, 0.16, 0.34], acc: "#a9ccff" },
  cr: { win: [0.95, 0.45, 1.0], grid: [0.85, 0.25, 1.0], car: [[1.0, 0.55, 0.95], [0.45, 0.85, 1.0]], fog: "#08050e", sky: [0.26, 0.06, 0.32], acc: "#ff7ad9" },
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
.gxroot .gxheld{position:absolute;right:14px;top:32px;display:flex;align-items:center;justify-content:center;height:22px;padding:0 10px;margin:0;border:1px solid rgba(242,191,30,.55);border-radius:11px;background:rgba(4,9,16,.7);color:#f2bf1e;font:600 11px/1 "Noto Sans TC",sans-serif;letter-spacing:.12em;text-indent:.12em;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent}
.gxroot .gxheld[hidden]{display:none}.gxroot .gxheld.on{background:#f2bf1e;color:#0b0f16;border-color:#f2bf1e}
.gxroot .gxfoot .rp i{display:block;width:64px;height:3px;background:linear-gradient(90deg,#19e08a,#2a3a48 50%,#ff3348)}
.gxroot svg.gxov{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.gxroot .gxlb{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;will-change:transform;line-height:1;padding:4px 7px 5px;background:rgba(3,6,12,.66);border-bottom:1px solid rgba(200,225,245,.4)}
.gxroot .gxlb .s{font:500 12.5px/1 Jost,"Noto Sans TC",sans-serif;color:#fff;letter-spacing:.1em;text-shadow:0 0 8px #000,0 0 2px #000}
.gxroot .gxlb .s.zh{font-family:"Noto Sans TC",sans-serif;font-weight:700;letter-spacing:.04em}
.gxroot .gxlb .c{font:400 10.5px/1 Jost,sans-serif;margin-left:7px;letter-spacing:.04em;text-shadow:0 0 6px #000}
.gxroot .gxlb .s.y{color:#f2bf1e}
.gxroot .gxlb i{display:inline-block;width:6px;height:6px;background:#f2bf1e;margin-right:6px;vertical-align:1px}
.gxroot .gxlb.ctr{border-bottom-color:rgba(230,238,248,.7)}.gxroot .gxlb.ctr .s{font-size:14px}
.gxroot .gxdist{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;will-change:transform;font:600 10.5px/1 "Noto Sans TC",sans-serif;letter-spacing:.22em;text-indent:.22em;color:var(--gxacc,#9fb6cc);padding:4px 6px 4px 5px;border:1px solid var(--gxacc,#9fb6cc);border-color:color-mix(in srgb,var(--gxacc) 45%,transparent);background:rgba(3,6,12,.6)}
.gxroot .gxarm{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:9.5px;letter-spacing:.28em;color:#4f6a82;will-change:transform}
.gxroot .gxmsg{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;font-size:13px;color:#7f9bb3;letter-spacing:.14em;line-height:1.9;width:80%}
`;

/* 掛進 host（市場頁卡片裡的黑色區塊）。回傳 { pause, resume, destroy } */
export async function mountCity(host, opt = {}) {
  const mode = MODES[opt.mode] ? opt.mode : "tw";
  const held = new Set(((opt.held || {})[mode] || []).map((s) => String(s).toUpperCase()));
  if (!document.getElementById("gxcss")) { const st = document.createElement("style"); st.id = "gxcss"; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement("div"); root.className = "gxroot"; root.setAttribute("role", "img"); root.setAttribute("aria-label", MODES[mode][1]); root.style.setProperty("--gxacc", THEMES[mode].acc);
  root.innerHTML = `<div class="gxmsg">載入城市中…</div><svg class="gxov"></svg><div class="gxlbs"></div>
    <div class="gxfr"><i></i><i></i><i></i><i></i></div><div class="gxhud"></div>
    <div class="gxfoot"><span>樓高＝市值・越亮＝漲跌越大</span><span class="rp">跌<i></i>漲</span></div>
    <button type="button" class="gxheld" hidden>只看持股</button>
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
  catch (e) { $(".gxmsg").innerHTML = `城市載入失敗<br><span style="font-size:11px;letter-spacing:.04em">${esc(e.message || e)}</span>`; ctl.failed = true; return ctl; }
  if (!alive) return ctl;
  $(".gxmsg").remove();
  build(M, data);
  return ctl;

  function build(M, data) {
    const { THREE, EffectComposer, RenderPass, UnrealBloomPass, OutputPass, ShaderPass } = M;
    const rnd = mulberry(77031);
    const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const MOB = /iPhone|iPad|Android/.test(navigator.userAgent), DPR = Math.min(window.devicePixelRatio || 1, MOB ? 1.5 : 2);   // 手機用 1.5 倍解析度：畫面幾乎一樣，GPU 少算約 45%，比較順、比較省電
    let W = root.clientWidth, H = root.clientHeight;
    const lite = W * H * DPR * DPR > 2.2e6 || MOB;
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: !!window.__GX_TEST });
    renderer.setPixelRatio(DPR); renderer.setSize(W, H);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    root.prepend(renderer.domElement);
    const TH = THEMES[mode], FOG = new THREE.Color(TH.fog), HZ = FOG.clone().add(new THREE.Color(TH.sky[0], TH.sky[1], TH.sky[2]).multiplyScalar(0.07));   // HZ＝地平線顏色：地面、大樓、天空都淡到同一個色，不會有一條硬邊
    const scene = new THREE.Scene(); scene.background = FOG.clone();
    const camera = new THREE.PerspectiveCamera(W < H ? 52 : 38, W / H, 0.05, 1500);
    const PXK = () => (H * DPR / 2) / Math.tan((camera.fov / 2) * Math.PI / 180);
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.45, 0.34); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    const grade = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uFade: { value: 0 }, uAsp: { value: W / H } },
      vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uFade,uAsp;varying vec2 vUv;
        void main(){vec2 asp=vec2(uAsp,1.);vec2 d=vUv-.5;float l=length(d*asp);vec2 o=d*l*0.0035;
        vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);
        c*=1.0-0.45*pow(l*0.95,2.4);gl_FragColor=vec4(c*uFade,1.);}`
    });
    composer.addPass(grade);

    const mats = [];
    const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
    // ── 資料 → 樓：市值越大越靠中間，樓高＝市值 ──
    const list = data.list, center = list[0], others = list.slice(1);
    const zh = mode === "tw", lbl = (c) => (zh ? c.name : c.sym);
    const capC = Math.max(center.cap || 0, ...others.map((c) => c.cap || 0), 1), SP = 1.6, HMAX = 12;
    const hOf = (cap, sym) => 0.7 + hash(sym + "h") * 0.5 + HMAX * Math.pow(Math.max(cap || 0, 0) / capC, 0.42);   // 小樓高度稍微錯開，不會整片方塊
    // 台股、美股依族群分成幾個街區（扇形），族群之間留一條大道；幣圈沒有族群，市值越大越靠中間
    const groups = data.groups && data.groups.length > 1 ? data.groups : null;
    const RG = Math.ceil(Math.sqrt(others.length + 1) / 2) + (groups ? 3 : 1), cells = [];
    for (let gx = -RG; gx <= RG; gx++) for (let gz = -RG; gz <= RG; gz++) if (gx || gz) cells.push([gx, gz, Math.hypot(gx, gz) + hash(gx + "," + gz) * 0.4, Math.atan2(gz, gx)]);
    cells.sort((a, b) => a[2] - b[2]);
    const isHot = (c) => c.cap > 0 && c.vol / c.cap > (mode === "cr" ? 0.25 : 0.02);
    const mkB = (c, cell) => ({ ...c, x: cell[0] * SP, z: cell[1] * SP, w: c.rank <= 9 ? 1.2 : c.rank <= 31 ? 1.02 : 0.88, h: hOf(c.cap, c.sym), hot: isHot(c), seed: hash(c.sym + "s"), held: held.has(String(c.sym).toUpperCase()) });
    let coins, districts = [];
    if (!groups) coins = others.map((c, i) => mkB(c, cells[i]));
    else {
      const used = new Set(), byG = groups.map((g, k) => others.filter((c) => c.arm === k).sort((a, b) => b.cap - a.cap));
      let a0 = -Math.PI * 0.75; coins = [];
      byG.forEach((list, k) => { if (!list.length) return; const span = (2 * Math.PI * list.length) / others.length, mid = a0 + span / 2, half = span / 2; a0 += span;
        const inW = cells.filter((c) => { const d = Math.abs(Math.atan2(Math.sin(c[3] - mid), Math.cos(c[3] - mid))); return !used.has(c) && d < half - 0.62 / Math.max(c[2], 1); });   // 扇形邊緣留空＝大道
        let rMax = 0; list.forEach((c, i) => { const cell = inW[i] || cells.find((x) => !used.has(x)); used.add(cell); coins.push(mkB(c, cell)); rMax = Math.max(rMax, Math.hypot(cell[0], cell[1])); });
        districts.push({ name: groups[k], pos: new THREE.Vector3(Math.cos(mid) * (rMax + 1.4) * SP, 0, Math.sin(mid) * (rMax + 1.4) * SP) }); });
      coins.sort((a, b) => b.cap - a.cap);
    }
    Object.assign(center, { x: 0, z: 0, w: 1.45, h: hOf(center.cap, center.sym) + 0.6, hot: isHot(center), seed: hash(center.sym + "s"), held: held.has(String(center.sym).toUpperCase()) });
    const all = [center, ...coins], CITY = Math.max(...coins.map((c) => Math.hypot(c.x, c.z))) + SP;
    const coinPos = (c, t, o) => o.set(c.x, c.h + 0.18, c.z);
    const UP = new THREE.Color("#ff3348"), DN = new THREE.Color("#19e08a"), FLAT = new THREE.Color("#a9c6e2");
    const NEU = [0.16, 0.2, 0.27];   // 幾乎沒動的樓：中性的灰藍玻璃色；漲跌越大越紅／越綠、越亮，一眼就看到動最多的
    const chCol = (c) => { if (!isFinite(c.ch) || Math.abs(c.ch) < 0.05) return NEU.slice(); const col = c.ch > 0 ? UP : DN, t = Math.min(Math.abs(c.ch) / (mode === "cr" ? 9 : 5), 1), m = 0.2 + 0.8 * Math.sqrt(t), k = 0.45 + 1.15 * t;
      return [lerp(NEU[0], col.r, m) * k, lerp(NEU[1], col.g, m) * k, lerp(NEU[2], col.b, m) * k]; };

    // ── 地面：深色、街道細線、往外淡出 ──
    {
      const g = new THREE.PlaneGeometry(900, 900); g.rotateX(-Math.PI / 2);
      const m = new THREE.ShaderMaterial({ uniforms: { uSP: { value: SP }, uGrid: { value: V3(TH.grid) }, uFog: { value: HZ }, uCity: { value: CITY } },
        vertexShader: `varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform float uSP,uCity;uniform vec3 uGrid,uFog;varying vec3 vP;
          float ln(float v,float w){float f=abs(fract(v/uSP+.5)-.5)*uSP;return 1.-smoothstep(0.,w,f);}
          void main(){float r=length(vP.xz);float inC=1.-smoothstep(uCity*.85,uCity*1.5,r);
          float g=max(ln(vP.x+uSP*.5,.035),ln(vP.z+uSP*.5,.035));
          vec3 c=vec3(.012,.016,.024)+uGrid*g*.16*inC+uGrid*.05*exp(-r*r/(uCity*uCity*.6));
          float d=length(vP-cameraPosition);c=mix(c,uFog,1.-exp(-d*.022));gl_FragColor=vec4(c,1.);}` });
      const mesh = new THREE.Mesh(g, m); scene.add(mesh); cleanup.push(() => { g.dispose(); m.dispose(); });
    }
    // ── 大樓：一個 InstancedMesh，窗戶格子在著色器裡畫 ──
    const NB = all.length;
    const bG = new THREE.BoxGeometry(1, 1, 1); bG.translate(0, 0.5, 0);
    const aCol = new Float32Array(NB * 3), aSeed = new Float32Array(NB), aH = new Float32Array(NB);
    bG.setAttribute("aCol", new THREE.InstancedBufferAttribute(aCol, 3)); bG.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed, 1)); bG.setAttribute("aH", new THREE.InstancedBufferAttribute(aH, 1));
    const bM = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uWin: { value: V3(TH.win) }, uFog: { value: HZ }, uSky: { value: V3(TH.sky) } },
      vertexShader: `attribute vec3 aCol;attribute float aSeed,aH;varying vec3 vCol,vP,vN;varying float vSeed,vH;
        void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix*instanceMatrix)*normal);vCol=aCol;vSeed=aSeed;vH=aH;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform float uT;uniform vec3 uWin,uFog,uSky;varying vec3 vCol,vP,vN;varying float vSeed,vH;
        float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){vec3 n=normalize(vN);vec3 base=vec3(.018,.024,.036);vec3 c;float dc=length(vP-cameraPosition),nearK=.25+.75*smoothstep(3.,16.,dc);float u=abs(n.x)>.5?vP.z:vP.x;vec2 g=vec2(u*3.4,vP.y*2.6);float far=smoothstep(.12,.42,max(fwidth(g.x),fwidth(g.y)));   // 微分要在 if 外面算，放在分支裡會變雜訊   // 靠近時頂層光帶收暗，不會整片糊成亮綠
          if(n.y>.5){c=base*2.+vCol*.13*nearK;}
          else{float side=abs(n.x)>.5?.7:1.;
            vec2 cl=floor(g),f=fract(g);float sd=floor(vSeed*997.+.5);   // 種子先取整：內插的微小誤差經過雜湊會被放大成窗戶裡的雜點
            float win=step(.2,f.x)*step(f.x,.8)*step(.22,f.y)*step(f.y,.78);
            float on=step(.42,h1(cl+sd*.37))*(.7+.3*sin(uT*.35+h1(cl*3.1)*40.));
            float lit=.35+.65*h1(cl*1.7+sd*.53);
            float wl=mix(win*on*lit,.17,far);
            c=base*side+uSky*.05*(vP.y/(vH+1.))+wl*uWin*.42*side;
            float band=smoothstep(vH-.42,vH-.06,vP.y)*step(vP.y,vH-.03);
            c+=vCol*band*.75*nearK;
            c+=vCol*.06*(1.-smoothstep(0.,1.2,vP.y));}
          float d=length(vP-cameraPosition);c=mix(c,uFog,1.-exp(-d*.022));gl_FragColor=vec4(c,1.);}` });
    const bMesh = new THREE.InstancedMesh(bG, bM, NB); bMesh.frustumCulled = false;
    { const m4 = new THREE.Matrix4(); all.forEach((c, i) => { m4.makeScale(c.w, c.h, c.w); m4.setPosition(c.x, 0, c.z); bMesh.setMatrixAt(i, m4); aCol.set(chCol(c), i * 3); aSeed[i] = c.seed; aH[i] = c.h; }); }
    scene.add(bMesh); mats.push(bM); cleanup.push(() => { bG.dispose(); bM.dispose(); });
    // ── 樓角燈條＋樓頂框線（紅漲綠跌），持有的樓頂加黃色光柱 ──
    {
      const P = [], C = [];
      const seg = (a, b, ca, cb) => { P.push(...a, ...b); C.push(...ca, ...cb); };
      all.forEach((c) => { const k = chCol(c), hw = c.w / 2, y = c.h + 0.002, dim = k.map((v) => v * 0.04), top = k.map((v) => v * 0.9);
        const cs = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
        cs.forEach(([ax, az], j) => { const [bx, bz] = cs[(j + 1) % 4]; seg([c.x + ax, y, c.z + az], [c.x + bx, y, c.z + bz], top, top); seg([c.x + ax, 0, c.z + az], [c.x + ax, y, c.z + az], dim, top); });
        if (c.held) seg([c.x, y, c.z], [c.x, y + 5.5, c.z], [1.4, 1.05, 0.15], [0, 0, 0]); });
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
      const m = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 });
      const l = new THREE.LineSegments(g, m); l.frustumCulled = false; scene.add(l); cleanup.push(() => { g.dispose(); m.dispose(); });
    }
    // ── 樓頂燈：紅漲綠跌，交易熱的會閃 ──
    const NC = NB, cP = new Float32Array(NC * 3), cS = new Float32Array(NC), cC = new Float32Array(NC * 3), cg = new THREE.BufferGeometry();
    cg.setAttribute("position", new THREE.BufferAttribute(cP, 3)); cg.setAttribute("aS", new THREE.BufferAttribute(cS, 1)); cg.setAttribute("aC", new THREE.BufferAttribute(cC, 3));
    const CK = 0.2;
    const coinMat = new THREE.ShaderMaterial({ uniforms: { uS: { value: PXK() * CK } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS;attribute vec3 aC;uniform float uS;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;vC=aC;gl_PointSize=clamp(aS*uS/(-mv.z),7.,34.);}`,
      fragmentShader: `varying vec3 vC;void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.;float core=smoothstep(.18,0.,r);float halo=exp(-r*r*8.)*.55;
        float spike=(exp(-abs(d.x)*90.)+exp(-abs(d.y)*90.))*exp(-r*2.5)*.35;float a=core*1.4+halo+spike;if(a<.01)discard;gl_FragColor=vec4(vC*a+vec3(core*.8),1.);}` });
    coinMat.userData.scale = CK; mats.push(coinMat);
    const coinPts = new THREE.Points(cg, coinMat); coinPts.frustumCulled = false; scene.add(coinPts); cleanup.push(() => { cg.dispose(); coinMat.dispose(); });
    // ── 車流：沿街道跑的光點（頭燈／尾燈） ──
    const NCAR = lite ? 260 : 480, cars = [], carP = new Float32Array(NCAR * 3), carC = new Float32Array(NCAR * 3), carS = new Float32Array(NCAR);
    for (let i = 0; i < NCAR; i++) { const ax = rnd() < 0.5, line = (Math.floor(rnd() * (2 * RG + 2)) - RG - 0.5) * SP, dir = rnd() < 0.5 ? 1 : -1;
      const col = TH.car[dir > 0 ? 0 : 1], b = 0.5 + rnd() * 0.6; cars.push({ ax, line: line + dir * 0.16, dir, ph: rnd(), sp: 0.012 + rnd() * 0.02 });
      carC.set([col[0] * b, col[1] * b, col[2] * b], i * 3); carS[i] = 0.6 + rnd() * 0.5; }
    const carG = new THREE.BufferGeometry(); carG.setAttribute("position", new THREE.BufferAttribute(carP, 3)); carG.setAttribute("aC", new THREE.BufferAttribute(carC, 3)); carG.setAttribute("aS", new THREE.BufferAttribute(carS, 1));
    const carM = new THREE.ShaderMaterial({ uniforms: { uS: { value: PXK() * 0.03 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS;attribute vec3 aC;uniform float uS;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;vC=aC*smoothstep(90.,30.,-mv.z);gl_PointSize=clamp(aS*uS/(-mv.z),1.2,9.);}`,
      fragmentShader: `varying vec3 vC;void main(){vec2 d=gl_PointCoord-.5;float a=exp(-dot(d,d)*20.);if(a<.02)discard;gl_FragColor=vec4(vC*a,1.);}` });
    carM.userData.scale = 0.03; mats.push(carM);
    { const pts = new THREE.Points(carG, carM); pts.frustumCulled = false; scene.add(pts); cleanup.push(() => { carG.dispose(); carM.dispose(); }); }
    const LCAR = CITY * 2.2;
    function updCars(t) { cars.forEach((c, i) => { const u = (((c.ph + t * c.sp * c.dir) % 1) + 1) % 1, v = (u - 0.5) * LCAR;
      if (c.ax) carP.set([v, 0.06, c.line], i * 3); else carP.set([c.line, 0.06, v], i * 3); }); carG.attributes.position.needsUpdate = true; }
    // ── 天空：上半球的星點＋地平線微光 ──
    {
      const n = lite ? 1600 : 3000, g = new THREE.BufferGeometry(), pp = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n);
      for (let i = 0; i < n; i++) { const v = new THREE.Vector3(gauss(), Math.abs(gauss()) * 0.7 + 0.08, gauss()).normalize().multiplyScalar(500 + rnd() * 200); pp.set([v.x, v.y, v.z], i * 3); sz[i] = (rnd() < 0.05 ? 2.2 : 1 + rnd() * 0.7) * DPR; ph[i] = rnd() * 6.28; }
      g.setAttribute("position", new THREE.BufferAttribute(pp, 3)); g.setAttribute("aS", new THREE.BufferAttribute(sz, 1)); g.setAttribute("aP", new THREE.BufferAttribute(ph, 1));
      const m = new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `attribute float aS,aP;uniform float uT;varying float vB;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vB=(0.55+0.45*sin(uT*1.3+aP))*smoothstep(20.,120.,position.y);gl_PointSize=aS;}`,
        fragmentShader: `varying float vB;void main(){vec2 d=gl_PointCoord-.5;float a=smoothstep(.5,.1,length(d));if(a<.02)discard;gl_FragColor=vec4(vec3(.6,.68,.82)*a*vB*.55,1.);}` });
      mats.push(m); const pts = new THREE.Points(g, m); pts.frustumCulled = false; scene.add(pts); cleanup.push(() => { g.dispose(); m.dispose(); });
      const hg = new THREE.SphereGeometry(800, 32, 16), hm = new THREE.ShaderMaterial({ uniforms: { uSky: { value: V3(TH.sky) }, uFog: { value: FOG } }, side: THREE.BackSide, depthWrite: false,
        vertexShader: `varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform vec3 uSky,uFog;varying vec3 vD;void main(){float y=vD.y;vec3 c=uFog+uSky*(.07+.15*exp(-abs(y)*14.))*step(0.,y)+uSky*.07*step(y,0.);gl_FragColor=vec4(c,1.);}` });
      const hs = new THREE.Mesh(hg, hm); hs.renderOrder = -1; scene.add(hs); cleanup.push(() => { hg.dispose(); hm.dispose(); });
    }

    // ── 鏡頭：開場從街上升起拉遠，之後交給手指 ──
    const cam = { az: 0.6, el: 0.62, dist: Math.max(W < H ? 40 : 31, CITY * (W < H ? 3.3 : 2.6)), tg: new THREE.Vector3(0, 3.6, 0) };   // 自己管鏡頭：只左右轉，上下滑留給頁面捲動
    const endR = cam.dist, INTRO = 3.4, EL0 = 0.62, HOME = new THREE.Vector3(0, 3.6, 0);
    let follow = null, fly = null;
    const tmp = new THREE.Vector3(), pv = new THREE.Vector3();
    const proj = (p) => { pv.copy(p).project(camera); return { x: (pv.x * 0.5 + 0.5) * W, y: (-pv.y * 0.5 + 0.5) * H, vis: pv.z < 1 && Math.abs(pv.x) < 1.15 && Math.abs(pv.y) < 1.15 }; };

    // ── 標籤 ──
    const lbWrap = $(".gxlbs"), ov = $("svg.gxov");
    const labeled = (() => { const nB = W < 500 ? 3 : 5, nM = W < 500 ? 2 : 3, pool = coins.slice(0, 80).filter((c) => isFinite(c.ch)), out = new Set(coins.slice(0, nB));   // 市值最大幾檔＋漲跌最大幾檔＋你持有的
      pool.slice().sort((a, b) => b.ch - a.ch).slice(0, nM).forEach((c) => { out.add(c); c.imp = true; }); pool.slice().sort((a, b) => a.ch - b.ch).slice(0, nM).forEach((c) => { out.add(c); c.imp = true; });
      coins.forEach((c) => { if (c.held) { out.add(c); c.imp = true; } }); return coins.filter((c) => out.has(c)); })();
    const mkLb = (c, ctr) => { const d = document.createElement("div"); d.className = "gxlb" + (ctr ? " ctr" : "");
      d.innerHTML = `${c.held ? "<i></i>" : ""}<span class="s${zh ? " zh" : ""}${c.held ? " y" : ""}">${esc(lbl(c))}</span><span class="c ${c.ch >= 0 ? "u" : "d"}">${pct(c.ch)}</span>`; lbWrap.appendChild(d); return d; };
    labeled.forEach((c) => (c.el = mkLb(c)));
    const ctrEl = mkLb(center, true);
    const armEls = districts.map((g) => { const d = document.createElement("div"); d.className = "gxdist"; d.textContent = g.name; lbWrap.appendChild(d); return { d, pos: g.pos }; });
    const mover = coins.slice(0, 40).filter((c) => isFinite(c.ch)).sort((a, b) => Math.abs(b.ch) - Math.abs(a.ch))[0];
    if (data.idx) $(".gxhud").innerHTML = `<div class="l"><small>${esc(data.idx.n === "BTC" ? "BITCOIN" : data.idx.n === "S&P 500" ? "S&P 500" : "TAIEX　加權指數")}</small><b>${data.idx.cur || ""}${pxf(data.idx.px)}<em class="${data.idx.ch >= 0 ? "u" : "d"}">${pct(data.idx.ch)}</em></b></div><div class="r"><i></i>${esc(data.date)}</div>`;
    { const ranked = coins.slice(0, 40).filter((c) => isFinite(c.ch)), up = ranked.slice().sort((a, b) => b.ch - a.ch)[0], dn = ranked.slice().sort((a, b) => a.ch - b.ch)[0], h = [center, ...coins].find((c) => c.held);
      const pk = (k, c) => c && { k, sym: c.sym, name: lbl(c), zh, ch: c.ch, chs: pct(c.ch) };
      if (opt.onInfo) opt.onInfo(`${data.src}・${data.when}`, [pk("漲最多", up), pk("跌最多", dn), h ? pk("你持有", h) : pk("中心", center)].filter(Boolean)); }
      if (opt.onRank) {   // 族群排行條：市值加權漲跌（幣圈沒族群，改用市值層級＋迷因幣、AI 幣）
        const L = all.filter((c) => isFinite(c.ch) && c.cap > 0), agg = (name, l) => { const cap = l.reduce((a, c) => a + c.cap, 0);
          return { name, ch: l.reduce((a, c) => a + c.ch * c.cap, 0) / cap, up: l.filter((c) => c.ch > 0).length, dn: l.filter((c) => c.ch < 0).length, n: l.length,
            top: l.slice().sort((a, b) => b.cap - a.cap).slice(0, 4).map((c) => ({ sym: c.sym, name: lbl(c), zh, ch: c.ch })) }; };
        let rows;
        if (mode === "cr") { const byR = L.slice().sort((a, b) => b.cap - a.cap);
          rows = [["大型幣", byR.slice(0, 10)], ["中型幣", byR.slice(10, 30)], ["小型幣", byR.slice(30)],
            ["迷因幣", L.filter((c) => /^(DOGE|SHIB|PEPE|WIF|BONK|FLOKI|TRUMP|BRETT|POPCAT|MOG|PENGU|FARTCOIN|SPX)$/.test(c.sym))],
            ["AI 幣", L.filter((c) => /^(RENDER|FET|TAO|WLD|NEAR|VIRTUAL|AI16Z|ARKM|GRT|AKT|IO)$/.test(c.sym))]].filter(([, l]) => l.length).map(([n, l]) => agg(n, l)); }
        else { const m = new Map(); L.forEach((c) => { const k = c.group || "其他"; if (!m.has(k)) m.set(k, []); m.get(k).push(c); });
          let g = [...m.entries()].map(([k, l]) => [k, l, l.reduce((a, c) => a + c.cap, 0)]).sort((a, b) => b[2] - a[2]);
          if (g.length > 8) g = [...g.slice(0, 7), ["其他", g.slice(7).flatMap((x) => x[1])]];
          rows = g.map(([n, l]) => agg(n, l)); }
        opt.onRank(rows.sort((a, b) => b.ch - a.ch)); }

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
    const hideCard = () => { if (!root.classList.contains("gxsel")) return; root.classList.remove("gxsel"); if (opt.onSelect) opt.onSelect(null); follow = null; fly = { c: null, t0: performance.now(), from: cam.tg.clone(), d0: cam.dist, d1: endR, e0: cam.el, e1: EL0 }; };
    function goTo(c) {   // 鏡頭繞到這棟樓「外側」（高樓都在中間），稍微俯看，不會卡進旁邊的大樓裡
      const a1 = c === center || Math.hypot(c.x, c.z) < 0.1 ? cam.az : Math.atan2(c.x, c.z), da = Math.atan2(Math.sin(a1 - cam.az), Math.cos(a1 - cam.az));
      fly = { c, t0: performance.now(), from: cam.tg.clone(), d0: cam.dist, d1: Math.max(9, 6 + c.h * 0.8), e0: cam.el, e1: 0.5, a0: cam.az, da }; follow = c; showCard(c); }
    let down = null, vaz = 0; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const pd = (e) => { down = { x: e.clientX, y: e.clientY, az: cam.az, lx: e.clientX, drag: false }; };
    const pm = (e) => { if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { down.drag = true; fly = null; try { renderer.domElement.setPointerCapture(e.pointerId); } catch (x) {} }
      if (down.drag) { vaz = -(e.clientX - down.lx) * 0.006; down.lx = e.clientX; cam.az = down.az - dx * 0.006; } };
    const pu = (e) => {
      if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), wasDrag = down.drag; down = null;
      if (wasDrag || moved > 8) return;
      const r = renderer.domElement.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      let best = null;
      for (const c of [center, ...coins]) { const el = c === center ? ctrEl : c.el, st = el && el._s; if (c === center ? +ctrEl.style.opacity > 0.5 : st && st.a > 0.5) {   // 1. 點到名字標籤
        const bx = c === center ? new DOMMatrix(getComputedStyle(ctrEl).transform).m41 : st.x, by = c === center ? new DOMMatrix(getComputedStyle(ctrEl).transform).m42 : st.y;
        if (x >= bx - 4 && x <= bx + el.offsetWidth + 4 && y >= by - 4 && y <= by + el.offsetHeight + 4) { best = c; break; } } }
      if (!best) { ray.setFromCamera(ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1), camera); const hit = ray.intersectObject(bMesh, false)[0]; if (hit && hit.instanceId != null) best = all[hit.instanceId]; }   // 2. 手指底下看得到的那棟
      if (!best) { let bd = 22; for (const c of all) { const s = proj(tmp.set(c.x, c.h + 0.18, c.z)); if (!s.vis) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = c; } } }   // 3. 很遠很小的樓：找最近的樓頂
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
    const t0 = performance.now(); let T = 0, bhPx = 0, litSel = null, heldOnly = false;
    { const hb = $(".gxheld"); if (all.some((c) => c.held)) { hb.hidden = false; hb.addEventListener("click", (e) => { e.stopPropagation(); heldOnly = !heldOnly; hb.classList.toggle("on", heldOnly); litSel = 0; kick(); }); } }   // 只看持股：其他樓變暗、只標持有的
    const p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    function frame(now) {
      raf = 0;
      if (!alive || paused || !root.isConnected || !inView || document.hidden) return;
      T = window.__GX_T != null ? window.__GX_T : (now - t0) / 1000;
      if (T < INTRO) {
        const e = ease(clamp(T / INTRO, 0, 1));
        cam.tg.set(0, lerp(1.4, 3.6, e), 0); cam.dist = Math.exp(lerp(Math.log(10), Math.log(endR), e)); cam.el = lerp(0.04, EL0, e); cam.az = lerp(-0.7, 0.6, e);
      } else if (fly) {
        const u = ease(clamp((now - fly.t0) / 1300, 0, 1)), dest = fly.c ? tmp.set(fly.c.x, fly.c.h * 0.7, fly.c.z) : tmp.copy(HOME);
        cam.tg.copy(fly.from).lerp(dest, u); cam.dist = lerp(fly.d0, fly.d1, u); cam.el = lerp(fly.e0, fly.e1, u); if (fly.da) cam.az = fly.a0 + fly.da * u;
        if (u >= 1) fly = null;
      } else if (follow) cam.tg.set(follow.x, follow.h * 0.7, follow.z);
      if (T >= INTRO && !(down && down.drag)) { cam.az += vaz; vaz *= 0.92; if (Math.abs(vaz) < 0.0007) vaz = 0; if (!vaz && !follow) cam.az += 0.0007; }
      camera.position.set(cam.tg.x + cam.dist * Math.cos(cam.el) * Math.sin(cam.az), cam.tg.y + cam.dist * Math.sin(cam.el), cam.tg.z + cam.dist * Math.cos(cam.el) * Math.cos(cam.az));
      camera.lookAt(cam.tg);
      camera.updateMatrixWorld();
      mats.forEach((m) => { if (m.uniforms.uT) m.uniforms.uT.value = T; });
      { const sc = fly ? fly.c : follow; if (sc !== litSel) { litSel = sc; all.forEach((c, i) => { const k = chCol(c), f = sc ? (c === sc ? 1.7 : 0.5) : heldOnly ? (c.held ? 1.6 : 0.18) : 1; aCol.set(k.map((v) => Math.min(v * f + (c === sc ? 0.08 : 0), 2.2)), i * 3); }); bG.attributes.aCol.needsUpdate = true; } }   // 選到的那棟變亮、其他變暗
      all.forEach((c, i) => { coinPos(c, T, p); cP[i * 3] = p.x; cP[i * 3 + 1] = p.y; cP[i * 3 + 2] = p.z;
        let s = 0.75 + 0.45 * c.w; if (c.hot) s *= 1 + 0.55 * Math.max(0, Math.sin(T * 6 + c.seed * 20));
        if (c === mover) s *= 1.15 + 0.15 * Math.sin(T * 5);
        cS[i] = s; cC.set(chCol(c), i * 3); });
      cg.attributes.position.needsUpdate = cg.attributes.aS.needsUpdate = cg.attributes.aC.needsUpdate = true;
      updCars(T);
      grade.uniforms.uFade.value = sm(0, 0.8, T);
      composer.render();

      // 標籤：找星點四周的空位，找不到就先不顯示；選取中只留選到的那顆
      const la = sm(INTRO - 0.6, INTRO + 0.2, T), selC = fly ? fly.c : follow, boxes = []; let svg = "";
      // 標籤尺寸記起來，不用每一格都量（每格量 DOM 會逼瀏覽器重排版，手機會卡）；字型還沒載完前不記
      const SZ = (el, dw, dh) => { if (el._w) return el._w; const w = el.offsetWidth, h = el.offsetHeight; if (w && (!document.fonts || document.fonts.status === "loaded")) el._w = [w, h]; return [w || dw, h || dh]; };
      const SL = [[14, -30], [-1, -30], [14, 14], [-1, 14], [14, -56], [-1, -56], [14, 40], [-1, 40]];   // -1＝放左邊
      const place = (el, wp, dim) => {   // 標籤記住上一次的位置，能用就不換；要換也用滑的，出現消失用淡入淡出
        const st = el._s || (el._s = { slot: -1, x: 0, y: 0, a: 0, init: false });
        const s = proj(wp), want = la * (typeof dim === "number" ? dim : dim ? 0.25 : 1), [bw, bh] = SZ(el, 80, 22);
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
        svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ax.toFixed(1)}" y2="${ay.toFixed(1)}" stroke="rgba(200,225,245,${(st.a * 0.55).toFixed(2)})" stroke-width=".9"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="1.4" fill="rgba(220,235,250,${(st.a * 0.8).toFixed(2)})"/>`; };
      { const s = proj(coinPos(center, T, tmp)); ctrEl.style.opacity = 0; if (s.vis && la > 0.02) { const rb = 6, bw = SZ(ctrEl, 110, 24)[0], x = clamp(s.x - bw / 2, 8, W - bw - 8), y = clamp(s.y - rb - 30, 58, H - 60);
        ctrEl.style.opacity = la * ((selC && selC !== center) || (heldOnly && !center.held) ? 0.25 : 1); ctrEl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; boxes.push({ x, y, w: bw, h: 18 }, { x: s.x - rb, y: s.y - rb, w: rb * 2, h: rb * 2 }); } }
      if (selC && selC !== center) { if (!selC.el) selC.el = mkLb(selC); place(selC.el, coinPos(selC, T, p), false); }
      // 放大時改成標「離鏡頭最近、畫面裡看得到的」那幾顆；全景時標固定的那幾顆
      const zoomed = T >= INTRO && cam.dist < endR * 0.55;
      let show = heldOnly ? coins.filter((c) => c.held) : labeled;
      if (zoomed && !heldOnly) { const cand = [];
        for (const c of coins) { if (c === selC) continue; const wp = coinPos(c, T, tmp), s = proj(wp); if (!s.vis || s.x < 10 || s.x > W - 10 || s.y < 60 || s.y > H - 40) continue;
          cand.push([c, camera.position.distanceTo(wp) * (c.el && c.el._s && c.el._s.a > 0.05 ? 0.8 : 1)]); }   // 正在顯示的加分，名單不會一直換
        show = cand.sort((a, b) => a[1] - b[1]).slice(0, W < 500 ? 7 : 12).map((x) => x[0]); }
      const showSet = new Set(show);
      for (const c of coins) if (c.el && c !== selC && !showSet.has(c)) { const st = c.el._s; if (st && st.a > 0) { st.a *= 0.78; if (st.a < 0.01) st.a = 0; c.el.style.opacity = st.a.toFixed(3); } }   // 不在名單裡的淡出
      // 已經顯示中的標籤先排位置（優先權高），沒顯示的才去找空位——避免「回來的標籤把正在顯示的擠掉」一直輪流閃
      const placeDist = () => armEls.forEach(({ d, pos }) => { const st = d._s || (d._s = { a: 0 }), s = proj(pos), [w, h] = SZ(d, 60, 18), x = clamp(s.x - w / 2, 12, W - w - 12), y = clamp(s.y - h / 2, 58, H - 46);
        const free = s.vis && la > 0.02 && !heldOnly && !zoomed && !boxes.some((b) => x < b.x + b.w + 6 && x + w + 6 > b.x && y < b.y + b.h + 4 && y + h + 4 > b.y);   // 街區名不壓到標籤
        if (free) boxes.push({ x, y, w, h });
        st.a += ((free ? la * (selC ? 0.3 : 0.95) : 0) - st.a) * 0.12; d.style.opacity = st.a.toFixed(3); d.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; });
      // 排位順序：漲跌最大＋持有的標籤 → 街區名 → 其他標籤（顯示中的先排，避免輪流閃）
      const order = show.map((c, i) => [c, i, (c.el && c.el._s && c.el._s.a > 0.05) ? 0 : 1]).sort((a, b) => a[2] - b[2] || a[1] - b[1]).map(([c]) => c);
      const put = (c) => { if (c === selC) return; if (!c.el) c.el = mkLb(c); place(c.el, coinPos(c, T, p), zoomed ? (selC ? 0.8 : 1) : !!selC); };
      if (zoomed) { order.forEach(put); placeDist(); } else { order.filter((c) => c.imp).forEach(put); placeDist(); order.filter((c) => !c.imp).forEach(put); }
      if (selC) { const s = proj(coinPos(selC, T, p)); if (s.vis) { const g = 20, L = 7, col = selC.ch >= 0 ? "255,90,100" : "53,208,138";
        svg += `<path d="M${s.x - g} ${s.y - g + L}V${s.y - g}H${s.x - g + L}M${s.x + g - L} ${s.y - g}H${s.x + g}V${s.y - g + L}M${s.x + g} ${s.y + g - L}V${s.y + g}H${s.x + g - L}M${s.x - g + L} ${s.y + g}H${s.x - g}V${s.y + g - L}" fill="none" stroke="rgb(${col})" stroke-width="1.5"/>
          <circle cx="${s.x}" cy="${s.y}" r="${g * 1.55}" fill="none" stroke="rgba(${col},.4)" stroke-width="1" stroke-dasharray="2 6" transform="rotate(${(-T * 50).toFixed(1)} ${s.x} ${s.y})"/>`; } }
      ov.innerHTML = svg;
      raf = requestAnimationFrame(frame);
    }
    window.__GX_STEP = (t) => { window.__GX_T = t; frame(performance.now()); cancelAnimationFrame(raf); };
    window.__GX_DBG = () => ({ az: cam.az, el: cam.el, dist: cam.dist, tg: cam.tg.toArray(), pos: camera.position.toArray(),  fade: grade.uniforms.uFade.value, W, H });
    window.__GX_RUN = () => { window.__GX_T = null; kick(); };
    window.__GX_PROJ = (sym) => { const c = all.find((x) => x.sym === sym); if (!c) return null; const s = proj(tmp.set(c.x, c.h * 0.5, c.z)); return { x: s.x, y: s.y, vis: s.vis }; };
    ctl.select = (sym) => { const c = sym === center.sym ? center : coins.find((x) => x.sym === sym); if (c) goTo(c); };
    window.__GX_TAP = (sym) => { const c = sym === center.sym ? center : coins.find((x) => x.sym === sym); if (c) goTo(c); };
    raf = requestAnimationFrame(frame);
  }
}
