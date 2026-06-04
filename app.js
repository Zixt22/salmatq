// ─── DATA ────────────────────────────────────────────────────────────────────
const pairs = [
  { sym:'BTC', name:'Bitcoin',    price:67420.50, chg:2.34,  icon:'₿', color:'#f7931a', high:68100, low:65200, cap:'$1.32T', vol:'$2.4B' },
  { sym:'ETH', name:'Ethereum',   price:3512.80,  chg:1.87,  icon:'Ξ', color:'#627eea', high:3600,  low:3400,  cap:'$421B',  vol:'$1.1B' },
  { sym:'SOL', name:'Solana',     price:168.40,   chg:4.56,  icon:'◎', color:'#9945ff', high:175,   low:162,   cap:'$74B',   vol:'$890M' },
  { sym:'MATIC',name:'Polygon',   price:0.892,    chg:3.12,  icon:'M', color:'#8247e5', high:0.94,  low:0.85,  cap:'$8.2B',  vol:'$210M' },
  { sym:'LINK', name:'Chainlink', price:14.72,    chg:-0.88, icon:'⬡', color:'#2a5ada', high:15.2,  low:14.1,  cap:'$8.6B',  vol:'$180M' },
  { sym:'AVAX', name:'Avalanche', price:38.14,    chg:2.11,  icon:'A', color:'#e84142', high:39.5,  low:36.2,  cap:'$15.6B', vol:'$320M' },
  { sym:'DOT',  name:'Polkadot',  price:7.83,     chg:-2.01, icon:'●', color:'#e6007a', high:8.1,   low:7.6,   cap:'$10.1B', vol:'$150M' },
  { sym:'ADA',  name:'Cardano',   price:0.524,    chg:1.14,  icon:'₳', color:'#0d56c4', high:0.54,  low:0.51,  cap:'$18.4B', vol:'$290M' },
];

const holdings = [
  { sym:'BTC', amount:0.2134 },
  { sym:'ETH', amount:3.812 },
  { sym:'SOL', amount:42.7 },
  { sym:'USDT',amount:1205, price:1, chg:0, icon:'$', color:'#26a17b' },
  { sym:'MATIC',amount:890 },
  { sym:'DOT', amount:120 },
];

let activePair = 0, isBuy = true, chartData = [], chartInstance = null, donutInstance = null;
const ANTHROPIC_API_KEY = 'YOUR_API_KEY_HERE';
const chatHistory = [];

// ─── UTILS ───────────────────────────────────────────────────────────────────
function fmt(p) {
  if (p >= 1000) return p.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  if (p >= 1) return p.toFixed(2);
  return p.toFixed(4);
}
function fmtBig(n) {
  if (n >= 1e9) return '$'+(n/1e9).toFixed(2)+'B';
  if (n >= 1e6) return '$'+(n/1e6).toFixed(1)+'M';
  return '$'+n.toFixed(0);
}

// ─── PAGE NAVIGATION ─────────────────────────────────────────────────────────
function showPage(id, btn) {
  document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
  document.getElementById('page-'+id).style.display = 'block';
  document.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  if (id === 'markets') buildMarketsTable();
  if (id === 'portfolio') buildPortfolio();
  if (id === 'earn') buildEarn();
  if (id === 'nfts') buildNFTs();
  if (id === 'trade') { setTimeout(renderChart, 50); }
}

// ─── TICKER ──────────────────────────────────────────────────────────────────
function buildTicker() {
  const inner = document.getElementById('tickerInner');
  const all = [...pairs,...pairs];
  inner.innerHTML = all.map(p=>`
    <div class="ticker-item">
      <span class="ticker-sym">${p.sym}/USDT</span>
      <span class="ticker-price" data-ticker="${p.sym}">$${fmt(p.price)}</span>
      <span class="ticker-chg ${p.chg>=0?'up':'dn'}">${p.chg>=0?'+':''}${p.chg.toFixed(2)}%</span>
    </div>`).join('');
}

// ─── SIDEBAR PAIRS ───────────────────────────────────────────────────────────
function buildPairList() {
  document.getElementById('pairList').innerHTML = pairs.map((p,i)=>`
    <div class="pair-row ${i===activePair?'active':''}" onclick="selectPair(${i})">
      <div class="pair-left">
        <div class="coin-icon" style="background:${p.color}22;color:${p.color}">${p.icon}</div>
        <div><div class="pair-name">${p.sym}</div><div style="font-size:10px;color:var(--text3);font-family:'Space Mono',monospace">/USDT</div></div>
      </div>
      <div class="pair-right">
        <div class="pair-price">${'$'+fmt(p.price)}</div>
        <div class="pair-chg ${p.chg>=0?'up':'dn'}">${p.chg>=0?'+':''}${p.chg.toFixed(2)}%</div>
      </div>
    </div>`).join('');
}

