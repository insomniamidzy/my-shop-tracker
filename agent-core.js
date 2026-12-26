// ==========================================================================
// agent-core.js — 業務專屬對帳控制台共用核心
// 所有業務頁面共用此檔案，修改一次同步套用至全部業務頁面
// ==========================================================================

const SUPABASE_URL = 'https://sizlxeoconbuxkyrtnqd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNpemx4ZW9jb25idXhreXJ0bnFkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTg4OTgsImV4cCI6MjA5NDMzNDg5OH0.Lu6f3HgJ_wsM-pLhK0j3tNbK7hu_1E19rj63iVn0qqI';
const GAS_URL = 'https://script.google.com/macros/s/AKfycbzpo2NDhA91p09X_oRQeYJHzC6oZde--QIirxEXVmNC69uBfrr1WE8B0Y0iUhq3KHUt/exec';
const UPLOAD_GAS_URL = 'https://script.google.com/macros/s/AKfycbyBkdHaOLKtetFtUBctyx2cNaGFFPoh93SzhrvkghYshwi5gNs1PFe6YWUVL9Muk4_kbQ/exec';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 讀取各別 HTML 傳入的業務設定
const AGENT_CONFIG = Object.assign({
    operator: 'Mo Lin',          // 對應 Supabase orders.operator
    displayName: 'Mo Lin',       // 頁面顯示名稱
    badgeColor: '#00796b',       // 專屬標籤底色
    bonusRate: 0.02              // 獎金比例（預設營收 2%）
}, window.AGENT_CONFIG || {});

let allOrdersData = [];
let dbPriceMap = {};
let fifoUnitCost = 0;

const gameNameMap = {
    'identity-v': '第五人格',
    'valorant': '特戰英豪',
    'roblox': 'Roblox',
    'speed-drivers': '極速領域'
};

const infoKeyMap = {
    'uid': 'UID',
    'server': '伺服器',
    'riot_id': 'Riot ID',
    'tagline': '標籤',
    'account': '登入帳號',
    'password': '密碼'
};

const jpyCostMap = {
    "八週年特惠禮包 (956回聲+5精華)": 1220,
    "八週年優惠禮包1 (1009回聲+3精華)": 1840,
    "八週年優惠禮包2 (3448回聲+7精華)": 6100,
    "八週年優惠禮包3 (6918回聲+15精華)": 12000,
    "八週年禮包大全套 (四款全包)": 21160,
    60: 120, 203: 370, 759: 1220, 1518: 2440, 2277: 3660, 3036: 4880,
    3795: 6100, 5313: 8540, 6072: 9760, 7590: 12200, 15180: 24400, 22770: 36600, 30360: 48800
};

