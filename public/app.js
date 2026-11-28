// public/app.js
const $ = id => document.getElementById(id);

let currentDb = { url: "", key: "", name: "" };
let allDevices = [];
let currentFilter = 'all';
let currentSort = 'newest';
let fakeOfflineDevices = JSON.parse(localStorage.getItem('fake_offline_devices') || '[]');
let savedDbs = JSON.parse(localStorage.getItem('rajxweb_saved_dbs') || '[]');
let autoRefreshTimer = null;

// ===== UTILS =====
function toast(msg) {
  const t = $('toast');
  if(!t) return;
  t.textContent = msg;
  t.className = 'toast show';
  setTimeout(() => t.className = 'toast', 2500);
}

function toggleMenu() { $('headerMenu').classList.toggle('show'); }
function closeModal(id) { $(id).classList.remove('active'); }
function openAddModal() { $('addModal').classList.add('active'); }
function openBomber() { $('bomberModal').classList.add('active'); }
function openShareModal() { $('shareModal').classList.add('active'); }

function toggleDesktopMode() {
  document.body.classList.toggle('desktop-mode');
  let isDesktop = document.body.classList.contains('desktop-mode');
  $('desktopModeText').innerText = isDesktop ? "Mobile Mode" : "Desktop Mode";
  localStorage.setItem('desktop_mode', isDesktop);
}

function switchMainTab(tab) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  let v = $('view-' + tab);
  if(v) v.classList.add('active');
  let n = $('nav-' + tab);
  if(n) n.classList.add('active');
}

function closeView(id) {
  $(id).classList.remove('active');
  if(id === 'view-device') { clearTimeout(autoRefreshTimer); autoRefreshTimer = null; }
}

// ===== SAVE/LOAD DB =====
function renderSavedAccounts() {
  let list = $('savedList');
  let countBadge = $('savedCountBadge');
  if(!list) return;
  
  if (savedDbs.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:20px;color:var(--muted);font-size:12px;">No saved accounts yet.</div>`;
    countBadge.innerText = `0 accounts`;
    return;
  }
  
  list.innerHTML = '';
  savedDbs.forEach((db, index) => {
    let item = document.createElement('div');
    item.className = 'saved-item';
    item.innerHTML = `
      <div class="saved-item-info">
        <p>${db.url}</p>
        <span>${db.name || 'Firebase'}</span>
      </div>
      <div class="saved-item-actions">
        <button class="icon-btn delete" onclick="deleteSavedAccount(${index})">🗑️</button>
        <button class="icon-btn arrow" onclick="loadSavedAccount(${index})">→</button>
      </div>
    `;
    list.appendChild(item);
  });
  countBadge.innerText = `${savedDbs.length} accounts`;
}

function saveNewAccount() {
  let url = $('newUrl').value.trim();
  let key = $('newKey').value.trim();
  
  if (!url) return toast("Database URL required");
  if (!url.startsWith('http')) url = 'https://' + url;

  let hint = $('newUrlHint');
  if (hint) hint.style.display = 'none';

  // Add to saved
  savedDbs.push({ url, key, name: 'Firebase DB' });
  localStorage.setItem('rajxweb_saved_dbs', JSON.stringify(savedDbs));
  
  closeModal('addModal');
  renderSavedAccounts();
  
  // Connect instantly
  connectToDb(url, key);
}

function deleteSavedAccount(index) {
  savedDbs.splice(index, 1);
  localStorage.setItem('rajxweb_saved_dbs', JSON.stringify(savedDbs));
  renderSavedAccounts();
  toast("🗑️ Account deleted");
}

function loadSavedAccount(index) {
  let db = savedDbs[index];
  if (!db) return;
  connectToDb(db.url, db.key);
}

function connectAllSaved() {
  if (savedDbs.length === 0) return toast("No saved accounts");
  loadSavedAccount(0); 
}

// ===== FIREBASE CONNECT VIA API =====
async function connectToDb(url, key) {
  currentDb = { url, key };
  toast("🔄 Connecting...");
  
  $('dashUrl').innerText = url.replace('https://','');
  $('dashStatus').innerText = "Fetching devices...";
  
  switchMainTab('dashboard');
  
  // Show loading
  $('deviceList').innerHTML = `<div style="text-align:center;padding:40px;"><div class="spinner" style="margin:0 auto;"></div></div>`;

  try {
    // Call the vercel serverless function to bypass CORS
    let apiUrl = `/api/sms?url=${encodeURIComponent(url)}&path=devices&method=GET`;
    if (key) apiUrl += `&auth=${encodeURIComponent(key)}`;

    let res = await fetch(apiUrl);
    let data = await res.json();
    
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Failed to fetch");
    }

    let devicesData = data.data;
    
    if (devicesData && typeof devicesData === 'object') {
      allDevices = Object.keys(devicesData).map(k => parseDevice(k, devicesData[k], currentDb)).filter(Boolean);
      $('dashStatus').innerText = `Connected • ${allDevices.length} devices`;
    } else {
      allDevices = [];
      $('dashStatus').innerText = "Connected • 0 devices";
    }
    
    renderDevices();
    toast("✅ Connected!");
    
  } catch(e) {
    console.error(e);
    $('dashStatus').innerText = "Connection Failed";
    $('deviceList').innerHTML = `<div style="text-align:center;padding:40px;color:var(--danger);font-size:13px;font-weight:700;">Connection failed. Check console.<br><br>${e.message}</div>`;
    toast("❌ " + e.message);
  }
}