function selectPair(i) {
  activePair = i;
  const p = pairs[i];
  document.getElementById('activePairName').textContent = `${p.sym} / USDT`;
  document.getElementById('activeBigPrice').textContent = `$${fmt(p.price)}`;
  const chgEl = document.getElementById('activeBigChg');
  chgEl.textContent = `${p.chg>=0?'+':''}${p.chg.toFixed(2)}%`;
  chgEl.className = `big-chg ${p.chg>=0?'up':'dn'}`;
  document.getElementById('activeCoinIcon').textContent = p.icon;
  document.getElementById('activeCoinIcon').style.background = p.color;
  document.getElementById('stat-high').textContent = '$'+fmt(p.high);
  document.getElementById('stat-low').textContent = '$'+fmt(p.low);
  document.getElementById('priceInput').value = fmt(p.price);
  document.getElementById('orderPrice').textContent = fmt(p.price);
  document.getElementById('amountUnit').textContent = p.sym;
  document.getElementById('actionBtn').textContent = `${isBuy?'Buy':'Sell'} ${p.sym}`;
  buildPairList();
  generateCandleData(p.price);
  renderChart();
  buildOrderbook();
}

// ─── CHART ───────────────────────────────────────────────────────────────────
function generateCandleData(base) {
  chartData = [];
  let price = base * 0.94;
  const now = Date.now();
  for (let i=60;i>=0;i--) {
    const change = (Math.random()-0.48)*price*0.008;
    const close = price + change;
    chartData.push({ t:now-i*3600000, c:close, v:Math.random()*500+100 });
    price = close;
  }
}

function renderChart() {
  const canvas = document.getElementById('priceChart');
  if (!canvas) return;
  const parent = canvas.parentElement;
  canvas.width = parent.offsetWidth - 32;
  canvas.height = parent.offsetHeight - 32;
  if (chartInstance) { chartInstance.destroy(); chartInstance = null; }
  const labels = chartData.map(d=>new Date(d.t).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'}));
  const closes = chartData.map(d=>d.c);
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0,0,0,canvas.height*0.7);
  grad.addColorStop(0,'rgba(0,229,160,0.18)');
  grad.addColorStop(1,'rgba(0,229,160,0.00)');
  chartInstance = new Chart(canvas,{
    type:'line',
    data:{ labels, datasets:[
      { data:closes, borderColor:'#00e5a0', borderWidth:1.5, backgroundColor:grad, fill:true, tension:0.3, pointRadius:0, pointHoverRadius:4, yAxisID:'y' },
      { data:chartData.map(d=>d.v), type:'bar', backgroundColor:closes.map((c,i)=>i===0?'rgba(0,229,160,0.15)':c>=chartData[i-1].c?'rgba(0,229,160,0.15)':'rgba(255,77,106,0.12)'), yAxisID:'yVol' }
    ]},
    options:{
      responsive:false, animation:{duration:300},
      interaction:{mode:'index',intersect:false},
      plugins:{ legend:{display:false}, tooltip:{
        backgroundColor:'#1c2333', borderColor:'rgba(255,255,255,0.08)', borderWidth:1,
        titleColor:'#8a95a8', bodyColor:'#e8edf5', padding:10,
        callbacks:{ label:ctx=>ctx.datasetIndex===0?` $${fmt(ctx.parsed.y)}`:`Vol: ${ctx.parsed.y.toFixed(0)}` }
      }},
      scales:{
        x:{ ticks:{color:'#4a5568',font:{family:'Space Mono',size:9},maxRotation:0,autoSkip:true,maxTicksLimit:10}, grid:{color:'rgba(255,255,255,0.03)'}, border:{color:'rgba(255,255,255,0.06)'} },
        y:{ position:'right', ticks:{color:'#4a5568',font:{family:'Space Mono',size:9},callback:v=>'$'+fmt(v)}, grid:{color:'rgba(255,255,255,0.03)'}, border:{color:'rgba(255,255,255,0.06)'} },
        yVol:{ position:'left', ticks:{display:false}, grid:{display:false}, border:{display:false} }
      }
    }
  });
}

