// ─── STATE ───────────────────────────────────────────────────────────────────
const STARTING_BALANCE = 10000;
const ANTHROPIC_API_KEY = 'YOUR_API_KEY_HERE';

let state = loadState();
let prices = {};
let chartData = [];
let chartInstance = null;
let donutInstance = null;
let activePair = 0;
let isBuy = true;
const chatHistory = [];

function defaultState() {
  return {
    balance: STARTING_BALANCE,
    holdings: {},
    trades: [],
    user: 'Trader_' + Math.random().toString(36).substr(2,5).toUpperCase()
  };
}

function loadState() {
  try { return JSON.parse(localStorage.getItem('salmatq_state')) || defaultState(); }
  catch(e) { return defaultState(); }
}

function saveState() {
  localStorage.setItem('salmatq_state', JSON.stringify(state));
}

// ─── PAIRS ───────────────────────────────────────────────────────────────────
const pairs = [
  { sym:'BTC',  name:'Bitcoin',    icon:'₿', color:'#f7931a', id:'bitcoin' },
  { sym:'ETH',  name:'Ethereum',   icon:'Ξ', color:'#627eea', id:'ethereum' },
  { sym:'SOL',  name:'Solana',     icon:'◎', color:'#9945ff', id:'solana' },
  { sym:'MATIC',name:'Polygon',    icon:'M', color:'#8247e5', id:'matic-network' },
  { sym:'LINK', name:'Chainlink',  icon:'⬡', color:'#2a5ada', id:'chainlink' },
  { sym:'AVAX', name:'Avalanche',  icon:'A', color:'#e84142', id:'avalanche-2' },
  { sym:'DOT',  name:'Polkadot',   icon:'●', color:'#e6007a', id:'polkadot' },
  { sym:'ADA',  name:'Cardano',    icon:'₳', color:'#0d56c4', id:'cardano' },
];

// ─── UTILS ───────────────────────────────────────────────────────────────────
function fmt(p) {
  if (!p) return '0.00';
  if (p >= 1000) return p.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  if (p >= 1) return p.toFixed(2);
  return p.toFixed(4);
}
function fmtUSD(n) { return '$' + fmt(n); }
function getPrice(sym) { return prices[sym] || pairs.find(p=>p.sym===sym)?.fallback || 0; }

