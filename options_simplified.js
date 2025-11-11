// options_simplified.js - Simplified settings page with custom fields support

console.log('📋 Options page loaded');

// Initialize on page load
document.addEventListener('DOMContentLoaded', async () => {
  console.log('🚀 Initializing settings page...');
  
  // Load existing profile
  await loadProfile();
  
  // Set up event listeners
  setupEventListeners();
  
  console.log('✅ Settings page ready');
});

// ===== PROFILE STORAGE =====

async function saveProfile() {
  console.log('💾 Saving profile...');
  
  try {
    const profile = {
      // API Settings (stored separately)
      // Personal Info
      personalInfo: {
        firstName: document.getElementById('firstName')?.value || '',
        lastName: document.getElementById('lastName')?.value || '',
        email: document.getElementById('email')?.value || '',
        phone: document.getElementById('phone')?.value || '',
        linkedInURL: document.getElementById('linkedInURL')?.value || '',
        githubURL: document.getElementById('githubURL')?.value || '',
        portfolioURL: document.getElementById('portfolioURL')?.value || ''
      },
      
      // Address
      address: {
        street: document.getElementById('street')?.value || '',
        city: document.getElementById('city')?.value || '',
        state: document.getElementById('state')?.value || '',
        zipCode: document.getElementById('zipCode')?.value || '',
        country: document.getElementById('country')?.value || ''
      },
      
      // Work & Education (as text - AI will parse)
      workExperience: document.getElementById('workExperience')?.value || '',
      education: document.getElementById('education')?.value || '',
      skills: document.getElementById('skills')?.value || '',
      
      // Custom Fields
      customFields: collectCustomFields()
    };
    
    // Validate required fields
    if (!profile.personalInfo.firstName || !profile.personalInfo.lastName || !profile.personalInfo.email) {
      showNotification('⚠️ Please fill in required fields: First Name, Last Name, and Email', 'error');
      return false;
    }
    
    // Save to chrome storage
    await chrome.storage.local.set({
      userProfile: profile,
      lastUpdated: new Date().toISOString()
    });
    
    console.log('✅ Profile saved successfully');
    showNotification('✓ Profile saved successfully!', 'success');
    return true;
    
  } catch (error) {
    console.error('❌ Error saving profile:', error);
    showNotification('✗ Error saving profile: ' + error.message, 'error');
    return false;
  }
}

async function loadProfile() {
  console.log('📥 Loading profile...');
  
  try {
    const result = await chrome.storage.local.get(['userProfile', 'apiKey', 'apiEndpoint']);
    
    if (result.userProfile) {
      const profile = result.userProfile;
      console.log('✅ Profile loaded');
      
      // Populate Personal Info
      document.getElementById('firstName').value = profile.personalInfo?.firstName || '';
      document.getElementById('lastName').value = profile.personalInfo?.lastName || '';
      document.getElementById('email').value = profile.personalInfo?.email || '';
      document.getElementById('phone').value = profile.personalInfo?.phone || '';
      document.getElementById('linkedInURL').value = profile.personalInfo?.linkedInURL || '';
      document.getElementById('githubURL').value = profile.personalInfo?.githubURL || '';
      document.getElementById('portfolioURL').value = profile.personalInfo?.portfolioURL || '';
      
      // Populate Address
      document.getElementById('street').value = profile.address?.street || '';
      document.getElementById('city').value = profile.address?.city || '';
      document.getElementById('state').value = profile.address?.state || '';
      document.getElementById('zipCode').value = profile.address?.zipCode || '';
      document.getElementById('country').value = profile.address?.country || '';
      
      // Populate Work & Education
      document.getElementById('workExperience').value = profile.workExperience || '';
      document.getElementById('education').value = profile.education || '';
      document.getElementById('skills').value = profile.skills || '';
      
      // Load Custom Fields
      if (profile.customFields && Object.keys(profile.customFields).length > 0) {
        loadCustomFields(profile.customFields);
      }
    } else {
      console.log('ℹ️ No saved profile found (first time use)');
    }
    
    // Load API settings
    if (result.apiKey) {
      document.getElementById('apiKey').value = result.apiKey;
    }
    if (result.apiEndpoint) {
      document.getElementById('apiEndpoint').value = result.apiEndpoint;
    }
    
  } catch (error) {
    console.error('❌ Error loading profile:', error);
    showNotification('⚠️ Error loading profile', 'error');
  }
}

// ===== CUSTOM FIELDS =====

function collectCustomFields() {
  const customFields = {};
  const rows = document.querySelectorAll('.custom-field-row');
  
  rows.forEach(row => {
    const keyInput = row.querySelector('.custom-field-key');
    const valueInput = row.querySelector('.custom-field-value');
    
    if (keyInput && valueInput && keyInput.value && valueInput.value) {
      customFields[keyInput.value] = valueInput.value;
    }
  });
  
  console.log(`📋 Collected ${Object.keys(customFields).length} custom fields`);
  return customFields;
}

function loadCustomFields(customFields) {
  console.log('📥 Loading custom fields...');
  
  for (const [key, value] of Object.entries(customFields)) {
    addCustomFieldRow(key, value);
  }
}

function addCustomFieldRow(key = '', value = '') {
  const container = document.getElementById('customFieldsContainer');
  
  const row = document.createElement('div');
  row.className = 'custom-field-row';
  row.innerHTML = `
    <input type="text" class="custom-field-key" placeholder="Field Name (e.g., 'Certification')" value="${key}">
    <input type="text" class="custom-field-value" placeholder="Field Value (e.g., 'AWS Certified')" value="${value}">
    <button class="remove-btn" onclick="this.parentElement.remove()">×</button>
  `;
  
  container.appendChild(row);
}

// ===== API SETTINGS =====

