// ─── DATA ───────────────────────────────────────────────────────────────────

const pairs = [
  { sym: 'BTC', name: 'Bitcoin',   price: 67420.50, chg: 2.34,  icon: '₿', color: '#f7931a', high: 68100, low: 65200 },
  { sym: 'ETH', name: 'Ethereum',  price: 3512.80,  chg: 1.87,  icon: 'Ξ', color: '#627eea', high: 3600,  low: 3400  },
  { sym: 'SOL', name: 'Solana',    price: 168.40,   chg: -1.23, icon: '◎', color: '#9945ff', high: 175,   low: 162   },
  { sym: 'MATIC',name:'Polygon',   price: 0.892,    chg: 3.12,  icon: 'M', color: '#8247e5', high: 0.94,  low: 0.85  },
  { sym: 'LINK', name: 'Chainlink',price: 14.72,    chg: -0.88, icon: '⬡', color: '#2a5ada', high: 15.2,  low: 14.1  },
  { sym: 'AVAX', name: 'Avalanche',price: 38.14,    chg: 4.56,  icon: 'A', color: '#e84142', high: 39.5,  low: 36.2  },
  { sym: 'DOT',  name: 'Polkadot', price: 7.83,     chg: -2.01, icon: '●', color: '#e6007a', high: 8.1,   low: 7.6   },
  { sym: 'ADA',  name: 'Cardano',  price: 0.524,    chg: 1.14,  icon: '₳', color: '#0d56c4', high: 0.54,  low: 0.51  },
];

let activePair = 0;
let isBuy = true;
let chartData = [];
let chartInstance = null;

// ─── UTILS ──────────────────────────────────────────────────────────────────

function formatPrice(p) {
  if (p >= 1000) return p.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (p >= 1) return p.toFixed(2);
  return p.toFixed(4);
}

// ─── TICKER ─────────────────────────────────────────────────────────────────

function buildTicker() {
  const inner = document.getElementById('tickerInner');
  const all = [...pairs, ...pairs];
  inner.innerHTML = all.map(p => `
    <div class="ticker-item">
      <span class="ticker-sym">${p.sym}/USDT</span>
      <span class="ticker-price mono" data-ticker="${p.sym}">$${formatPrice(p.price)}</span>
      <span class="ticker-chg ${p.chg >= 0 ? 'up' : 'dn'}">${p.chg >= 0 ? '+' : ''}${p.chg.toFixed(2)}%</span>
    </div>
  `).join('');
}

// ─── PAIR LIST ───────────────────────────────────────────────────────────────

function buildPairList() {
  const list = document.getElementById('pairList');
  list.innerHTML = pairs.map((p, i) => `
    <div class="pair-row ${i === activePair ? 'active' : ''}" onclick="selectPair(${i})">
      <div class="pair-left">
        <div class="coin-icon" style="background:${p.color}22;color:${p.color};">${p.icon}</div>
        <div>
          <div class="pair-name">${p.sym}</div>
          <div class="pair-price mono" style="font-size:10px;color:var(--text3)">/USDT</div>
        </div>
      </div>
      <div class="pair-right">
        <div class="pair-price mono">$${formatPrice(p.price)}</div>
        <div class="pair-chg ${p.chg >= 0 ? 'up' : 'dn'}">${p.chg >= 0 ? '+' : ''}${p.chg.toFixed(2)}%</div>
      </div>
    </div>
  `).join('');
}

function selectPair(i) {
  activePair = i;
  const p = pairs[i];
  document.getElementById('activePairName').textContent = `${p.sym} / USDT`;
  document.getElementById('activeBigPrice').textContent = `$${formatPrice(p.price)}`;
  const chgEl = document.getElementById('activeBigChg');
  chgEl.textContent = `${p.chg >= 0 ? '+' : ''}${p.chg.toFixed(2)}%`;
  chgEl.className = `big-chg ${p.chg >= 0 ? 'up' : 'dn'}`;
  document.getElementById('activeCoinIcon').textContent = p.icon;
  document.getElementById('activeCoinIcon').style.background = p.color;
  document.getElementById('stat-high').textContent = '$' + formatPrice(p.high);
  document.getElementById('stat-low').textContent = '$' + formatPrice(p.low);
  document.getElementById('priceInput').value = formatPrice(p.price);
  document.getElementById('orderPrice').textContent = formatPrice(p.price);
  document.getElementById('actionBtn').textContent = `${isBuy ? 'Buy' : 'Sell'} ${p.sym}`;
  buildPairList();
  generateCandleData(p.price);
  renderChart();
  buildOrderbook();
}

