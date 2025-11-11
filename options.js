// options.js - Manages user profile data storage and retrieval using chrome.storage.local

// STEP 2: Storage Management Functions

/**
 * Saves the complete user profile to chrome.storage.local
 * @param {Object} profileData - The user profile object matching USER_PROFILE_SCHEMA
 * @returns {Promise<boolean>} - Success status
 */
async function saveUserProfile(profileData) {
  try {
    // Validate the profile data structure
    if (!profileData || typeof profileData !== 'object') {
      throw new Error('Invalid profile data');
    }
    
    // Store in chrome.storage.local
    await chrome.storage.local.set({
      userProfile: profileData,
      lastUpdated: new Date().toISOString()
    });
    
    console.log('User profile saved successfully');
    return true;
  } catch (error) {
    console.error('Error saving user profile:', error);
    return false;
  }
}

/**
 * Retrieves the user profile from chrome.storage.local
 * @returns {Promise<Object|null>} - The user profile object or null if not found
 */
async function getUserProfile() {
  try {
    const result = await chrome.storage.local.get(['userProfile']);
    
    if (result.userProfile) {
      console.log('User profile retrieved successfully');
      return result.userProfile;
    } else {
      console.warn('No user profile found in storage');
      return null;
    }
  } catch (error) {
    console.error('Error retrieving user profile:', error);
    return null;
  }
}

/**
 * Updates a specific section of the user profile
 * @param {string} section - The section name (e.g., 'personalInfo', 'workHistory')
 * @param {any} data - The data to update in that section
 * @returns {Promise<boolean>} - Success status
 */
async function updateProfileSection(section, data) {
  try {
    const profile = await getUserProfile();
    
    if (!profile) {
      throw new Error('No existing profile found');
    }
    
    profile[section] = data;
    return await saveUserProfile(profile);
  } catch (error) {
    console.error('Error updating profile section:', error);
    return false;
  }
}

/**
 * Adds a new work experience entry to the workHistory array
 * @param {Object} workExperience - Work experience object
 * @returns {Promise<boolean>} - Success status
 */
async function addWorkExperience(workExperience) {
  try {
    const profile = await getUserProfile();
    
    if (!profile) {
      throw new Error('No existing profile found');
    }
    
    if (!Array.isArray(profile.workHistory)) {
      profile.workHistory = [];
    }
    
    profile.workHistory.push(workExperience);
    return await saveUserProfile(profile);
  } catch (error) {
    console.error('Error adding work experience:', error);
    return false;
  }
}

/**
 * Adds a new education entry to the education array
 * @param {Object} educationEntry - Education object
 * @returns {Promise<boolean>} - Success status
 */
async function addEducation(educationEntry) {
  try {
    const profile = await getUserProfile();
    
    if (!profile) {
      throw new Error('No existing profile found');
    }
    
    if (!Array.isArray(profile.education)) {
      profile.education = [];
    }
    
    profile.education.push(educationEntry);
    return await saveUserProfile(profile);
  } catch (error) {
    console.error('Error adding education:', error);
    return false;
  }
}

/**
 * Clears all user data from storage
 * @returns {Promise<boolean>} - Success status
 */
async function clearUserProfile() {
  try {
    await chrome.storage.local.remove(['userProfile', 'lastUpdated']);
    console.log('User profile cleared successfully');
    return true;
  } catch (error) {
    console.error('Error clearing user profile:', error);
    return false;
  }
}

/**
 * Exports the user profile as a JSON file for backup
 * @returns {Promise<void>}
 */