async function saveApiSettings() {
  console.log('🔑 Saving API settings...');
  
  try {
    const apiKey = document.getElementById('apiKey')?.value || '';
    const apiEndpoint = document.getElementById('apiEndpoint')?.value || 'openai';
    
    if (!apiKey) {
      showNotification('⚠️ Please enter an API key', 'error');
      return false;
    }
    
    await chrome.storage.local.set({
      apiKey: apiKey,
      apiEndpoint: apiEndpoint
    });
    
    console.log('✅ API settings saved');
    showNotification('✓ API settings saved!', 'success');
    return true;
    
  } catch (error) {
    console.error('❌ Error saving API settings:', error);
    showNotification('✗ Error: ' + error.message, 'error');
    return false;
  }
}

async function testApiKey() {
  console.log('🧪 Testing API key...');
  
  try {
    const apiKey = document.getElementById('apiKey')?.value || '';
    const apiEndpoint = document.getElementById('apiEndpoint')?.value || 'openai';
    
    if (!apiKey) {
      showNotification('⚠️ Please enter an API key first', 'error');
      return;
    }
    
    showNotification('🔄 Testing connection...', 'info');
    
    if (apiEndpoint === 'openai') {
      const response = await fetch('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });
      
      if (response.ok) {
        console.log('✅ API connection successful');
        showNotification('✓ API connection successful!', 'success');
      } else {
        console.error('❌ API connection failed:', response.status);
        showNotification(`✗ API Error ${response.status}: Check your API key`, 'error');
      }
    } else if (apiEndpoint === 'anthropic') {
      if (apiKey.startsWith('sk-ant-')) {
        showNotification('✓ API key format looks valid!', 'success');
      } else {
        showNotification('⚠️ Anthropic keys should start with "sk-ant-"', 'error');
      }
    }
    
  } catch (error) {
    console.error('❌ Error testing API:', error);
    showNotification('✗ Connection test failed: ' + error.message, 'error');
  }
}

// ===== FILE HANDLING =====

async function handleResumeUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  console.log('📄 Uploading resume:', file.name);
  
  // Validate file
  if (file.size > 5 * 1024 * 1024) {
    showNotification('⚠️ File too large! Max 5MB', 'error');
    return;
  }
  
  if (!file.type.includes('pdf') && !file.type.includes('doc')) {
    showNotification('⚠️ Please upload PDF or DOC file', 'error');
    return;
  }
  
  try {
    // Read file as base64
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64Data = e.target.result.split(',')[1];
      
      // Store in chrome storage
      await chrome.storage.local.set({
        'file_resume': {
          fileData: base64Data,
          fileName: file.name,
          mimeType: file.type,
          size: file.size,
          uploadedAt: new Date().toISOString()
        }
      });
      
      document.getElementById('resumeStatus').textContent = `✓ ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
      showNotification('✓ Resume uploaded successfully!', 'success');
      console.log('✅ Resume saved to storage');
    };
    
    reader.onerror = () => {
      showNotification('✗ Error reading file', 'error');
    };
    
    reader.readAsDataURL(file);
    
  } catch (error) {
    console.error('❌ Error uploading resume:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

// ===== EXPORT/IMPORT =====

async function exportProfile() {
  console.log('📤 Exporting profile...');
  
  try {
    const result = await chrome.storage.local.get(['userProfile', 'apiKey', 'apiEndpoint']);
    
    if (!result.userProfile) {
      showNotification('⚠️ No profile to export', 'error');
      return;
    }
    
    const exportData = {
      profile: result.userProfile,
      exportedAt: new Date().toISOString(),
      version: '1.0'
    };
    
    const dataStr = JSON.stringify(exportData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `job-autofiller-profile-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
    
    console.log('✅ Profile exported');
    showNotification('✓ Profile exported successfully!', 'success');
    
  } catch (error) {
    console.error('❌ Error exporting:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

async function importProfile(file) {
  console.log('📥 Importing profile...');
  
  try {
    const text = await file.text();
    const importData = JSON.parse(text);
    
    if (!importData.profile) {
      throw new Error('Invalid profile file format');
    }
    
    await chrome.storage.local.set({
      userProfile: importData.profile,
      lastUpdated: new Date().toISOString()
    });
    
    // Reload the page to show imported data
    location.reload();
    
  } catch (error) {
    console.error('❌ Error importing:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

// ===== UI HELPERS =====

function showNotification(message, type) {
  const notification = document.getElementById('notification');
  const notificationMessage = document.getElementById('notificationMessage');
  
  notificationMessage.textContent = message;
  notification.className = `notification ${type} show`;
  
  setTimeout(() => {
    notification.classList.remove('show');
  }, 3000);
}

// ===== EVENT LISTENERS =====

function setupEventListeners() {
  // Save Profile button (saves everything including API settings)
  document.getElementById('saveProfile')?.addEventListener('click', async () => {
    console.log('💾 Save All clicked');
    
    // Save API settings first
    await saveApiSettings();
    
    // Then save profile
    await saveProfile();
  });
  
  // Test API button
  document.getElementById('testApiKey')?.addEventListener('click', testApiKey);
  
  // Add Custom Field button
  document.getElementById('addCustomField')?.addEventListener('click', () => {
    addCustomFieldRow();
  });
  
  // Resume upload
  document.getElementById('resumeInput')?.addEventListener('change', handleResumeUpload);
  
  // Export button
  document.getElementById('exportProfile')?.addEventListener('click', exportProfile);
  
  // Import button (trigger file input)
  document.getElementById('importProfileBtn')?.addEventListener('click', () => {
    document.getElementById('importProfile')?.click();
  });
  
  document.getElementById('importProfile')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) importProfile(file);
  });
  
  console.log('✅ Event listeners attached');
}