// ─── CANDLE DATA ─────────────────────────────────────────────────────────────

function generateCandleData(basePrice) {
  chartData = [];
  let price = basePrice * 0.94;
  const now = Date.now();
  for (let i = 60; i >= 0; i--) {
    const open = price;
    const change = (Math.random() - 0.48) * price * 0.008;
    const close = open + change;
    const high = Math.max(open, close) + Math.random() * price * 0.003;
    const low = Math.min(open, close) - Math.random() * price * 0.003;
    const volume = Math.random() * 500 + 100;
    chartData.push({ t: now - i * 3600000, o: open, h: high, l: low, c: close, v: volume });
    price = close;
  }
}

// ─── CHART ───────────────────────────────────────────────────────────────────

function renderChart() {
  const canvas = document.getElementById('priceChart');
  const parent = canvas.parentElement;
  canvas.width = parent.offsetWidth - 32;
  canvas.height = parent.offsetHeight - 32;

  if (chartInstance) { chartInstance.destroy(); chartInstance = null; }

  const labels = chartData.map(d =>
    new Date(d.t).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  );
  const closes = chartData.map(d => d.c);
  const volumes = chartData.map(d => d.v);

  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height * 0.7);
  grad.addColorStop(0, 'rgba(0,229,160,0.18)');
  grad.addColorStop(1, 'rgba(0,229,160,0.00)');

  chartInstance = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Price',
          data: closes,
          borderColor: '#00e5a0',
          borderWidth: 1.5,
          backgroundColor: grad,
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointHoverBackgroundColor: '#00e5a0',
          yAxisID: 'y',
        },
        {
          label: 'Volume',
          data: volumes,
          type: 'bar',
          backgroundColor: closes.map((c, i) =>
            i === 0 ? 'rgba(0,229,160,0.15)' :
            c >= chartData[i-1].c ? 'rgba(0,229,160,0.15)' : 'rgba(255,77,106,0.12)'
          ),
          yAxisID: 'yVol',
        }
      ]
    },
    options: {
      responsive: false,
      animation: { duration: 300 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1c2333',
          borderColor: 'rgba(255,255,255,0.08)',
          borderWidth: 1,
          titleColor: '#8a95a8',
          bodyColor: '#e8edf5',
          padding: 10,
          callbacks: {
            label: ctx => ctx.datasetIndex === 0
              ? ` $${formatPrice(ctx.parsed.y)}`
              : ` Vol: ${ctx.parsed.y.toFixed(0)}`
          }
        }
      },
      scales: {
        x: {
          ticks: { color: '#4a5568', font: { family: 'Space Mono', size: 9 }, maxRotation: 0, autoSkip: true, maxTicksLimit: 10 },
          grid: { color: 'rgba(255,255,255,0.03)' },
          border: { color: 'rgba(255,255,255,0.06)' }
        },
        y: {
          position: 'right',
          ticks: { color: '#4a5568', font: { family: 'Space Mono', size: 9 }, callback: v => '$' + formatPrice(v) },
          grid: { color: 'rgba(255,255,255,0.03)' },
          border: { color: 'rgba(255,255,255,0.06)' }
        },
        yVol: {
          position: 'left',
          ticks: { display: false },
          grid: { display: false },
          border: { display: false }
        }
      }
    }
  });
}

// ─── ORDERBOOK ───────────────────────────────────────────────────────────────

