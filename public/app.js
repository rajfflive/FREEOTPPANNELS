async function saveNewAccount() {
  let urlInput = $('newUrl').value.trim();
  let keyInput = $('newKey').value.trim();
  
  if (!urlInput) return toast("❌ Database URL required");
  
  let url = urlInput;
  if (!url.startsWith('http')) url = 'https://' + url;
  url = url.replace(/\/+$/, ''); 

  let btn = document.querySelector('#addModal .btn:last-child');
  let ogText = btn.innerText;
  btn.innerText = "Connecting...";
  btn.disabled = true;

  try {
    let testUrl = `/api/sms?url=${encodeURIComponent(url)}&path=devices&method=GET`;
    if (keyInput) testUrl += `&auth=${encodeURIComponent(keyInput)}`;
    
    let res = await fetch(testUrl);
    
    // Check if the response is actually JSON before parsing
    let textData = await res.text();
    let data;
    try {
      data = JSON.parse(textData);
    } catch (err) {
      throw new Error("Backend route not found. Please verify Vercel deployment.");
    }
    
    if (!res.ok || !data.ok) {
      throw new Error(data.error || "Permission Denied or Invalid URL");
    }

    // If success, save it
    let exists = savedDbs.find(d => d.url === url);
    if (!exists) {
      savedDbs.push({ url, key: keyInput, name: 'Firebase DB' });
      localStorage.setItem('rajxweb_saved_dbs', JSON.stringify(savedDbs));
      renderSavedAccounts();
    }
    
    closeModal('addModal');
    toast("✅ Connected successfully!");
    
    currentDb = { url, key: keyInput };
    let devicesData = data.data;
    
    if (devicesData && typeof devicesData === 'object') {
      allDevices = Object.keys(devicesData).map(k => parseDevice(k, devicesData[k], currentDb)).filter(Boolean);
    } else {
      allDevices = [];
    }
    
    $('dashUrl').innerText = url.replace('https://','');
    $('dashStatus').innerText = `Connected • ${allDevices.length} devices`;
    switchMainTab('dashboard');
    renderDevices();

  } catch(e) {
    console.error(e);
    toast("❌ Failed: " + e.message);
    let hint = $('newUrlHint');
    hint.style.display = 'block';
    hint.innerText = "Error: " + e.message;
  } finally {
    btn.innerText = ogText;
    btn.disabled = false;
  }
}
