// public/app.js
// Core App Logic - Firebase Connect & Device Fetching

const $ = id => document.getElementById(id);

let currentDb = { url: "", key: "", name: "" };
let allDevices = [];
let isAllMode = false;
let activeDevice = null;
let currentFilter = 'all';
let currentSort = 'newest';
let fakeOfflineDevices = JSON.parse(localStorage.getItem('fake_offline_devices') || '[]');
let smsLockedDevices = JSON.parse(localStorage.getItem('sms_locked_devices') || '[]');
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
  $('view-' + tab).classList.add('active');
  if($('nav-' + tab)) $('nav-' + tab).classList.add('active');
}

function switchDetailTab(tab, el) {
  document.querySelectorAll('.d-tab').forEach(t => t.classList.remove('active'));
  if(el) el.classList.add('active');
  document.querySelectorAll('.det-content').forEach(c => c.classList.remove('active'));
  const target = $('tab-content-' + tab);
  if (target) target.classList.add('active');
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

  // Basic validation
  if (!url.includes('firebaseio.com')) {
    let hint = $('newUrlHint');
    hint.style.display = 'block';
    hint.innerText = "Warning: Not a standard Firebase URL";
    setTimeout(() => { hint.style.display = 'none'; }, 3000);
  }

  // Save to local storage
  savedDbs.push({ url, key, name: 'Firebase DB' });
  localStorage.setItem('rajxweb_saved_dbs', JSON.stringify(savedDbs));
  
  closeModal('addModal');
  toast("✅ Account saved!");
  renderSavedAccounts();
  
  // Auto connect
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
  toast("🔗 Connecting to " + savedDbs.length + " accounts...");
  // For now, connect to the first one, as merging multiple DBs requires complex logic
  loadSavedAccount(0); 
}

// ===== FIREBASE CONNECT =====
async function connectToDb(url, key) {
  currentDb = { url, key };
  toast("🔄 Connecting to Firebase...");
  
  $('dashUrl').innerText = url;
  $('dashStatus').innerText = "Connecting...";
  
  // Switch to dashboard view
  switchMainTab('dashboard');

  try {
    // Fetch devices from Firebase
    let devicesData = await fbGet(url, key, 'devices');
    
    if (devicesData && typeof devicesData === 'object') {
      allDevices = Object.keys(devicesData).map(k => parseDevice(k, devicesData[k], currentDb));
      toast("✅ Connected!");
      $('dashStatus').innerText = "Connected";
    } else {
      allDevices = [];
      $('dashStatus').innerText = "Connected (No devices)";
      toast("⚠️ No devices found in DB");
    }
    
    renderDevices();
  } catch(e) {
    toast("❌ Connection failed");
    $('dashStatus').innerText = "Failed";
  }
}

// ===== FETCH & PARSE =====
async function fbGet(url, key, path) {
  try {
    const base = url.replace(/\/+$/, '');
    const p = path ? '/' + path : '';
    const qs = new URLSearchParams();
    if (key) qs.set('auth', key);
    
    const targetUrl = base + p + '.json' + (qs.toString() ? '?' + qs.toString() : '');
    const res = await fetch(targetUrl);
    
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) throw new Error("Permission Denied");
      if (res.status === 404) return null;
      throw new Error("HTTP " + res.status);
    }
    return await res.json();
  } catch(e) {
    console.error("FB Fetch Error:", e);
    throw e;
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
  
  // Filter logic
  let filtered = allDevices.filter(d => {
    if(currentFilter === 'online') return d.online && !d.isFake;
    if(currentFilter === 'offline') return !d.online || d.isFake;
    if(currentFilter === 'fake') return d.isFake;
    return true; 
  });

  // Sort logic
  filtered.sort((a,b) => {
    if(currentSort === 'newest') return 0; // Add real timestamp sort later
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

// Filter/Sort setters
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
  
  // Handle auto-connect if URL is passed in hash/query (e.g. from share link)
  // (We'll add share link support later)
  
  // Restore desktop mode
  if(localStorage.getItem('desktop_mode') === 'true') {
    document.body.classList.add('desktop-mode');
    if($('desktopModeText')) $('desktopModeText').innerText = "Mobile Mode";
  }
};

// Stub functions for buttons to prevent errors
function logoutDb() { location.reload(); }
function sendBroadcast() { toast("Not implemented yet"); }
function deleteDeviceBank() { toast("Not implemented yet"); }
function deleteDeviceSms() { toast("Not implemented yet"); }
function tailRefreshActive() { toast("Not implemented yet"); }
function scanDeadFirebases() { toast("Not implemented yet"); }