function buildOrderbook() {
  const p = pairs[activePair].price;
  const askRows = document.getElementById('askRows');
  const bidRows = document.getElementById('bidRows');
  let asks = [], bids = [];
  let maxAsk = 0, maxBid = 0;

  for (let i = 8; i >= 1; i--) {
    const price = p + i * p * 0.0002;
    const size = parseFloat((Math.random() * 2 + 0.05).toFixed(4));
    maxAsk = Math.max(maxAsk, size);
    asks.push({ price, size });
  }
  for (let i = 1; i <= 8; i++) {
    const price = p - i * p * 0.0002;
    const size = parseFloat((Math.random() * 2 + 0.05).toFixed(4));
    maxBid = Math.max(maxBid, size);
    bids.push({ price, size });
  }

  askRows.innerHTML = asks.map(a => {
    const pct = (a.size / maxAsk * 100).toFixed(0);
    return `<div class="ob-row ask"><div class="ob-bar" style="width:${pct}%"></div>
      <span>${formatPrice(a.price)}</span>
      <span>${a.size.toFixed(4)}</span>
      <span>${(a.price * a.size).toFixed(2)}</span></div>`;
  }).join('');

  document.getElementById('midPrice').textContent = '$' + formatPrice(p);
  document.getElementById('spreadVal').textContent = 'Spread: 0.02%';

  bidRows.innerHTML = bids.map(b => {
    const pct = (b.size / maxBid * 100).toFixed(0);
    return `<div class="ob-row bid"><div class="ob-bar" style="width:${pct}%"></div>
      <span>${formatPrice(b.price)}</span>
      <span>${b.size.toFixed(4)}</span>
      <span>${(b.price * b.size).toFixed(2)}</span></div>`;
  }).join('');
}

// ─── PANEL SWITCHING ─────────────────────────────────────────────────────────

function switchPanel(p) {
  ['order', 'book', 'ai'].forEach(id => {
    const el = document.getElementById('panel-' + id);
    el.style.display = id === p ? (id === 'order' ? 'block' : 'flex') : 'none';
    document.getElementById('tab-' + id).className = 'panel-tab' + (id === p ? ' active' : '');
  });
  if (p === 'book') buildOrderbook();
}

// ─── ORDER FORM ───────────────────────────────────────────────────────────────

function switchOrder(side) {
  isBuy = side === 'buy';
  document.getElementById('buyTab').className = 'bs-tab buy' + (isBuy ? ' active' : '');
  document.getElementById('sellTab').className = 'bs-tab sell' + (!isBuy ? ' active' : '');
  document.getElementById('actionBtn').className = isBuy ? 'btn-buy' : 'btn-sell';
  document.getElementById('actionBtn').textContent = `${isBuy ? 'Buy' : 'Sell'} ${pairs[activePair].sym}`;
}

function setPct(pct) {
  const balance = 1205;
  const price = parseFloat(document.getElementById('priceInput').value) || pairs[activePair].price;
  const total = (balance * pct / 100).toFixed(2);
  const amount = (total / price).toFixed(6);
  document.getElementById('totalInput').value = total;
  document.getElementById('amountInput').value = amount;
}

// ─── NAV ─────────────────────────────────────────────────────────────────────

function setNav(el) {
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  el.classList.add('active');
}

// ─── TIMEFRAME ───────────────────────────────────────────────────────────────

document.querySelectorAll('.tf-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tf-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    generateCandleData(pairs[activePair].price);
    renderChart();
  });
});

// ─── AI CHAT ─────────────────────────────────────────────────────────────────

// ⚠️  Replace with your real Anthropic API key
const ANTHROPIC_API_KEY = 'YOUR_API_KEY_HERE';

const chatHistory = [];

function buildMarketContext() {
  return pairs.map(p =>
    `${p.sym}/USDT: $${formatPrice(p.price)} (${p.chg >= 0 ? '+' : ''}${p.chg.toFixed(2)}% 24h)`
  ).join('\n');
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
  const text = btn.textContent;
  document.getElementById('aiInput').value = text;
  // Remove suggestion buttons
  btn.closest('.ai-suggestions').remove();
  sendAiMsg();
}

