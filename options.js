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
  document.getElementById('saveProfile')?.addEventListener('click', handleSaveProfile);
  document.getElementById('exportProfile')?.addEventListener('click', exportProfile);
  document.getElementById('importProfile')?.addEventListener('change', handleImportProfile);
  document.getElementById('clearProfile')?.addEventListener('click', handleClearProfile);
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
 * Handles the save profile button click
 */
async function handleSaveProfile() {
  const profileData = collectFormData();
  const success = await saveUserProfile(profileData);
  
  if (success) {
    showNotification('Profile saved successfully!', 'success');
  } else {
    showNotification('Error saving profile', 'error');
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