function parseDevice(id, dev, db) {
  if (typeof dev !== 'object' || dev === null) return null;
  
  let isOn = false;
  if (typeof dev.status === 'boolean') isOn = dev.status;
  else if (typeof dev.status === 'string') isOn = dev.status.toLowerCase() === 'online';
  
  let battery = 0;
  let bStr = String(dev.battery || "0").replace(/\D/g, '');
  if(bStr) battery = parseInt(bStr);

  return {
    id: id,
    name: dev.modelName || dev.model || dev.brand || "Unknown Device",
    number: dev.mobNo || dev.number || dev.phone || "—",
    battery: battery,
    network: dev.service_provider || dev.network || "—",
    android: dev.androidV || "—",
    ip: dev.ip_address || "—",
    online: isOn,
    isFake: fakeOfflineDevices.includes(id),
    dbUrl: db.url,
    dbKey: db.key
  };
}

// ===== RENDER DEVICES =====
function renderDevices() {
  let list = $('deviceList');
  if(!list) return;
  
  let filtered = allDevices.filter(d => {
    if(currentFilter === 'online') return d.online && !d.isFake;
    if(currentFilter === 'offline') return !d.online || d.isFake;
    if(currentFilter === 'fake') return d.isFake;
    return true; 
  });

  filtered.sort((a,b) => {
    if(currentSort === 'battery') return b.battery - a.battery;
    if(currentSort === 'name') return a.name.localeCompare(b.name);
    return 0;
  });

  if (filtered.length === 0) {
    list.innerHTML = `<div style="text-align:center;padding:40px;color:var(--muted);font-size:13px;">No devices found.</div>`;
    updateStats(0,0,0);
    return;
  }

  let html = '';
  let onlineCount = 0;
  
  filtered.forEach(d => {
    if (d.online && !d.isFake) onlineCount++;
    
    html += `
      <div class="dev-card ${d.online && !d.isFake ? 'online' : ''} ${d.isFake ? 'is-fake' : ''}">
        <div class="card-top">
          <div class="wifi-box ${d.online && !d.isFake ? 'online' : 'offline'}">
            <svg viewBox="0 0 24 24"><path d="M12 21L15.6 16.2C14.6 15.4 13.4 15 12 15S9.4 15.4 8.4 16.2L12 21M12 3C7.9 3 4.1 4.4 1.1 6.8L12 21L22.9 6.8C19.9 4.4 16.1 3 12 3Z"/></svg>
          </div>
          <div class="card-title">
            <h3>${d.name}</h3>
            <p>${d.number}</p>
          </div>
        </div>
        <div class="card-stats-grid">
          <div class="card-stat"><label>Battery</label><div><span class="bat-icon ${d.battery > 50 ? 'good' : d.battery > 20 ? 'warn' : 'bad'}"></span> ${d.battery}%</div></div>
          <div class="card-stat"><label>Network</label><div>${d.network}</div></div>
          <div class="card-stat"><label>Android</label><div>${d.android}</div></div>
          <div class="card-stat"><label>IP</label><div>${d.ip}</div></div>
        </div>
        <div class="card-footer-bottom">
          <div class="status-badge ${d.online && !d.isFake ? 'online' : 'offline'}">
            <div class="dot"></div> ${d.online && !d.isFake ? 'Online' : 'Offline'}
          </div>
        </div>
      </div>
    `;
  });

  list.innerHTML = html;
  updateStats(allDevices.length, onlineCount, allDevices.length - onlineCount);
}

function updateStats(total, online, offline) {
  if($('statTotal')) $('statTotal').innerText = total;
  if($('statOnline')) $('statOnline').innerText = online;
  if($('statOffline')) $('statOffline').innerText = offline;
}

function setFilter(f, btn) {
  currentFilter = f;
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  renderDevices();
}

function setSort(s) {
  currentSort = s;
  renderDevices();
}

function fastRefresh() {
  if (currentDb.url) connectToDb(currentDb.url, currentDb.key);
}

// ===== INIT =====
window.onload = () => {
  renderSavedAccounts();
  if(localStorage.getItem('desktop_mode') === 'true') {
    document.body.classList.add('desktop-mode');
    if($('desktopModeText')) $('desktopModeText').innerText = "Mobile Mode";
  }
};

function logoutDb() { location.reload(); }