// ─── ORDERBOOK ───────────────────────────────────────────────────────────────
function buildOrderbook() {
  const p = pairs[activePair].price;
  let asks=[], bids=[], maxA=0, maxB=0;
  for(let i=8;i>=1;i--){ const price=p+i*p*0.0002, size=parseFloat((Math.random()*2+0.05).toFixed(4)); maxA=Math.max(maxA,size); asks.push({price,size}); }
  for(let i=1;i<=8;i++){ const price=p-i*p*0.0002, size=parseFloat((Math.random()*2+0.05).toFixed(4)); maxB=Math.max(maxB,size); bids.push({price,size}); }
  document.getElementById('askRows').innerHTML = asks.map(a=>`<div class="ob-row ask"><div class="ob-bar" style="width:${(a.size/maxA*100).toFixed(0)}%"></div><span>${fmt(a.price)}</span><span>${a.size.toFixed(4)}</span><span>${(a.price*a.size).toFixed(2)}</span></div>`).join('');
  document.getElementById('midPrice').textContent = '$'+fmt(p);
  document.getElementById('bidRows').innerHTML = bids.map(b=>`<div class="ob-row bid"><div class="ob-bar" style="width:${(b.size/maxB*100).toFixed(0)}%"></div><span>${fmt(b.price)}</span><span>${b.size.toFixed(4)}</span><span>${(b.price*b.size).toFixed(2)}</span></div>`).join('');
}

// ─── PANEL / ORDER ────────────────────────────────────────────────────────────
function switchPanel(p) {
  ['order','book','ai'].forEach(id=>{
    const el = document.getElementById('panel-'+id);
    el.style.display = id===p ? (id==='order'?'block':'flex') : 'none';
    document.getElementById('tab-'+id).className = 'panel-tab'+(id===p?' active':'');
  });
  if(p==='book') buildOrderbook();
}

function switchOrder(side) {
  isBuy = side==='buy';
  document.getElementById('buyTab').className = 'bs-tab buy'+(isBuy?' active':'');
  document.getElementById('sellTab').className = 'bs-tab sell'+(!isBuy?' active':'');
  document.getElementById('actionBtn').className = isBuy?'btn-buy':'btn-sell';
  document.getElementById('actionBtn').textContent = `${isBuy?'Buy':'Sell'} ${pairs[activePair].sym}`;
}

function setPct(pct) {
  const price = parseFloat(document.getElementById('priceInput').value)||pairs[activePair].price;
  const total = (1205*pct/100).toFixed(2);
  document.getElementById('totalInput').value = total;
  document.getElementById('amountInput').value = (total/price).toFixed(6);
}

function placeOrder() {
  const amount = document.getElementById('amountInput').value;
  const msg = document.getElementById('orderMsg');
  if (!amount || amount == 0) { msg.style.color='var(--red)'; msg.textContent='Enter an amount first'; return; }
  msg.style.color='var(--green)';
  msg.textContent = `✓ Order placed: ${isBuy?'Buy':'Sell'} ${amount} ${pairs[activePair].sym}`;
  setTimeout(()=>msg.textContent='', 3000);
}

// ─── TIMEFRAME BUTTONS ────────────────────────────────────────────────────────
document.querySelectorAll('.tf-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.tf-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    generateCandleData(pairs[activePair].price);
    renderChart();
  });
});