// ─── FETCH REAL PRICES ───────────────────────────────────────────────────────
async function fetchPrices() {
  try {
    const ids = pairs.map(p=>p.id).join(',');
    const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true`);
    const data = await res.json();
    pairs.forEach(p => {
      if (data[p.id]) {
        prices[p.sym] = data[p.id].usd;
        p.price = data[p.id].usd;
        p.chg = data[p.id].usd_24h_change || 0;
        p.fallback = data[p.id].usd;
      }
    });
    updateAllPriceDisplays();
  } catch(e) {
    // fallback to simulated prices if API fails
    if (!pairs[0].price) {
      pairs[0].price = 67420; pairs[1].price = 3512; pairs[2].price = 168;
      pairs[3].price = 0.89; pairs[4].price = 14.7; pairs[5].price = 38.1;
      pairs[6].price = 7.83; pairs[7].price = 0.52;
      pairs.forEach(p => { prices[p.sym] = p.price; p.chg = (Math.random()-0.5)*5; });
    }
    pairs.forEach(p => { p.price *= 1 + (Math.random()-0.495)*0.001; prices[p.sym] = p.price; });
    updateAllPriceDisplays();
  }
}

function updateAllPriceDisplays() {
  // ticker
  document.querySelectorAll('[data-ticker]').forEach(el => {
    const p = pairs.find(p=>p.sym===el.dataset.ticker);
    if (p) el.textContent = fmtUSD(p.price);
  });
  // sidebar
  buildPairList();
  // active pair header
  const p = pairs[activePair];
  if (p) {
    document.getElementById('activeBigPrice').textContent = fmtUSD(p.price);
    document.getElementById('priceInput').value = fmt(p.price);
    document.getElementById('orderPrice').textContent = fmt(p.price);
    const chgEl = document.getElementById('activeBigChg');
    chgEl.textContent = `${p.chg>=0?'+':''}${p.chg.toFixed(2)}%`;
    chgEl.className = `big-chg ${p.chg>=0?'up':'dn'}`;
  }
  // chart live tick
  if (chartData.length>0 && chartInstance && p) {
    chartData[chartData.length-1].c = p.price;
    chartInstance.data.datasets[0].data[chartData.length-1] = p.price;
    chartInstance.update('none');
  }
  // portfolio value
  updatePortfolioStrip();
}

// ─── PAGE NAV ─────────────────────────────────────────────────────────────────
function showPage(id, btn) {
  document.querySelectorAll('.page').forEach(p=>p.style.display='none');
  document.getElementById('page-'+id).style.display='block';
  document.querySelectorAll('.nav-link').forEach(b=>b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  if (id==='markets') buildMarketsTable();
  if (id==='portfolio') buildPortfolio();
  if (id==='earn') buildEarn();
  if (id==='nfts') buildNFTs();
  if (id==='trade') setTimeout(renderChart, 50);
  if (id==='history') buildHistory();
  if (id==='leaderboard') buildLeaderboard();
}

// ─── TICKER ──────────────────────────────────────────────────────────────────
function buildTicker() {
  const inner = document.getElementById('tickerInner');
  const all = [...pairs,...pairs];
  inner.innerHTML = all.map(p=>`
    <div class="ticker-item">
      <span class="ticker-sym">${p.sym}/USDT</span>
      <span class="ticker-price" data-ticker="${p.sym}">${fmtUSD(p.price||0)}</span>
      <span class="ticker-chg ${(p.chg||0)>=0?'up':'dn'}">${(p.chg||0)>=0?'+':''}${(p.chg||0).toFixed(2)}%</span>
    </div>`).join('');
}

// ─── SIDEBAR ─────────────────────────────────────────────────────────────────
function buildPairList() {
  document.getElementById('pairList').innerHTML = pairs.map((p,i)=>`
    <div class="pair-row ${i===activePair?'active':''}" onclick="selectPair(${i})">
      <div class="pair-left">
        <div class="coin-icon" style="background:${p.color}22;color:${p.color}">${p.icon}</div>
        <div><div class="pair-name">${p.sym}</div><div style="font-size:10px;color:var(--text3);font-family:'Space Mono',monospace">/USDT</div></div>
      </div>
      <div class="pair-right">
        <div class="pair-price">${fmtUSD(p.price||0)}</div>
        <div class="pair-chg ${(p.chg||0)>=0?'up':'dn'}">${(p.chg||0)>=0?'+':''}${(p.chg||0).toFixed(2)}%</div>
      </div>
    </div>`).join('');
}

function selectPair(i) {
  activePair = i;
  const p = pairs[i];
  document.getElementById('activePairName').textContent = `${p.sym} / USDT`;
  document.getElementById('activeBigPrice').textContent = fmtUSD(p.price||0);
  const chgEl = document.getElementById('activeBigChg');
  chgEl.textContent = `${(p.chg||0)>=0?'+':''}${(p.chg||0).toFixed(2)}%`;
  chgEl.className = `big-chg ${(p.chg||0)>=0?'up':'dn'}`;
  document.getElementById('activeCoinIcon').textContent = p.icon;
  document.getElementById('activeCoinIcon').style.background = p.color;
  document.getElementById('priceInput').value = fmt(p.price||0);
  document.getElementById('orderPrice').textContent = fmt(p.price||0);
  document.getElementById('amountUnit').textContent = p.sym;
  document.getElementById('actionBtn').textContent = `${isBuy?'Buy':'Sell'} ${p.sym}`;
  buildPairList();
  generateCandleData(p.price||67000);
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
    price = Math.max(price+change, price*0.8);
    chartData.push({ t:now-i*3600000, c:price, v:Math.random()*500+100 });
  }
  if (pairs[activePair]?.price) chartData[chartData.length-1].c = pairs[activePair].price;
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
        callbacks:{ label:ctx=>ctx.datasetIndex===0?` ${fmtUSD(ctx.parsed.y)}`:`Vol: ${ctx.parsed.y.toFixed(0)}` }
      }},
      scales:{
        x:{ ticks:{color:'#4a5568',font:{family:'Space Mono',size:9},maxRotation:0,autoSkip:true,maxTicksLimit:10}, grid:{color:'rgba(255,255,255,0.03)'}, border:{color:'rgba(255,255,255,0.06)'} },
        y:{ position:'right', ticks:{color:'#4a5568',font:{family:'Space Mono',size:9},callback:v=>fmtUSD(v)}, grid:{color:'rgba(255,255,255,0.03)'}, border:{color:'rgba(255,255,255,0.06)'} },
        yVol:{ position:'left', ticks:{display:false}, grid:{display:false}, border:{display:false} }
      }
    }
  });
}

// ─── ORDERBOOK ───────────────────────────────────────────────────────────────
function buildOrderbook() {
  const p = pairs[activePair]?.price || 100;
  let asks=[], bids=[], maxA=0, maxB=0;
  for(let i=8;i>=1;i--){ const price=p+i*p*0.0002, size=parseFloat((Math.random()*2+0.05).toFixed(4)); maxA=Math.max(maxA,size); asks.push({price,size}); }
  for(let i=1;i<=8;i++){ const price=p-i*p*0.0002, size=parseFloat((Math.random()*2+0.05).toFixed(4)); maxB=Math.max(maxB,size); bids.push({price,size}); }
  const ar = document.getElementById('askRows');
  const br = document.getElementById('bidRows');
  const mp = document.getElementById('midPrice');
  if(ar) ar.innerHTML = asks.map(a=>`<div class="ob-row ask"><div class="ob-bar" style="width:${(a.size/maxA*100).toFixed(0)}%"></div><span>${fmt(a.price)}</span><span>${a.size.toFixed(4)}</span><span>${(a.price*a.size).toFixed(2)}</span></div>`).join('');
  if(mp) mp.textContent = fmtUSD(p);
  if(br) br.innerHTML = bids.map(b=>`<div class="ob-row bid"><div class="ob-bar" style="width:${(b.size/maxB*100).toFixed(0)}%"></div><span>${fmt(b.price)}</span><span>${b.size.toFixed(4)}</span><span>${(b.price*b.size).toFixed(2)}</span></div>`).join('');
}

// ─── PANEL / ORDER ────────────────────────────────────────────────────────────
function switchPanel(p) {
  ['order','book','ai'].forEach(id=>{
    const el = document.getElementById('panel-'+id);
    if(!el) return;
    el.style.display = id===p?(id==='order'?'block':'flex'):'none';
    const tab = document.getElementById('tab-'+id);
    if(tab) tab.className = 'panel-tab'+(id===p?' active':'');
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
  const p = pairs[activePair];
  const price = p.price || 1;
  if (isBuy) {
    const total = (state.balance * pct / 100).toFixed(2);
    document.getElementById('totalInput').value = total;
    document.getElementById('amountInput').value = (total/price).toFixed(6);
  } else {
    const held = state.holdings[p.sym] || 0;
    const amount = (held * pct / 100).toFixed(6);
    document.getElementById('amountInput').value = amount;
    document.getElementById('totalInput').value = (amount * price).toFixed(2);
  }
}

// ─── PLACE ORDER (PAPER TRADING) ─────────────────────────────────────────────
function placeOrder() {
  const p = pairs[activePair];
  const price = p.price || 0;
  const amount = parseFloat(document.getElementById('amountInput').value);
  const msg = document.getElementById('orderMsg');

  if (!price) { showMsg(msg, '⚠️ Waiting for price data...', 'var(--red)'); return; }
  if (!amount || amount <= 0) { showMsg(msg, '⚠️ Enter a valid amount', 'var(--red)'); return; }

  const total = amount * price;

  if (isBuy) {
    if (total > state.balance) { showMsg(msg, `⚠️ Insufficient balance. You have ${fmtUSD(state.balance)}`, 'var(--red)'); return; }
    state.balance -= total;
    state.holdings[p.sym] = (state.holdings[p.sym] || 0) + amount;
    recordTrade('BUY', p.sym, amount, price, total);
    showMsg(msg, `✓ Bought ${amount.toFixed(6)} ${p.sym} for ${fmtUSD(total)}`, 'var(--green)');
  } else {
    const held = state.holdings[p.sym] || 0;
    if (amount > held) { showMsg(msg, `⚠️ You only have ${held.toFixed(6)} ${p.sym}`, 'var(--red)'); return; }
    state.holdings[p.sym] -= amount;
    if (state.holdings[p.sym] < 0.000001) delete state.holdings[p.sym];
    state.balance += total;
    recordTrade('SELL', p.sym, amount, price, total);
    showMsg(msg, `✓ Sold ${amount.toFixed(6)} ${p.sym} for ${fmtUSD(total)}`, 'var(--green)');
  }

  saveState();
  document.getElementById('amountInput').value = '';
  document.getElementById('totalInput').value = '';
  updatePortfolioStrip();
  updateBalanceDisplay();
}

function recordTrade(side, sym, amount, price, total) {
  state.trades.unshift({ side, sym, amount, price, total, time: Date.now() });
  if (state.trades.length > 100) state.trades = state.trades.slice(0,100);
}

function showMsg(el, text, color) {
  el.style.color = color;
  el.textContent = text;
  setTimeout(()=>el.textContent='', 4000);
}

// ─── PORTFOLIO STRIP ─────────────────────────────────────────────────────────
function updatePortfolioStrip() {
  let totalHoldings = 0;
  Object.entries(state.holdings).forEach(([sym, amount]) => {
    const price = prices[sym] || pairs.find(p=>p.sym===sym)?.price || 0;
    totalHoldings += amount * price;
  });
  const total = state.balance + totalHoldings;
  const pnl = total - STARTING_BALANCE;
  const portEl = document.getElementById('portTotal');
  if (portEl) { portEl.textContent = fmtUSD(total); portEl.className = 'port-val '+(pnl>=0?'up':'dn'); }
  const pnlEl = document.getElementById('portPnl');
  if (pnlEl) { pnlEl.textContent = `${pnl>=0?'+':''}${fmtUSD(pnl)} total P&L`; pnlEl.style.color = pnl>=0?'var(--green)':'var(--red)'; }
}

function updateBalanceDisplay() {
  const el = document.getElementById('balanceDisplay');
  if (el) el.textContent = fmtUSD(state.balance);
}

// ─── TIMEFRAME ───────────────────────────────────────────────────────────────
document.querySelectorAll('.tf-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    document.querySelectorAll('.tf-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    generateCandleData(pairs[activePair].price||67000);
    renderChart();
  });
});

// ─── MARKETS ─────────────────────────────────────────────────────────────────
let marketCat = 'all';
function filterCat(cat, btn) {
  marketCat = cat;
  document.querySelectorAll('.market-filter-btns .mf-btn').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  buildMarketsTable();
}
function filterMarkets() { buildMarketsTable(); }

function buildMarketsTable() {
  const q = (document.getElementById('marketSearch')?.value||'').toLowerCase();
  let data = [...pairs].filter(p=>p.price);
  if (marketCat==='top') data = [...data].sort((a,b)=>b.chg-a.chg).slice(0,5);
  if (marketCat==='loss') data = [...data].sort((a,b)=>a.chg-b.chg).slice(0,5);
  if (q) data = data.filter(p=>p.name.toLowerCase().includes(q)||p.sym.toLowerCase().includes(q));
  const tbody = document.getElementById('marketsBody');
  if (!tbody) return;
  tbody.innerHTML = data.map((p,i)=>`
    <tr onclick="goTrade('${p.sym}')">
      <td style="color:var(--text3);font-family:'Space Mono',monospace">${i+1}</td>
      <td><div class="coin-name-cell">
        <div class="coin-icon-sm" style="background:${p.color}22;color:${p.color}">${p.icon}</div>
        <div><div class="coin-name-text">${p.name}</div><div class="coin-sym-text">${p.sym}</div></div>
      </div></td>
      <td class="price-cell">${fmtUSD(p.price)}</td>
      <td class="chg-cell ${p.chg>=0?'up':'dn'}">${p.chg>=0?'+':''}${p.chg.toFixed(2)}%</td>
      <td class="cap-cell">${p.cap||'—'}</td>
      <td class="cap-cell">${p.vol||'—'}</td>
      <td>${miniChart(p)}</td>
      <td><button class="trade-btn" onclick="event.stopPropagation();goTrade('${p.sym}')">Trade</button></td>
    </tr>`).join('');
}

function miniChart(p) {
  const bars = 12;
  const up = (p.chg||0) >= 0;
  return `<div class="mini-chart">${Array.from({length:bars},()=>`<div class="mini-bar" style="height:${Math.max(Math.random()*100,10)}%;background:${up?'var(--green)':'var(--red)'};opacity:${0.3+Math.random()*0.7}"></div>`).join('')}</div>`;
}

function goTrade(sym) {
  const idx = pairs.findIndex(p=>p.sym===sym);
  if (idx >= 0) {
    document.querySelectorAll('.nav-link').forEach(b=>{ b.classList.toggle('active', b.textContent==='Trade'); });
    showPage('trade', null);
    selectPair(idx);
  }
}

// ─── PORTFOLIO PAGE ───────────────────────────────────────────────────────────
function buildPortfolio() {
  const holdData = [];
  Object.entries(state.holdings).forEach(([sym, amount]) => {
    const pair = pairs.find(p=>p.sym===sym);
    if (!pair || !pair.price) return;
    holdData.push({ sym, amount, price:pair.price, value:amount*pair.price, chg:pair.chg||0, icon:pair.icon, color:pair.color, name:pair.name });
  });
  // Add USDT cash
  holdData.push({ sym:'USDT', amount:state.balance, price:1, value:state.balance, chg:0, icon:'$', color:'#26a17b', name:'USD Tether' });

  const total = holdData.reduce((s,h)=>s+h.value,0);
  const pnl = total - STARTING_BALANCE;
  const pnlPct = ((total-STARTING_BALANCE)/STARTING_BALANCE*100).toFixed(2);

  document.getElementById('port-total-val').textContent = fmtUSD(total);
  const pnlEl = document.getElementById('port-pnl');
  if (pnlEl) { pnlEl.textContent = `${pnl>=0?'+':''}${fmtUSD(pnl)} (${pnl>=0?'+':''}${pnlPct}%)`; pnlEl.className = 'port-card-sub '+(pnl>=0?'up':'dn'); }

  const best = [...holdData].filter(h=>h.sym!=='USDT').sort((a,b)=>b.chg-a.chg)[0];
  const worst = [...holdData].filter(h=>h.sym!=='USDT').sort((a,b)=>a.chg-b.chg)[0];
  const bestEl = document.getElementById('port-best'); if(bestEl&&best) { bestEl.textContent=`${best.sym} +${best.chg.toFixed(2)}%`; }
  const worstEl = document.getElementById('port-worst'); if(worstEl&&worst) { worstEl.textContent=`${worst.sym} ${worst.chg.toFixed(2)}%`; }

  // Donut
  if (donutInstance) { donutInstance.destroy(); donutInstance=null; }
  const dc = document.getElementById('donutChart');
  if (dc && holdData.length > 0) {
    donutInstance = new Chart(dc,{
      type:'doughnut',
      data:{ labels:holdData.map(h=>h.sym), datasets:[{ data:holdData.map(h=>h.value), backgroundColor:holdData.map(h=>h.color+'cc'), borderColor:holdData.map(h=>h.color), borderWidth:2 }] },
      options:{ responsive:false, plugins:{ legend:{display:false}, tooltip:{ backgroundColor:'#1c2333', callbacks:{ label:ctx=>`${fmtUSD(ctx.parsed)} (${(ctx.parsed/total*100).toFixed(1)}%)` } } }, cutout:'68%' }
    });
  }

  const legendEl = document.getElementById('donutLegend');
  if (legendEl) legendEl.innerHTML = holdData.map(h=>`
    <div class="donut-item">
      <div class="donut-name"><div class="donut-dot" style="background:${h.color}"></div>${h.sym}</div>
      <div class="donut-pct">${(h.value/total*100).toFixed(1)}%</div>
    </div>`).join('');

  const holdingsEl = document.getElementById('holdingsList');
  if (holdingsEl) holdingsEl.innerHTML = holdData.map(h=>`
    <div class="holding-row">
      <div class="holding-left">
        <div class="coin-icon" style="background:${h.color}22;color:${h.color};width:36px;height:36px;flex-shrink:0">${h.icon}</div>
        <div class="holding-info">
          <div class="holding-name">${h.name}</div>
          <div class="holding-amount">${h.amount.toFixed(h.sym==='USDT'?2:6)} ${h.sym}</div>
        </div>
      </div>
      <div class="holding-right">
        <div class="holding-val">${fmtUSD(h.value)}</div>
        <div class="holding-chg ${h.chg>=0?'up':'dn'}">${h.chg>=0?'+':''}${h.chg.toFixed(2)}%</div>
      </div>
    </div>`).join('');
}

// ─── TRADE HISTORY ────────────────────────────────────────────────────────────
function buildHistory() {
  const el = document.getElementById('historyBody');
  if (!el) return;
  if (state.trades.length === 0) { el.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text3);padding:40px">No trades yet. Start trading!</td></tr>'; return; }
  el.innerHTML = state.trades.map(t=>`
    <tr>
      <td><span class="trade-side-badge ${t.side==='BUY'?'buy':'sell'}">${t.side}</span></td>
      <td style="font-weight:600">${t.sym}/USDT</td>
      <td style="font-family:'Space Mono',monospace">${t.amount.toFixed(6)}</td>
      <td style="font-family:'Space Mono',monospace">${fmtUSD(t.price)}</td>
      <td style="font-family:'Space Mono',monospace;font-weight:600">${fmtUSD(t.total)}</td>
      <td style="color:var(--text3);font-size:11px">${new Date(t.time).toLocaleString()}</td>
    </tr>`).join('');
}

// ─── LEADERBOARD ─────────────────────────────────────────────────────────────
function buildLeaderboard() {
  const el = document.getElementById('leaderboardBody');
  if (!el) return;
  let totalVal = state.balance;
  Object.entries(state.holdings).forEach(([sym,amt])=>{ const p=prices[sym]||0; totalVal+=amt*p; });
  const pnl = totalVal - STARTING_BALANCE;
  const pnlPct = ((pnl/STARTING_BALANCE)*100).toFixed(2);

  // Simulated leaderboard + real user
  const fakeTraders = [
    { name:'CryptoWolf', pnl: 4821.50, pct: 48.21 },
    { name:'MoonHunter', pnl: 3102.30, pct: 31.02 },
    { name:'BlockQueen',  pnl: 2874.10, pct: 28.74 },
    { name:'SatoshiKid', pnl: 1923.40, pct: 19.23 },
    { name:'DeFiMaster', pnl: 1204.80, pct: 12.05 },
    { name:'HODLer420',  pnl:  812.30, pct:  8.12 },
    { name:'AltSeason',  pnl:  401.20, pct:  4.01 },
  ];

  const you = { name: state.user + ' (You)', pnl, pct: parseFloat(pnlPct), isYou: true };
  const all = [...fakeTraders, you].sort((a,b)=>b.pnl-a.pnl);

  el.innerHTML = all.map((t,i)=>`
    <tr ${t.isYou?'style="background:rgba(0,229,160,0.04);border-left:2px solid var(--accent)"':''}>
      <td style="font-family:'Space Mono',monospace;color:${i===0?'#ffd700':i===1?'#c0c0c0':i===2?'#cd7f32':'var(--text3)'};font-weight:700">${i===0?'🥇':i===1?'🥈':i===2?'🥉':'#'+(i+1)}</td>
      <td style="font-weight:600${t.isYou?';color:var(--accent)':''}">${t.name}</td>
      <td style="font-family:'Space Mono',monospace;color:${t.pnl>=0?'var(--green)':'var(--red)'}">${t.pnl>=0?'+':''}${fmtUSD(t.pnl)}</td>
      <td style="font-family:'Space Mono',monospace;color:${t.pct>=0?'var(--green)':'var(--red)'}">${t.pct>=0?'+':''}${t.pct}%</td>
      <td style="font-family:'Space Mono',monospace;color:var(--text2)">${fmtUSD(STARTING_BALANCE+t.pnl)}</td>
    </tr>`).join('');
}

function resetAccount() {
  if (!confirm('Reset your account? All trades will be lost.')) return;
  state = defaultState();
  saveState();
  updatePortfolioStrip();
  updateBalanceDisplay();
  alert('Account reset! You start with $10,000 USDT again.');
}

// ─── EARN ─────────────────────────────────────────────────────────────────────
function buildEarn() {
  const earnData = [
    { sym:'BTC', name:'Bitcoin', icon:'₿', color:'#f7931a', apy:4.2,  tvl:'$1.2B', min:'0.001 BTC', lock:'Flexible' },
    { sym:'ETH', name:'Ethereum',icon:'Ξ', color:'#627eea', apy:5.8,  tvl:'$890M', min:'0.01 ETH',  lock:'Flexible' },
    { sym:'SOL', name:'Solana',  icon:'◎', color:'#9945ff', apy:7.4,  tvl:'$320M', min:'1 SOL',     lock:'7 days' },
    { sym:'ADA', name:'Cardano', icon:'₳', color:'#0d56c4', apy:9.1,  tvl:'$180M', min:'100 ADA',   lock:'30 days' },
    { sym:'DOT', name:'Polkadot',icon:'●', color:'#e6007a', apy:12.5, tvl:'$95M',  min:'10 DOT',    lock:'28 days' },
    { sym:'MATIC',name:'Polygon',icon:'M', color:'#8247e5', apy:18.5, tvl:'$210M', min:'100 MATIC', lock:'60 days' },
  ];
  const el = document.getElementById('earnGrid');
  if (!el) return;
  el.innerHTML = earnData.map(e=>`
    <div class="earn-card">
      <div class="earn-card-top">
        <div class="earn-coin">
          <div class="earn-coin-icon" style="background:${e.color}22;color:${e.color}">${e.icon}</div>
          <div><div class="earn-coin-name">${e.name}</div><div class="earn-coin-sym">${e.sym}</div></div>
        </div>
        <div style="text-align:right"><div class="earn-apy-label">APY</div><div class="earn-apy">${e.apy}%</div></div>
      </div>
      <div class="earn-stats">
        <div class="earn-stat"><div class="earn-stat-label">TVL</div><div class="earn-stat-val">${e.tvl}</div></div>
        <div class="earn-stat"><div class="earn-stat-label">Min</div><div class="earn-stat-val">${e.min}</div></div>
        <div class="earn-stat"><div class="earn-stat-label">Lock</div><div class="earn-stat-val">${e.lock}</div></div>
        <div class="earn-stat"><div class="earn-stat-label">Rewards</div><div class="earn-stat-val" style="color:var(--green)">Daily</div></div>
      </div>
      <button class="earn-btn" onclick="earnClick(this,'${e.sym}')">Stake ${e.sym}</button>
    </div>`).join('');
}

function earnClick(btn, sym) {
  btn.textContent = '✓ Staked!';
  btn.style.background = 'rgba(0,229,160,0.2)';
  setTimeout(()=>{ btn.textContent=`Stake ${sym}`; btn.style.background=''; },2000);
}

// ─── NFTs ─────────────────────────────────────────────────────────────────────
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
  const el = document.getElementById('nftGrid');
  if (!el) return;
  el.innerHTML = nfts.map(n=>`
    <div class="nft-card">
      <div class="nft-art" style="background:${n.bg}"><span>${n.emoji}</span><div class="nft-badge">${n.cat}</div></div>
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
  return pairs.filter(p=>p.price).map(p=>`${p.sym}/USDT: ${fmtUSD(p.price)} (${p.chg>=0?'+':''}${p.chg.toFixed(2)}% 24h)`).join('\n');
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
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight;
}

function appendBotMsg(text) {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg bot';
  div.innerHTML = `<div class="ai-avatar">S</div><div class="ai-bubble">${text.replace(/\n/g,'<br>')}</div>`;
  msgs.appendChild(div); msgs.scrollTop = msgs.scrollHeight;
}

function showTyping() {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className='ai-msg bot'; div.id='typingIndicator';
  div.innerHTML=`<div class="ai-avatar">S</div><div class="ai-bubble"><div class="ai-typing"><span></span><span></span><span></span></div></div>`;
  msgs.appendChild(div); msgs.scrollTop=msgs.scrollHeight;
}
function removeTyping() { const el=document.getElementById('typingIndicator'); if(el) el.remove(); }

async function callClaude(msg) {
  showTyping();
  chatHistory.push({role:'user',content:msg});
  const system = `Eres el asistente de IA de SALMATQ, una plataforma de paper trading de criptomonedas. El usuario tiene un balance virtual de ${fmtUSD(state.balance)} USDT y ha realizado ${state.trades.length} operaciones. Respondes en el mismo idioma del usuario. Precios reales actuales:\n\n${buildMarketCtx()}\n\nPar activo: ${pairs[activePair].sym}/USDT a ${fmtUSD(pairs[activePair].price||0)}.\n\nDa análisis concreto, conciso (3-4 frases). No das consejos financieros directos.`;
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages',{
      method:'POST',
      headers:{'Content-Type':'application/json','x-api-key':ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-calls':'true'},
      body:JSON.stringify({model:'claude-sonnet-4-20250514',max_tokens:400,system,messages:chatHistory})
    });
    const data = await res.json();
    if (data.error) { removeTyping(); appendBotMsg('⚠️ Añade tu API key en app.js para activar el chat IA.'); chatHistory.pop(); return; }
    const reply = data.content[0].text;
    chatHistory.push({role:'assistant',content:reply});
    removeTyping(); appendBotMsg(reply);
  } catch(e) { removeTyping(); appendBotMsg('⚠️ Error de conexión.'); chatHistory.pop(); }
}

// ─── INIT ─────────────────────────────────────────────────────────────────────
buildTicker();
buildPairList();
generateCandleData(67000);
setTimeout(renderChart, 100);
buildOrderbook();
updatePortfolioStrip();
updateBalanceDisplay();

fetchPrices();
setInterval(fetchPrices, 30000);
setInterval(buildOrderbook, 5000);