async function exportProfile() {
  try {
    const profile = await getUserProfile();
    
    if (!profile) {
      alert('No profile to export');
      return;
    }
    
    const dataStr = JSON.stringify(profile, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `job-autofiller-profile-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error exporting profile:', error);
  }
}

/**
 * Imports a user profile from a JSON file
 * @param {File} file - The JSON file to import
 * @returns {Promise<boolean>} - Success status
 */
async function importProfile(file) {
  try {
    const text = await file.text();
    const profile = JSON.parse(text);
    
    return await saveUserProfile(profile);
  } catch (error) {
    console.error('Error importing profile:', error);
    alert('Error importing profile. Please ensure the file is valid JSON.');
    return false;
  }
}

// ===== UI INITIALIZATION =====

document.addEventListener('DOMContentLoaded', async () => {
  // Load existing profile data into the form
  const profile = await getUserProfile();
  
  if (profile) {
    populateForm(profile);
  }
  
  // Set up event listeners
  // Personal Info save button
  const savePersonalInfoBtn = document.getElementById('savePersonalInfo');
  if (savePersonalInfoBtn) {
    savePersonalInfoBtn.addEventListener('click', handleSavePersonalInfo);
    console.log('✓ Save Personal Info button listener attached');
  } else {
    console.error('❌ Save Personal Info button not found!');
  }
  
  // Work History save button
  const saveWorkBtn = document.getElementById('saveWorkHistory');
  if (saveWorkBtn) {
    saveWorkBtn.addEventListener('click', handleSaveWorkHistory);
    console.log('✓ Save Work History button listener attached');
  }
  
  // Education save button
  const saveEducationBtn = document.getElementById('saveEducation');
  if (saveEducationBtn) {
    saveEducationBtn.addEventListener('click', handleSaveEducation);
    console.log('✓ Save Education button listener attached');
  }
  
  // API Settings save button
  const saveApiBtn = document.getElementById('saveApiSettings');
  if (saveApiBtn) {
    saveApiBtn.addEventListener('click', handleSaveApiSettings);
    console.log('✓ Save API Settings button listener attached');
  }
  
  // Files save button
  const saveFilesBtn = document.getElementById('saveFiles');
  if (saveFilesBtn) {
    saveFilesBtn.addEventListener('click', handleSaveFiles);
    console.log('✓ Save Files button listener attached');
  }
  
  // Test API button
  const testApiBtn = document.getElementById('testApiKey');
  if (testApiBtn) {
    testApiBtn.addEventListener('click', handleTestApiKey);
    console.log('✓ Test API button listener attached');
  }
  
  document.getElementById('exportProfile')?.addEventListener('click', exportProfile);
  document.getElementById('importProfile')?.addEventListener('change', handleImportProfile);
  document.getElementById('clearProfile')?.addEventListener('click', handleClearProfile);
  
  // Tab switching logic
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      const targetTab = tab.dataset.tab;
      
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      
      tab.classList.add('active');
      document.getElementById(targetTab + '-content').classList.add('active');
    });
  });
  
  // File upload UI
  document.getElementById('resumeUploadBox')?.addEventListener('click', () => {
    document.getElementById('resumeInput').click();
  });
  
  document.getElementById('coverLetterUploadBox')?.addEventListener('click', () => {
    document.getElementById('coverLetterInput').click();
  });
  
  document.getElementById('resumeInput')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      document.getElementById('resumeStatus').textContent = `✓ ${file.name}`;
      document.getElementById('resumeUploadBox').classList.add('has-file');
    }
  });
  
  document.getElementById('coverLetterInput')?.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      document.getElementById('coverLetterStatus').textContent = `✓ ${file.name}`;
      document.getElementById('coverLetterUploadBox').classList.add('has-file');
    }
  });
});

/**
 * Populates the form with existing profile data
 * @param {Object} profile - The user profile object
 */
function populateForm(profile) {
  // Personal Info
  document.getElementById('firstName').value = profile.personalInfo?.firstName || '';
  document.getElementById('lastName').value = profile.personalInfo?.lastName || '';
  document.getElementById('email').value = profile.personalInfo?.email || '';
  document.getElementById('phone').value = profile.personalInfo?.phone || '';
  
  // Address
  document.getElementById('street').value = profile.address?.street || '';
  document.getElementById('city').value = profile.address?.city || '';
  document.getElementById('state').value = profile.address?.state || '';
  document.getElementById('zipCode').value = profile.address?.zipCode || '';
  
  // Work History - dynamically create form sections
  renderWorkHistory(profile.workHistory || []);
  
  // Education - dynamically create form sections
  renderEducation(profile.education || []);
  
  // Skills
  document.getElementById('technicalSkills').value = profile.skills?.technical?.join(', ') || '';
  
  // Files
  document.getElementById('resumePath').value = profile.files?.resumePath || '';
  
  // ... (populate other fields)
}

/**
 * Handles saving personal information
 */
async function handleSavePersonalInfo() {
  console.log('💾 Saving personal info...');
  
  try {
    // Get existing profile or create new one
    let profile = await getUserProfile() || {};
    
    // Update personal info section
    profile.personalInfo = {
      firstName: document.getElementById('firstName')?.value || '',
      middleName: document.getElementById('middleName')?.value || '',
      lastName: document.getElementById('lastName')?.value || '',
      email: document.getElementById('email')?.value || '',
      phone: document.getElementById('phone')?.value || '',
      linkedInURL: document.getElementById('linkedInURL')?.value || '',
      portfolioURL: document.getElementById('portfolioURL')?.value || '',
      githubURL: document.getElementById('githubURL')?.value || '',
      website: document.getElementById('website')?.value || ''
    };
    
    // Update address section
    profile.address = {
      street: document.getElementById('street')?.value || '',
      street2: document.getElementById('street2')?.value || '',
      city: document.getElementById('city')?.value || '',
      state: document.getElementById('state')?.value || '',
      zipCode: document.getElementById('zipCode')?.value || '',
      country: document.getElementById('country')?.value || ''
    };
    
    // Save to storage
    const success = await saveUserProfile(profile);
    
    if (success) {
      console.log('✅ Personal info saved successfully!');
      showNotification('✓ Personal information saved successfully!', 'success');
    } else {
      console.error('❌ Failed to save personal info');
      showNotification('✗ Error saving personal information', 'error');
    }
  } catch (error) {
    console.error('❌ Error in handleSavePersonalInfo:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

/**
 * Handles saving work history
 */
async function handleSaveWorkHistory() {
  console.log('💾 Saving work history...');
  
  try {
    let profile = await getUserProfile() || {};
    profile.workHistory = collectWorkHistory();
    
    const success = await saveUserProfile(profile);
    
    if (success) {
      console.log('✅ Work history saved!');
      showNotification('✓ Work history saved successfully!', 'success');
    } else {
      showNotification('✗ Error saving work history', 'error');
    }
  } catch (error) {
    console.error('❌ Error saving work history:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

/**
 * Handles saving education
 */
async function handleSaveEducation() {
  console.log('💾 Saving education...');
  
  try {
    let profile = await getUserProfile() || {};
    profile.education = collectEducation();
    
    const success = await saveUserProfile(profile);
    
    if (success) {
      console.log('✅ Education saved!');
      showNotification('✓ Education saved successfully!', 'success');
    } else {
      showNotification('✗ Error saving education', 'error');
    }
  } catch (error) {
    console.error('❌ Error saving education:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

/**
 * Handles saving API settings
 */
async function handleSaveApiSettings() {
  console.log('💾 Saving API settings...');
  
  try {
    const apiKey = document.getElementById('apiKey')?.value || '';
    const apiEndpoint = document.getElementById('apiEndpoint')?.value || 'openai';
    
    if (!apiKey) {
      showNotification('⚠️ Please enter an API key', 'error');
      return;
    }
    
    await chrome.storage.local.set({
      apiKey: apiKey,
      apiEndpoint: apiEndpoint
    });
    
    console.log('✅ API settings saved!');
    showNotification('✓ API settings saved successfully!', 'success');
  } catch (error) {
    console.error('❌ Error saving API settings:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

/**
 * Handles saving files
 */
async function handleSaveFiles() {
  console.log('💾 Saving files...');
  
  try {
    let profile = await getUserProfile() || {};
    
    // Initialize files object if it doesn't exist
    if (!profile.files) {
      profile.files = {};
    }
    
    // File handling is done through separate upload handlers
    // This just saves the profile structure
    const success = await saveUserProfile(profile);
    
    if (success) {
      console.log('✅ Files configuration saved!');
      showNotification('✓ Files saved successfully!', 'success');
    } else {
      showNotification('✗ Error saving files', 'error');
    }
  } catch (error) {
    console.error('❌ Error saving files:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

/**
 * Tests the API key connection
 */
async function handleTestApiKey() {
  console.log('🧪 Testing API connection...');
  
  try {
    const apiKey = document.getElementById('apiKey')?.value || '';
    const apiEndpoint = document.getElementById('apiEndpoint')?.value || 'openai';
    
    if (!apiKey) {
      showNotification('⚠️ Please enter an API key first', 'error');
      return;
    }
    
    showNotification('🔄 Testing API connection...', 'info');
    
    // Simple test - try to make a minimal API call
    let response;
    if (apiEndpoint === 'openai') {
      response = await fetch('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });
    } else if (apiEndpoint === 'anthropic') {
      // Anthropic doesn't have a simple models endpoint, so we'll just validate format
      if (apiKey.startsWith('sk-ant-')) {
        showNotification('✓ API key format looks valid!', 'success');
        return;
      } else {
        showNotification('⚠️ Anthropic keys should start with "sk-ant-"', 'error');
        return;
      }
    }
    
    if (response.ok) {
      console.log('✅ API connection successful!');
      showNotification('✓ API connection successful!', 'success');
    } else {
      console.error('❌ API connection failed:', response.status);
      showNotification(`✗ API Error: ${response.status} - Check your API key`, 'error');
    }
  } catch (error) {
    console.error('❌ Error testing API:', error);
    showNotification('✗ Error: ' + error.message, 'error');
  }
}

/**
 * Collects all form data into a profile object
 * @returns {Object} - The complete profile object
 */
function collectFormData() {
  return {
    personalInfo: {
      firstName: document.getElementById('firstName')?.value || '',
      middleName: document.getElementById('middleName')?.value || '',
      lastName: document.getElementById('lastName')?.value || '',
      email: document.getElementById('email')?.value || '',
      phone: document.getElementById('phone')?.value || '',
      linkedInURL: document.getElementById('linkedInURL')?.value || '',
      portfolioURL: document.getElementById('portfolioURL')?.value || '',
      githubURL: document.getElementById('githubURL')?.value || '',
      website: document.getElementById('website')?.value || ''
    },
    address: {
      street: document.getElementById('street')?.value || '',
      street2: document.getElementById('street2')?.value || '',
      city: document.getElementById('city')?.value || '',
      state: document.getElementById('state')?.value || '',
      zipCode: document.getElementById('zipCode')?.value || '',
      country: document.getElementById('country')?.value || ''
    },
    workHistory: collectWorkHistory(),
    education: collectEducation(),
    skills: {
      technical: document.getElementById('technicalSkills')?.value.split(',').map(s => s.trim()).filter(Boolean) || [],
      soft: document.getElementById('softSkills')?.value.split(',').map(s => s.trim()).filter(Boolean) || [],
      languages: collectLanguages(),
      certifications: collectCertifications()
    },
    files: {
      resumePath: document.getElementById('resumePath')?.value || '',
      coverLetterTemplatePath: document.getElementById('coverLetterPath')?.value || '',
      transcriptPath: document.getElementById('transcriptPath')?.value || '',
      portfolioPDFPath: document.getElementById('portfolioPDFPath')?.value || ''
    },
    preferences: collectPreferences(),
    customResponses: collectCustomResponses(),
    authorization: collectAuthorization()
  };
}

/**
 * Helper function to collect work history entries
 */
function collectWorkHistory() {
  const workHistoryEntries = [];
  const sections = document.querySelectorAll('.work-history-entry');
  
  sections.forEach(section => {
    workHistoryEntries.push({
      company: section.querySelector('.company')?.value || '',
      position: section.querySelector('.position')?.value || '',
      startDate: section.querySelector('.startDate')?.value || '',
      endDate: section.querySelector('.endDate')?.value || '',
      currentlyWorking: section.querySelector('.currentlyWorking')?.checked || false,
      location: section.querySelector('.location')?.value || '',
      responsibilities: section.querySelector('.responsibilities')?.value || '',
      achievements: section.querySelector('.achievements')?.value || '',
      technologiesUsed: section.querySelector('.technologiesUsed')?.value.split(',').map(s => s.trim()).filter(Boolean) || []
    });
  });
  
  return workHistoryEntries;
}

/**
 * Helper function to collect education entries
 */
function collectEducation() {
  const educationEntries = [];
  const sections = document.querySelectorAll('.education-entry');
  
  sections.forEach(section => {
    educationEntries.push({
      institution: section.querySelector('.institution')?.value || '',
      degree: section.querySelector('.degree')?.value || '',
      major: section.querySelector('.major')?.value || '',
      minor: section.querySelector('.minor')?.value || '',
      startDate: section.querySelector('.startDate')?.value || '',
      endDate: section.querySelector('.endDate')?.value || '',
      gpa: section.querySelector('.gpa')?.value || '',
      honors: section.querySelector('.honors')?.value || '',
      relevantCoursework: section.querySelector('.coursework')?.value.split(',').map(s => s.trim()).filter(Boolean) || []
    });
  });
  
  return educationEntries;
}

function collectLanguages() {
  // Implementation for collecting language proficiency
  return [];
}

function collectCertifications() {
  // Implementation for collecting certifications
  return [];
}

function collectPreferences() {
  // Implementation for collecting job preferences
  return {};
}

function collectCustomResponses() {
  // Implementation for collecting custom responses
  return {};
}

function collectAuthorization() {
  // Implementation for collecting authorization info
  return {};
}

function renderWorkHistory(workHistory) {
  // Implementation for rendering work history form sections
}

function renderEducation(education) {
  // Implementation for rendering education form sections
}

function handleImportProfile(event) {
  const file = event.target.files[0];
  if (file) {
    importProfile(file);
  }
}

async function handleClearProfile() {
  if (confirm('Are you sure you want to clear all profile data? This cannot be undone.')) {
    await clearUserProfile();
    location.reload();
  }
}

function showNotification(message, type) {
  // Simple notification implementation
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.textContent = message;
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.remove();
  }, 3000);
}