// ─── MARKETS PAGE ─────────────────────────────────────────────────────────────
let marketCat = 'all';
function filterCat(cat, btn) {
  marketCat = cat;
  document.querySelectorAll('.mf-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  buildMarketsTable();
}
function filterMarkets() { buildMarketsTable(); }

function buildMarketsTable() {
  const q = document.getElementById('marketSearch').value.toLowerCase();
  let data = [...pairs];
  if (marketCat==='top') data = [...data].sort((a,b)=>b.chg-a.chg).slice(0,5);
  if (marketCat==='loss') data = [...data].sort((a,b)=>a.chg-b.chg).slice(0,5);
  if (q) data = data.filter(p=>p.name.toLowerCase().includes(q)||p.sym.toLowerCase().includes(q));
  document.getElementById('marketsBody').innerHTML = data.map((p,i)=>`
    <tr onclick="goTrade('${p.sym}')">
      <td style="color:var(--text3);font-family:'Space Mono',monospace">${i+1}</td>
      <td><div class="coin-name-cell">
        <div class="coin-icon-sm" style="background:${p.color}22;color:${p.color}">${p.icon}</div>
        <div><div class="coin-name-text">${p.name}</div><div class="coin-sym-text">${p.sym}</div></div>
      </div></td>
      <td class="price-cell">$${fmt(p.price)}</td>
      <td class="chg-cell ${p.chg>=0?'up':'dn'}">${p.chg>=0?'+':''}${p.chg.toFixed(2)}%</td>
      <td class="cap-cell">${p.cap}</td>
      <td class="cap-cell">${p.vol}</td>
      <td>${miniChart(p)}</td>
      <td><button class="trade-btn" onclick="event.stopPropagation();goTrade('${p.sym}')">Trade</button></td>
    </tr>`).join('');
}

function miniChart(p) {
  const bars = 12;
  const heights = Array.from({length:bars},()=>Math.random()*100);
  const up = p.chg >= 0;
  return `<div class="mini-chart">${heights.map(h=>`<div class="mini-bar" style="height:${Math.max(h,10)}%;background:${up?'var(--green)':'var(--red)'};opacity:${0.3+Math.random()*0.7}"></div>`).join('')}</div>`;
}

function goTrade(sym) {
  const idx = pairs.findIndex(p=>p.sym===sym);
  if (idx >= 0) {
    showPage('trade', document.querySelector('.nav-link'));
    document.querySelectorAll('.nav-link').forEach(b=>{ if(b.textContent==='Trade') b.classList.add('active'); else b.classList.remove('active'); });
    selectPair(idx);
  }
}

// ─── PORTFOLIO PAGE ───────────────────────────────────────────────────────────
function buildPortfolio() {
  const holdData = holdings.map(h=>{
    const pair = pairs.find(p=>p.sym===h.sym) || h;
    const price = pair.price || h.price || 1;
    const chg = pair.chg || h.chg || 0;
    return { ...h, price, chg, value: h.amount * price, icon: pair.icon || h.icon, color: pair.color || h.color, name: pair.name || h.sym };
  });
  const total = holdData.reduce((s,h)=>s+h.value,0);
  document.getElementById('port-total-val').textContent = '$'+total.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});

  // Donut
  const colors = holdData.map(h=>h.color||'#888');
  if (donutInstance) { donutInstance.destroy(); donutInstance=null; }
  const dc = document.getElementById('donutChart');
  donutInstance = new Chart(dc,{
    type:'doughnut',
    data:{ labels:holdData.map(h=>h.sym), datasets:[{ data:holdData.map(h=>h.value), backgroundColor:colors.map(c=>c+'cc'), borderColor:colors, borderWidth:2 }] },
    options:{ responsive:false, plugins:{ legend:{display:false}, tooltip:{ backgroundColor:'#1c2333', callbacks:{ label:ctx=>`$${ctx.parsed.toFixed(2)} (${(ctx.parsed/total*100).toFixed(1)}%)` } } }, cutout:'68%' }
  });

  document.getElementById('donutLegend').innerHTML = holdData.map(h=>`
    <div class="donut-item">
      <div class="donut-name"><div class="donut-dot" style="background:${h.color}"></div>${h.sym}</div>
      <div class="donut-pct">${(h.value/total*100).toFixed(1)}%</div>
    </div>`).join('');

  document.getElementById('holdingsList').innerHTML = holdData.map(h=>`
    <div class="holding-row">
      <div class="holding-left">
        <div class="coin-icon" style="background:${h.color}22;color:${h.color};width:36px;height:36px;flex-shrink:0">${h.icon}</div>
        <div class="holding-info">
          <div class="holding-name">${h.name}</div>
          <div class="holding-amount">${h.amount} ${h.sym}</div>
        </div>
      </div>
      <div class="holding-right">
        <div class="holding-val">$${fmt(h.value)}</div>
        <div class="holding-chg ${h.chg>=0?'up':'dn'}">${h.chg>=0?'+':''}${h.chg.toFixed(2)}%</div>
      </div>
    </div>`).join('');
}