function appendUserMsg(text) {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg user';
  div.innerHTML = `
    <div class="ai-avatar">U</div>
    <div class="ai-bubble">${text}</div>
  `;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function appendBotMsg(text) {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg bot';
  div.innerHTML = `
    <div class="ai-avatar">S</div>
    <div class="ai-bubble">${text.replace(/\n/g, '<br>')}</div>
  `;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function showTyping() {
  const msgs = document.getElementById('aiMessages');
  const div = document.createElement('div');
  div.className = 'ai-msg bot';
  div.id = 'typingIndicator';
  div.innerHTML = `
    <div class="ai-avatar">S</div>
    <div class="ai-bubble">
      <div class="ai-typing">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;
  msgs.appendChild(div);
  msgs.scrollTop = msgs.scrollHeight;
}

function removeTyping() {
  const el = document.getElementById('typingIndicator');
  if (el) el.remove();
}

async function callClaude(userMessage) {
  showTyping();

  chatHistory.push({ role: 'user', content: userMessage });

  const systemPrompt = `Eres el asistente de IA de SALMATQ, una plataforma de trading de criptomonedas. 
Eres un analista cripto experto y amigable. Respondes en el mismo idioma que el usuario.
Aquí están los precios actuales del mercado en tiempo real:

${buildMarketContext()}

Par activo seleccionado: ${pairs[activePair].sym}/USDT a $${formatPrice(pairs[activePair].price)}

Analiza tendencias, da contexto del mercado, explica movimientos de precio y da insights útiles. 
Sé conciso (máximo 3-4 frases) pero informativo. No das consejos financieros directos, pero sí análisis técnico y de mercado.`;

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-calls': 'true'
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 400,
        system: systemPrompt,
        messages: chatHistory
      })
    });

    const data = await response.json();

    if (data.error) {
      removeTyping();
      appendBotMsg('⚠️ Error al conectar con la IA. Revisa tu API key en app.js');
      chatHistory.pop();
      return;
    }

    const reply = data.content[0].text;
    chatHistory.push({ role: 'assistant', content: reply });
    removeTyping();
    appendBotMsg(reply);

  } catch (err) {
    removeTyping();
    appendBotMsg('⚠️ Error de conexión. Asegúrate de tener una API key válida en app.js');
    chatHistory.pop();
  }
}

// ─── LIVE PRICE UPDATES ───────────────────────────────────────────────────────

function updatePrices() {
  pairs.forEach(p => {
    const drift = (Math.random() - 0.495) * p.price * 0.0008;
    p.price = Math.max(p.price + drift, p.price * 0.8);
  });

  // Ticker
  document.querySelectorAll('[data-ticker]').forEach(el => {
    const pair = pairs.find(p => p.sym === el.dataset.ticker);
    if (pair) el.textContent = '$' + formatPrice(pair.price);
  });

  // Active pair header
  const p = pairs[activePair];
  document.getElementById('activeBigPrice').textContent = '$' + formatPrice(p.price);
  document.getElementById('priceInput').value = formatPrice(p.price);
  document.getElementById('orderPrice').textContent = formatPrice(p.price);
  document.getElementById('midPrice').textContent = '$' + formatPrice(p.price);

  // Chart live update
  if (chartData.length > 0 && chartInstance) {
    const last = chartData[chartData.length - 1];
    last.c = p.price;
    last.h = Math.max(last.h, p.price);
    last.l = Math.min(last.l, p.price);
    chartInstance.data.datasets[0].data[chartData.length - 1] = p.price;
    chartInstance.update('none');
  }

  // Portfolio
  const total = 0.2134 * pairs[0].price + 3.812 * pairs[1].price + 42.7 * pairs[2].price + 1205;
  document.getElementById('portTotal').textContent = '$' + total.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ─── INIT ─────────────────────────────────────────────────────────────────────

buildTicker();
buildPairList();
generateCandleData(pairs[0].price);
renderChart();
buildOrderbook();

setInterval(updatePrices, 1200);
setInterval(buildOrderbook, 5000);