// ==========================================
// 動態注入共用樣式與頁面骨架
// ==========================================
function mountAgentPage() {
    document.title = `${AGENT_CONFIG.displayName} - 專屬對帳控制台`;

    const style = document.createElement('style');
    style.textContent = `
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; background: #f5f5f7; margin: 0; }
        .container { max-width: 1400px; margin: 0 auto; }
        .header-zone { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; background: white; padding: 15px 20px; border-radius: 12px; box-shadow: 0 2px 8px rgba(0,0,0,0.05); }
        h2 { color: #333; margin: 0; display: flex; align-items: center; gap: 10px; }
        .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 25px; }
        .stat-card { background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); text-align: center; }
        .stat-title { font-size: 14px; color: #666; font-weight: bold; margin-bottom: 10px; }
        .stat-value { font-size: 28px; font-weight: bold; }
        .text-revenue { color: #1565c0; }
        .text-profit { color: #2e7d32; }
        .table-container { background: white; padding: 20px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); overflow-x: auto; }
        table { width: 100%; border-collapse: collapse; min-width: 1250px; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #eee; font-size: 13px; vertical-align: middle; }
        th { background-color: #f9f9fb; color: #666; font-weight: bold; white-space: nowrap; }
        tr:hover { background-color: #f9f9fb; }
        .status-badge { padding: 4px 8px; border-radius: 6px; font-size: 12px; font-weight: bold; display: inline-block; white-space: nowrap; }
        .game-badge { background-color: #e3f2fd; color: #1565c0; }
        .status-server { background-color: #f3e5f5; color: #7b1fa2; margin-right: 4px; margin-bottom: 4px; }
        .status-gift { background-color: #fff3e0; color: #e65100; }
        .status-info { background-color: #f5f5f5; color: #616161; }
        .dynamic-info-container { display: flex; flex-wrap: wrap; gap: 4px; max-width: 250px; }
        code { background: rgba(0,0,0,0.05); padding: 2px 4px; border-radius: 4px; font-family: monospace; font-size: 13px; color: #d32f2f; }
        .player-info { display: flex; flex-direction: column; gap: 4px; }
        .line-name { font-size: 12px; color: #2e7d32; background: #e8f5e9; padding: 2px 6px; border-radius: 4px; display: inline-block; width: fit-content; }
        .fb-link { font-size: 12px; color: #0277bd; text-decoration: none; background: #e1f5fe; padding: 2px 6px; border-radius: 4px; width: fit-content; }
        .amount-input { width: 65px; padding: 4px 8px; border: 1px solid #ccc; border-radius: 4px; font-weight: bold; color: #d9383a; transition: 0.3s; }
        .status-dropdown { padding: 4px; border-radius: 4px; border: 1px solid #ccc; font-weight: bold; cursor: pointer; }
        .btn-copy { background: #17a2b8; color: white; border: none; padding: 6px 10px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: bold; transition: 0.2s; white-space: nowrap; }
        .btn-copy:hover { opacity: 0.8; }
        .time-text { font-size: 12px; color: #666; }
        .time-date { font-weight: bold; color: #333; }
        .profit-box { display: flex; flex-direction: column; gap: 4px; }
        .text-cost { font-size: 11px; color: #888; }
        .profit-positive { font-weight: bold; color: #2e7d32; font-size: 14px; }
        .profit-negative { font-weight: bold; color: #c62828; font-size: 14px; }
    `;
    document.head.appendChild(style);

    const bonusPct = Math.round(AGENT_CONFIG.bonusRate * 1000) / 10;

    document.body.innerHTML = `
        <div class="container">
            <div class="header-zone">
                <h2>💼 ${AGENT_CONFIG.displayName} - 專屬對帳控制台</h2>
                <div style="text-align: right;">
                    <label style="font-weight: bold; color: #555; margin-right: 10px;">📅 選擇結算月份：</label>
                    <input type="month" id="month-selector" style="padding: 6px; border-radius: 6px; border: 1px solid #ccc;" onchange="loadAgentOrders()">
                    <div id="date-range-display" style="font-size: 12px; color: #888; margin-top: 6px;"></div>
                </div>
            </div>

            <div class="stats-grid">
                <div class="stat-card">
                    <div class="stat-title">✨ 總營收 (客戶實付)</div>
                    <div class="stat-value text-revenue" id="total-revenue">$0</div>
                </div>
                <div class="stat-card">
                    <div class="stat-title">✨ 本月獎金（營收 ${bonusPct}%）</div>
                    <div class="stat-value text-profit" id="total-profit">$0</div>
                </div>
            </div>

            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>訂單號</th>
                            <th>來源</th>
                            <th>轉單</th>
                            <th>遊戲</th>
                            <th>帳號詳細資訊</th>
                            <th>玩家資訊</th>
                            <th>購買商品</th>
                            <th>加碼</th>
                            <th>實付金額</th>
                            <th>成本 / 淨利</th>
                            <th>付款方式</th>
                            <th>當前狀態</th>
                            <th>完成時間</th>
                            <th>操作</th>
                        </tr>
                    </thead>
                    <tbody id="order-list">
                        <tr><td colspan="14" style="text-align: center; color: #999;">資料載入中...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;

    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    document.getElementById('month-selector').value = currentMonth;
}

// ==========================================
// 成本與點數計算
// ==========================================
function calculateTwdCost(itemNameStr, gameId) {
    if (gameId && gameId !== 'identity-v') return 0;
    if (!itemNameStr) return 0;

    const items = itemNameStr.split(' + ').map(i => i.trim());
    let totalJpy = 0;

    for (const item of items) {
        const qtyMatch = item.match(/[xX*]\s*(\d+)/);
        const qty = qtyMatch ? parseInt(qtyMatch[1]) : 1;
        const baseItemName = item.replace(/\s*[xX*]\s*\d+$/, '').trim();

        if (jpyCostMap[baseItemName]) {
            totalJpy += jpyCostMap[baseItemName] * qty;
            continue;
        }

        const echoMatch = baseItemName.match(/(\d+)\s*回聲/);
        if (echoMatch) {
            const echoAmount = parseInt(echoMatch[1]);
            if (jpyCostMap[echoAmount]) totalJpy += jpyCostMap[echoAmount] * qty;
            else if (echoAmount % 759 === 0) totalJpy += (echoAmount / 759) * jpyCostMap[759] * qty;
        }
    }
    return Math.round(totalJpy * (2070 / 10200));
}

function calculateOrderPoints(itemName, extraGifts) {
    let pts = 0;
    const giftQty = parseInt(extraGifts) || 0;
    if (giftQty > 0) pts += giftQty * 120;
    if (!itemName) return pts;

    const items = itemName.split('+').map(i => i.trim());
    const eventMap = {
        "八週年特惠禮包 (956回聲+5精華)": 1220,
        "八週年優惠禮包1 (1009回聲+3精華)": 1840,
        "八週年優惠禮包2 (3448回聲+7精華)": 6100,
        "八週年優惠禮包3 (6918回聲+15精華)": 12000,
        "八週年禮包大全套 (四款全包)": 21160
    };

    items.forEach(item => {
        const qtyMatch = item.match(/[xX*]\s*(\d+)/);
        const qty = qtyMatch ? parseInt(qtyMatch[1]) : 1;
        const baseItem = item.replace(/\s*[xX*]\s*\d+$/, '').trim();

        if (eventMap[baseItem]) {
            pts += eventMap[baseItem] * qty;
        } else {
            const echoMatch = baseItem.match(/(\d+)\s*回聲/);
            if (echoMatch) {
                const echoAmount = parseInt(echoMatch[1]);
                if (echoAmount % 759 === 0) pts += (echoAmount / 759) * 1220 * qty;
                else if (echoAmount === 203) pts += 370 * qty;
                else if (echoAmount === 60) pts += 120 * qty;
            }
        }
    });
    return pts;
}

async function fetchLivePrices() {
    const { data } = await supabaseClient.from('products').select('item_name, price');
    if (data) {
        data.forEach(prod => {
            dbPriceMap[prod.item_name.replace(/\s/g, '')] = prod.price;
        });
    }
}

async function fetchFifoUnitCost() {
    try {
        const { data, error } = await supabaseClient
            .from('ledger_records')
            .select('tx_type, amount, points_added, tx_date, id')
            .in('tx_type', ['buy_cards', 'stock_out'])
            .order('tx_date', { ascending: true })
            .order('id', { ascending: true });
        if (error || !data) return;

        const batches = [];
        data.forEach(r => {
            const pts = parseInt(r.points_added) || 0;
            if (r.tx_type === 'buy_cards' && pts > 0) {
                batches.push({ pts, orig: pts, amt: parseInt(r.amount) || 0 });
            } else if (r.tx_type === 'stock_out' && pts < 0) {
                let rem = -pts;
                for (let i = batches.length - 1; i >= 0 && rem > 0; i--) {
                    if (batches[i].pts > 0) {
                        const take = Math.min(batches[i].pts, rem);
                        batches[i].pts -= take;
                        rem -= take;
                    }
                }
            }
        });
        const head = batches.find(b => b.pts > 0);
        if (head && head.pts > 0) fifoUnitCost = head.amt / head.orig;
    } catch (e) {
        console.warn('FIFO 單價抓取失敗', e);
    }
}

// ==========================================
// 載入並渲染訂單
// ==========================================
async function loadAgentOrders() {
    const selectedMonth = document.getElementById('month-selector').value;
    if (!selectedMonth) return;

    const [year, month] = selectedMonth.split('-');
    const startDateObj = new Date(`${year}-${month}-16T00:00:00+08:00`);
    const startDate = startDateObj.toISOString();

    const endDateObj = new Date(startDateObj);
    endDateObj.setMonth(endDateObj.getMonth() + 1);
    const endDate = endDateObj.toISOString();

    const displayFormat = { year: 'numeric', month: '2-digit', day: '2-digit' };
    document.getElementById('date-range-display').innerText =
        `結算區間：${startDateObj.toLocaleDateString('zh-TW', displayFormat)} ~ ${endDateObj.toLocaleDateString('zh-TW', displayFormat)}`;

    const { data, error } = await supabaseClient
        .from('orders')
        .select('*')
        .eq('operator', AGENT_CONFIG.operator)
        .gte('created_at', startDate)
        .lt('created_at', endDate)
        .order('created_at', { ascending: false });

    if (error) return alert('讀取資料失敗');

    allOrdersData = data;
    let totalRev = 0;
    const tbody = document.getElementById('order-list');
    tbody.innerHTML = '';

    if (data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="14" style="text-align: center; color: #999; padding: 20px;">這個月目前還沒有訂單喔！</td></tr>';
    } else {
        data.forEach(order => {
            const rev = order.final_amount || 0;
            const orderPts = calculateOrderPoints(order.item_name, order.extra_gifts);
            const dbCost = parseInt(order.cost) || 0;
            const cost = (dbCost > 0) ? dbCost : (orderPts > 0 && fifoUnitCost > 0 ? Math.round(orderPts * fifoUnitCost) : 0);
            const isEstimate = dbCost <= 0 && cost > 0;
            const profit = cost > 0 ? (rev - cost) : 0;

            if (order.status !== 'cancelled') {
                totalRev += rev;
            }

            let profitHtml = '<span style="color:#aaa;">---</span>';
            if (cost > 0) {
                const profitClass = profit > 0 ? 'profit-positive' : 'profit-negative';
                const sign = profit > 0 ? '+' : '';
                profitHtml = `<div class="profit-box"><span class="text-cost">成本: $${cost}${isEstimate ? ' (估)' : ''}</span><span class="${profitClass}">${sign}$${profit}</span></div>`;
            }

            const operatorBadge = `<span class="status-badge" style="background: ${AGENT_CONFIG.badgeColor}; color: white;">💼 ${AGENT_CONFIG.displayName}</span>`;
            const isTransferChecked = order.is_transfer ? 'checked' : '';
            const transferHtml = `<input type="checkbox" data-id="${order.id}" data-item="${order.item_name}" ${isTransferChecked} onchange="handleTransferToggle(this)">`;
            const displayGameName = gameNameMap[order.game_id] || order.game_id || '第五人格(舊單)';

            let dynamicInfoHtml = '<div class="dynamic-info-container">';
            if (order.account_info) {
                let infoObj = {};
                try { infoObj = typeof order.account_info === 'string' ? JSON.parse(order.account_info) : order.account_info; } catch (e) {}
                for (const [key, val] of Object.entries(infoObj)) {
                    dynamicInfoHtml += `<span class="status-badge status-server">${infoKeyMap[key] || key}: <code>${val}</code></span>`;
                }
            } else {
                if (order.server_str) dynamicInfoHtml += `<span class="status-badge status-server">伺服器: <code>${order.server_str}</code></span>`;
                if (order.uid) dynamicInfoHtml += `<span class="status-badge status-server">UID: <code>${order.uid}</code></span>`;
            }
            dynamicInfoHtml += '</div>';

            const playerNameHtml = `<div class="player-info"><strong>🎮 ${order.nickname || '---'}</strong><span class="line-name">💬 ${order.line_name || '未綁定'}</span>${order.fb_link ? `<a href="${order.fb_link}" target="_blank" class="fb-link">🔗 查看 FB</a>` : ''}</div>`;
            const currentStatus = order.status || 'pending';
            const statusDropdownHtml = `
                <select class="status-dropdown" data-id="${order.id}" onchange="updateOrderStatus(this)">
                    <option value="pending" ${currentStatus === 'pending' ? 'selected' : ''}>🟡 未付款</option>
                    <option value="paid" ${currentStatus === 'paid' ? 'selected' : ''}>🟢 已付款</option>
                    <option value="completed" ${currentStatus === 'completed' ? 'selected' : ''}>✅ 已完成</option>
                    <option value="contacting" ${currentStatus === 'contacting' ? 'selected' : ''}>🕵️ 找人中</option>
                    <option value="cancelled" ${currentStatus === 'cancelled' ? 'selected' : ''}>🔴 已取消</option>
                </select>
            `;

            let completedAtHtml = '<span style="color: #ccc;">---</span>';
            if (order.completed_at) {
                const dateObj = new Date(order.completed_at);
                completedAtHtml = `<div class="time-text"><span class="time-date">${dateObj.toLocaleDateString('zh-TW', { month: '2-digit', day: '2-digit' })}</span><br>${dateObj.toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false })}</div>`;
            }

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${order.order_no || '---'}</strong></td>
                <td>${operatorBadge}</td>
                <td style="text-align: center;">${transferHtml}</td>
                <td><span class="status-badge game-badge">${displayGameName}</span></td>
                <td>${dynamicInfoHtml}</td>
                <td>${playerNameHtml}</td>
                <td>${order.item_name || '---'}</td>
                <td><span class="status-badge status-gift">🎁 +${order.extra_gifts || 0}</span></td>
                <td style="white-space: nowrap;"><span style="color: #d9383a; font-weight: 700;">$</span><input type="number" class="amount-input" data-id="${order.id}" value="${order.final_amount || 0}" onchange="updateFinalAmount(this)"></td>
                <td>${profitHtml}</td>
                <td><span class="status-badge status-info">${order.payment_method || '---'}</span></td>
                <td>${statusDropdownHtml}</td>
                <td>${completedAtHtml}</td>
                <td>
                    <div style="display:flex; flex-direction:column; gap:4px;">
                        ${order.order_no ? `<a href="${UPLOAD_GAS_URL}?orderNo=${order.order_no}" target="_blank" rel="noopener noreferrer" class="btn-copy" style="text-align:center; text-decoration:none;">📸 上傳截圖</a>` : ''}
                        ${order.order_no ? `<button class="btn-copy" onclick="copyUploadLink('${order.order_no}', this)">📋 複製上傳說明</button>` : ''}
                        <button class="btn-copy" onclick="copyOrderInfo('${order.id}', this, '${displayGameName}')">📋 複製明細</button>
                    </div>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    document.getElementById('total-revenue').innerText = `$${totalRev.toLocaleString()}`;
    const agentBonus = Math.round(totalRev * AGENT_CONFIG.bonusRate);
    document.getElementById('total-profit').innerText = `$${agentBonus.toLocaleString()}`;
}

// ==========================================
// 互動操作函式
// ==========================================
function copyOrderInfo(orderId, btnElement, gameName) {
    const order = allOrdersData.find(o => String(o.id) === String(orderId));
    if (!order) return;

    let dynamicText = '';
    if (order.account_info) {
        let infoObj = {};
        try { infoObj = typeof order.account_info === 'string' ? JSON.parse(order.account_info) : order.account_info; } catch (e) {}
        dynamicText = Object.entries(infoObj).map(([key, val]) => `𓊆ྀི ${infoKeyMap[key] || key}𓊇ྀི：${val}`).join('\n');
    } else {
        const arr = [];
        if (order.server_str) arr.push(`𓊆ྀི 伺服器𓊇ྀི：${order.server_str}`);
        if (order.uid) arr.push(`𓊆ྀི UID𓊇ྀི：${order.uid}`);
        dynamicText = arr.join('\n');
    }

    const textToCopy = `𓊆ྀི 遊戲名稱𓊇ྀི：${gameName}\n${dynamicText}\n𓊆ྀི 遊戲暱稱𓊇ྀི：${order.nickname || ''}\n𓊆ྀི 購買商品𓊇ྀི：${order.item_name || ''}\n𓊆ྀི IG/LINE名稱𓊇ྀི：${order.line_name || '未綁定'}\n𓊆ྀི FB個人主頁𓊇ྀི：${order.fb_link || '未提供'}\n𓊆ྀི 付款金額𓊇ྀི：${order.final_amount || 0}`;

    navigator.clipboard.writeText(textToCopy).then(() => {
        const originalText = btnElement.innerText;
        btnElement.innerText = '✅ 已複製';
        btnElement.style.background = '#28a745';
        setTimeout(() => { btnElement.innerText = originalText; btnElement.style.background = '#17a2b8'; }, 2000);
    }).catch(() => alert('複製失敗，請檢查瀏覽器權限。'));
}

function copyUploadLink(orderNo, btnElement) {
    const uploadUrl = `${UPLOAD_GAS_URL}?orderNo=${orderNo}`;
    const textToCopy = `📸 付款截圖上傳步驟\n\n` +
        `1️⃣ 點開這個網址：${uploadUrl}\n` +
        `2️⃣ 按「選擇檔案」，選你的付款截圖（手機可以直接拍照或從相簿挑）\n` +
        `3️⃣ 按「上傳」，看到成功畫面就完成了\n\n` +
        `✅ 上傳成功後我們會立刻確認款項，並盡快為你安排出貨，謝謝！`;

    navigator.clipboard.writeText(textToCopy).then(() => {
        const originalText = btnElement.innerText;
        btnElement.innerText = '✅ 已複製';
        btnElement.style.background = '#28a745';
        setTimeout(() => { btnElement.innerText = originalText; btnElement.style.background = ''; }, 2000);
    }).catch(() => alert('複製失敗，請檢查瀏覽器權限。'));
}

async function handleTransferToggle(checkbox) {
    const orderId = checkbox.getAttribute('data-id');
    const itemName = checkbox.getAttribute('data-item') || '';
    const isTransfer = checkbox.checked;
    let updatePayload = { is_transfer: isTransfer };

    const items = itemName.split(' + ').map(i => i.trim());
    let totalTransferPrice = 0, totalRetailPrice = 0, canAutoCalculate = true;

    for (const item of items) {
        const qtyMatch = item.match(/[xX*]\s*(\d+)/);
        const qty = qtyMatch ? parseInt(qtyMatch[1]) : 1;
        const baseItemName = item.replace(/\s*[xX*]\s*\d+$/, '').trim();
        const normalizedName = baseItemName.replace(/\s/g, '');

        const itemCost = calculateTwdCost(baseItemName, 'identity-v');
        if (itemCost > 0) totalTransferPrice += itemCost * qty;
        else canAutoCalculate = false;

        if (dbPriceMap[normalizedName]) totalRetailPrice += dbPriceMap[normalizedName] * qty;
        else canAutoCalculate = false;
    }

    if (isTransfer) {
        if (canAutoCalculate && totalTransferPrice > 0) {
            if (confirm(`【轉單計算確認】\n系統將自動把金額修改為盤商成本價：NT$ ${totalTransferPrice}\n確定要執行嗎？`)) {
                updatePayload.final_amount = totalTransferPrice;
            } else { checkbox.checked = false; return; }
        } else { alert('⚠️ 無法自動辨識成本，請手動修改。'); }
    } else {
        if (canAutoCalculate && totalRetailPrice > 0) {
            if (confirm(`【取消轉單】\n系統將自動把金額恢復為前台最新原價：NT$ ${totalRetailPrice}\n確定要執行嗎？`)) {
                updatePayload.final_amount = totalRetailPrice;
            } else { checkbox.checked = true; return; }
        } else {
            if (!confirm(`系統找不到此商品的前台最新定價。\n取消後請您「手動」將金額改回原價。確定要取消嗎？`)) { checkbox.checked = true; return; }
        }
    }

    checkbox.disabled = true;
    const { error } = await supabaseClient.from('orders').update(updatePayload).eq('id', orderId);
    if (error) { alert('更新失敗：' + error.message); checkbox.checked = !isTransfer; }
    checkbox.disabled = false;
    loadAgentOrders();
}

async function updateFinalAmount(inputElement) {
    const orderId = inputElement.getAttribute('data-id');
    const newAmount = parseInt(inputElement.value) || 0;
    inputElement.style.opacity = '0.5';
    const { error } = await supabaseClient.from('orders').update({ final_amount: newAmount }).eq('id', orderId);
    if (error) alert('金額更新失敗：' + error.message);
    else {
        inputElement.style.backgroundColor = '#e3fbe3';
        setTimeout(() => { inputElement.style.backgroundColor = 'transparent'; }, 1000);
    }
    inputElement.style.opacity = '1';
    loadAgentOrders();
}

async function updateOrderStatus(selectElement) {
    const orderId = selectElement.getAttribute('data-id');
    const newStatus = selectElement.value;
    const statusText = selectElement.options[selectElement.selectedIndex].text;
    if (!confirm(`確定改為「${statusText}」嗎？`)) { loadAgentOrders(); return; }

    const updatePayload = { status: newStatus };
    if (newStatus === 'completed' || newStatus === 'delivered') {
        const { data: freshTs } = await supabaseClient.from('orders').select('completed_at').eq('id', orderId).single();
        if (freshTs && !freshTs.completed_at) updatePayload.completed_at = new Date().toISOString();
    } else {
        updatePayload.completed_at = null;
    }

    const { error } = await supabaseClient.from('orders').update(updatePayload).eq('id', orderId);
    if (error) {
        alert('狀態更新失敗：' + error.message);
    } else {
        const { data: fresh } = await supabaseClient.from('orders').select('cost, used_cards, item_name, extra_gifts').eq('id', orderId).single();
        const currentCost = parseInt(fresh && fresh.cost) || 0;
        const requiredPts = calculateOrderPoints(fresh && fresh.item_name, fresh && fresh.extra_gifts);

        if (newStatus === 'completed') {
            if (currentCost > 0) {
                console.log('🔒 此單已扣過點數與成本，跳過重複扣款。');
            } else if (requiredPts > 0) {
                fetch(GAS_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({ type: 'deduct_points', orderId: orderId, requiredPoints: requiredPts })
                }).then(r => r.json()).then(d => {
                    if (d && d.queued) {
                        alert(`⏳ N卡池剩餘 ${d.poolPts} 點，此單應扣 ${d.requiredPoints} 點。\n已登記「待扣佇列」，補池後會自動扣足，訂單流程不受影響。`);
                    }
                }).catch(e => console.log('扣點請求失敗', e));
            }
        } else if (newStatus === 'cancelled' || newStatus === 'pending') {
            if (currentCost > 0 && fresh && fresh.used_cards) {
                console.log('⏪ 啟動精準退點程序...');
                fetch(GAS_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                    body: JSON.stringify({ type: 'refund_points', orderId: orderId, usedCards: fresh.used_cards })
                }).catch(e => console.log('退點請求失敗', e));
            }
        }
    }
    loadAgentOrders();
}

document.addEventListener('DOMContentLoaded', async () => {
    mountAgentPage();
    await fetchLivePrices();
    await fetchFifoUnitCost();
    loadAgentOrders();
});