// ─── EARN PAGE ────────────────────────────────────────────────────────────────
function buildEarn() {
  const earnData = [
    { sym:'BTC', name:'Bitcoin', icon:'₿', color:'#f7931a', apy:4.2,  tvl:'$1.2B', min:'0.001 BTC', lock:'Flexible' },
    { sym:'ETH', name:'Ethereum',icon:'Ξ', color:'#627eea', apy:5.8,  tvl:'$890M', min:'0.01 ETH',  lock:'Flexible' },
    { sym:'SOL', name:'Solana',  icon:'◎', color:'#9945ff', apy:7.4,  tvl:'$320M', min:'1 SOL',     lock:'7 days' },
    { sym:'ADA', name:'Cardano', icon:'₳', color:'#0d56c4', apy:9.1,  tvl:'$180M', min:'100 ADA',   lock:'30 days' },
    { sym:'DOT', name:'Polkadot',icon:'●', color:'#e6007a', apy:12.5, tvl:'$95M',  min:'10 DOT',    lock:'28 days' },
    { sym:'MATIC',name:'Polygon',icon:'M', color:'#8247e5', apy:18.5, tvl:'$210M', min:'100 MATIC', lock:'60 days' },
  ];
  document.getElementById('earnGrid').innerHTML = earnData.map(e=>`
    <div class="earn-card">
      <div class="earn-card-top">
        <div class="earn-coin">
          <div class="earn-coin-icon" style="background:${e.color}22;color:${e.color}">${e.icon}</div>
          <div><div class="earn-coin-name">${e.name}</div><div class="earn-coin-sym">${e.sym}</div></div>
        </div>
        <div style="text-align:right">
          <div class="earn-apy-label">APY</div>
          <div class="earn-apy">${e.apy}%</div>
        </div>
      </div>
      <div class="earn-stats">
        <div class="earn-stat"><div class="earn-stat-label">TVL</div><div class="earn-stat-val">${e.tvl}</div></div>
        <div class="earn-stat"><div class="earn-stat-label">Min</div><div class="earn-stat-val">${e.min}</div></div>
        <div class="earn-stat"><div class="earn-stat-label">Lock</div><div class="earn-stat-val">${e.lock}</div></div>
        <div class="earn-stat"><div class="earn-stat-label">Rewards</div><div class="earn-stat-val" style="color:var(--green)">Daily</div></div>
      </div>
      <button class="earn-btn" onclick="earnClick('${e.sym}')">Stake ${e.sym}</button>
    </div>`).join('');
}

function earnClick(sym) {
  const btn = event.target;
  btn.textContent = '✓ Staked!';
  btn.style.background = 'rgba(0,229,160,0.2)';
  setTimeout(()=>{ btn.textContent=`Stake ${sym}`; btn.style.background=''; },2000);
}

// ─── NFT PAGE ─────────────────────────────────────────────────────────────────
function buildNFTs() {
  const nfts = [
    { name:'Cosmic Ape #4821', creator:'@cryptoartist', price:'2.4 ETH', emoji:'🦍', bg:'linear-gradient(135deg,#1a0533,#4a1082)', cat:'Art' },
    { name:'Neon Dragon #77',  creator:'@dragonforge',  price:'1.8 ETH', emoji:'🐉', bg:'linear-gradient(135deg,#0d1f3c,#1a4080)', cat:'Art' },
    { name:'Pixel Warrior #12',creator:'@pixelguild',   price:'0.9 ETH', emoji:'⚔️', bg:'linear-gradient(135deg,#1a1a0d,#4a4a00)', cat:'Gaming' },
    { name:'Sound Wave #003',  creator:'@audiochain',   price:'0.5 ETH', emoji:'🎵', bg:'linear-gradient(135deg,#0d2233,#004466)', cat:'Music' },
    { name:'Galaxy Pass #99',  creator:'@galaxydao',    price:'3.2 ETH', emoji:'🌌', bg:'linear-gradient(135deg,#0a0a1a,#1a1a4a)', cat:'Art' },
    { name:'Sport Star #44',   creator:'@sportsnft',    price:'1.1 ETH', emoji:'⚽', bg:'linear-gradient(135deg,#0d1a0d,#1a4a1a)', cat:'Sport' },
    { name:'Cyber Punk #501',  creator:'@cyberlab',     price:'4.5 ETH', emoji:'🤖', bg:'linear-gradient(135deg,#1a0d0d,#4a1a00)', cat:'Art' },
    { name:'Bass Drop #17',    creator:'@dj3000',       price:'0.3 ETH', emoji:'🎧', bg:'linear-gradient(135deg,#1a0033,#330066)', cat:'Music' },
  ];
  document.getElementById('nftGrid').innerHTML = nfts.map(n=>`
    <div class="nft-card">
      <div class="nft-art" style="background:${n.bg}">
        <span>${n.emoji}</span>
        <div class="nft-badge">${n.cat}</div>
      </div>
      <div class="nft-info">
        <div class="nft-name">${n.name}</div>
        <div class="nft-creator">${n.creator}</div>
        <div class="nft-bottom">
          <div><div class="nft-price-label">Current price</div><div class="nft-price">${n.price}</div></div>
          <button class="nft-buy-btn">Buy now</button>
        </div>
      </div>
    </div>`).join('');
}

