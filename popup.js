// popup.js - Popup interface logic

document.addEventListener('DOMContentLoaded', init);

let currentTab = null;

async function init() {
  // Get current tab
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tab;
  
  // Check if profile is configured
  const profile = await getUserProfile();
  if (!profile || !profile.personalInfo?.firstName) {
    showInfo('⚠️ Please configure your profile in settings first', 'warning');
    document.getElementById('fillFormBtn').disabled = true;
  }
  
  // Check if API key is configured
  const settings = await chrome.storage.local.get(['apiKey']);
  if (!settings.apiKey) {
    showInfo('⚠️ Please add your API key in settings', 'warning');
    document.getElementById('fillFormBtn').disabled = true;
  }
  
  // Set up event listeners
  document.getElementById('fillFormBtn').addEventListener('click', handleFillForm);
  document.getElementById('settingsBtn').addEventListener('click', openSettings);
  document.getElementById('cacheBtn').addEventListener('click', showCacheStats);
  document.getElementById('retryBtn')?.addEventListener('click', handleFillForm);
  
  // Update status
  updateStatus('ready');
}

async function handleFillForm() {
  console.log('\n========== POPUP: Fill Form Clicked ==========');
  
  try {
    hideAllSections();
    showProgress('Initializing...', 5);
    
    // Step 1: Validate we have a tab
    console.log('📋 Step 1: Validating current tab...');
    if (!currentTab || !currentTab.id) {
      throw new Error('No active tab found. Please reload the page and try again.');
    }
    console.log('✅ Current tab:', currentTab.url);
    
    // Step 2: Check if we're on a valid page
    if (currentTab.url.startsWith('chrome://') || currentTab.url.startsWith('chrome-extension://')) {
      throw new Error('Cannot fill forms on Chrome internal pages. Please navigate to a job application website.');
    }
    
    // Step 3: Get user profile
    console.log('\n👤 Step 2: Loading user profile...');
    showProgress('Loading your profile...', 10);
    
    const profile = await getUserProfile();
    if (!profile) {
      throw new Error('❌ No profile found.\n\nPlease configure your profile first:\n1. Click ⚙️ Settings\n2. Fill in Personal Info\n3. Click "Save Personal Info"');
    }
    
    if (!profile.personalInfo || !profile.personalInfo.firstName) {
      throw new Error('❌ Profile is incomplete.\n\nPlease add at least:\n• First Name\n• Last Name\n• Email');
    }
    console.log('✅ Profile loaded:', profile.personalInfo.firstName, profile.personalInfo.lastName);
    
    // Step 4: Check API key
    console.log('\n🔑 Step 3: Checking API configuration...');
    const settings = await chrome.storage.local.get(['apiKey']);
    if (!settings.apiKey) {
      throw new Error('❌ No API key configured.\n\nPlease add your API key:\n1. Click ⚙️ Settings\n2. Go to "API Settings" tab\n3. Enter your OpenAI or Anthropic API key\n4. Click "Save API Settings"');
    }
    console.log('✅ API key found');
    
    // Step 5: Ping content script to verify it's loaded
    console.log('\n🏓 Step 4: Checking if content script is loaded...');
    showProgress('Connecting to page...', 20);
    
    let pingResponse;
    try {
      pingResponse = await chrome.tabs.sendMessage(currentTab.id, {
        action: 'ping'
      });
    } catch (pingError) {
      console.error('❌ Content script ping failed:', pingError);
      throw new Error(`❌ Content script not responding.\n\nTry these fixes:\n\n1. RELOAD this page (F5 or Cmd+R)\n2. Then click the extension icon again\n\nIf still not working:\n3. Go to chrome://extensions/\n4. Find "AI Job Application Auto-Filler"\n5. Click the refresh icon 🔄\n6. Reload this page\n\nError details: ${pingError.message}`);
    }
    
    if (!pingResponse || !pingResponse.success) {
      throw new Error('Content script is not responding correctly. Try reloading the page.');
    }
    console.log('✅ Content script is active and responding!');
    
    // Step 6: Send fill form command
    console.log('\n📝 Step 5: Sending fill form command...');
    showProgress('Analyzing form fields...', 40);
    
    let response;
    try {
      response = await chrome.tabs.sendMessage(currentTab.id, {
        action: 'fillForm',
        userProfile: profile
      });
    } catch (sendError) {
      console.error('❌ Failed to send message to content script:', sendError);
      throw new Error(`Failed to communicate with content script: ${sendError.message}`);
    }
    
    // Step 7: Check response
    console.log('📬 Response received:', response);
    
    if (!response) {
      throw new Error('No response from content script. The page may have reloaded.');
    }
    
    if (!response.success) {
      console.error('❌ Form fill failed:', response.error);
      throw new Error(`Form fill failed:\n\n${response.error}\n\n${response.stack || ''}`);
    }
    
    // Step 8: Show results
    console.log('✅ Form fill successful!');
    showProgress('Complete!', 100);
    
    setTimeout(() => {
      showResults(response.result);
    }, 500);
    
    console.log('========== POPUP: Process Complete ==========\n');
    
  } catch (error) {
    console.error('\n❌❌❌ POPUP ERROR ❌❌❌');
    console.error('Error type:', error.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    console.error('=====================================\n');
    
    showError(error.message);
  }
}

function showProgress(text, percentage) {
  document.getElementById('progressSection').style.display = 'block';
  document.getElementById('progressText').textContent = text;
  document.getElementById('progressFill').style.width = percentage + '%';
}

function showResults(result) {
  hideAllSections();
  document.getElementById('resultsSection').style.display = 'block';
  
  document.getElementById('filledCount').textContent = result.filled?.length || 0;
  document.getElementById('uploadedCount').textContent = result.filesUploaded?.length || 0;
  document.getElementById('cacheStatus').textContent = result.fromCache ? 'HIT' : 'MISS';
  
  updateStatus('success', `Filled ${result.filled?.length || 0} fields`);
}

function showError(message) {
  hideAllSections();
  document.getElementById('errorSection').style.display = 'block';
  document.getElementById('errorMessage').textContent = message;
  updateStatus('error', 'Error occurred');
}

function showInfo(message, type = 'info') {
  document.getElementById('infoBox').style.display = 'block';
  document.getElementById('infoContent').textContent = message;
  document.getElementById('infoBox').className = 'info-box ' + type;
}

function hideAllSections() {
  document.getElementById('progressSection').style.display = 'none';
  document.getElementById('resultsSection').style.display = 'none';
  document.getElementById('errorSection').style.display = 'none';
  document.getElementById('infoBox').style.display = 'none';
}

function updateStatus(status, text) {
  const statusIndicator = document.getElementById('statusIndicator');
  const statusText = document.getElementById('statusText');
  
  statusIndicator.className = 'status-indicator ' + status;
  statusText.textContent = text || status.charAt(0).toUpperCase() + status.slice(1);
}

async function openSettings() {
  chrome.runtime.openOptionsPage();
}

async function showCacheStats() {
  const response = await chrome.runtime.sendMessage({ action: 'getCacheStats' });
  
  if (response.success) {
    const stats = response.stats;
    const message = `Cache Entries: ${stats.totalCached}\nTotal Hits: ${stats.totalHits}\n\nMost Used:\n${
      stats.mostUsed.map(m => `${m.hostname}: ${m.hits} hits`).join('\n')
    }`;
    alert(message);
  }
}

async function getUserProfile() {
  const result = await chrome.storage.local.get(['userProfile']);
  return result.userProfile || null;
}
