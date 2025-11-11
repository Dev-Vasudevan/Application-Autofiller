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
  try {
    hideAllSections();
    showProgress('Analyzing form fields...', 10);
    
    // Get user profile
    const profile = await getUserProfile();
    if (!profile) {
      throw new Error('No profile found. Please configure your profile in settings.');
    }
    
    // Send message to content script to start the process
    showProgress('Scraping form fields...', 30);
    
    const response = await chrome.tabs.sendMessage(currentTab.id, {
      action: 'fillForm',
      userProfile: profile
    });
    
    if (!response.success) {
      throw new Error(response.error || 'Failed to fill form');
    }
    
    showProgress('Complete!', 100);
    
    // Show results
    setTimeout(() => {
      showResults(response.result);
    }, 500);
    
  } catch (error) {
    console.error('Error filling form:', error);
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