// ─── AI CHAT ──────────────────────────────────────────────────────────────────
function buildMarketCtx() {
  return pairs.map(p=>`${p.sym}/USDT: $${fmt(p.price)} (${p.chg>=0?'+':''}${p.chg.toFixed(2)}% 24h)`).join('\n');
}

async function sendAiMsg() {
  const input = document.getElementById('aiInput');
  const text = input.value.trim();
  if (!text) return;
  input.value = '';
  appendUserMsg(text);
  await callClaude(text);
}

function sendSuggestion(btn) {
  document.getElementById('aiInput').value = btn.textContent;
  btn.closest('.ai-suggestions').remove();
  sendAiMsg();
}

function appendUserMsg(text) {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg user';
  div.innerHTML = `<div class="ai-avatar">U</div><div class="ai-bubble">${text}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function appendBotMsg(text) {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg bot';
  div.innerHTML = `<div class="ai-avatar">S</div><div class="ai-bubble">${text.replace(/\n/g,'<br>')}</div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function showTyping() {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg bot'; div.id = 'typingIndicator';
  div.innerHTML = `<div class="ai-avatar">S</div><div class="ai-bubble"><div class="ai-typing"><span></span><span></span><span></span></div></div>`;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function removeTyping() { const el=document.getElementById('typingIndicator'); if(el) el.remove(); }

async function callClaude(msg) {
  showTyping();
  chatHistory.push({role:'user',content:msg});
  const system = `Eres el asistente de IA de SALMATQ, plataforma de trading cripto. Respondes en el mismo idioma del usuario. Datos del mercado en tiempo real:\n\n${buildMarketCtx()}\n\nPar activo: ${pairs[activePair].sym}/USDT a $${fmt(pairs[activePair].price)}.\n\nSé conciso (3-4 frases), analítico y útil. No das consejos financieros directos.`;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-calls':'true'},
      body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:400,system,messages:chatHistory})
    });
    const data = await res.json();
    if (data.error) { removeTyping(); appendBotMsg('⚠️ Añade tu API key de Anthropic en app.js para activar el chat.'); chatHistory.pop(); return; }
    const reply = data.content[0].text;
    chatHistory.push({role:'assistant',content:reply});
    removeTyping(); appendBotMsg(reply);
  } catch(e) {
    removeTyping(); appendBotMsg('⚠️ Error de conexión. Revisa tu API key en app.js');
    chatHistory.pop();
  }
}

// ─── LIVE PRICES ─────────────────────────────────────────────────────────────
function updatePrices() {
  pairs.forEach(p=>{ p.price = Math.max(p.price + (Math.random()-0.495)*p.price*0.0008, p.price*0.8); });
  document.querySelectorAll('[data-ticker]').forEach(el=>{ const p=pairs.find(p=>p.sym===el.dataset.ticker); if(p) el.textContent='$'+fmt(p.price); });
  const p = pairs[activePair];
  document.getElementById('activeBigPrice').textContent = '$'+fmt(p.price);
  document.getElementById('priceInput').value = fmt(p.price);
  document.getElementById('orderPrice').textContent = fmt(p.price);
  const midEl = document.getElementById('midPrice'); if(midEl) midEl.textContent='$'+fmt(p.price);
  if (chartData.length>0&&chartInstance) { chartData[chartData.length-1].c=p.price; chartInstance.data.datasets[0].data[chartData.length-1]=p.price; chartInstance.update('none'); }
  const total = 0.2134*pairs[0].price+3.812*pairs[1].price+42.7*pairs[2].price+890*pairs[3].price+1205;
  const portEl = document.getElementById('portTotal'); if(portEl) portEl.textContent='$'+total.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const portTotalVal = document.getElementById('port-total-val'); if(portTotalVal) portTotalVal.textContent='$'+total.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
buildTicker();
buildPairList();
generateCandleData(pairs[0].price);
setTimeout(renderChart, 100);
buildOrderbook();
setInterval(updatePrices, 1200);
setInterval(buildOrderbook, 5000);
