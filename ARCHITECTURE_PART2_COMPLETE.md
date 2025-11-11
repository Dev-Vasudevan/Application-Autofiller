# AI-Powered Job Application Auto-Filler - Architecture Part 2 (Complete)

## Step 4.1: File Uploads - Complete Solution

### The Problem
Browsers block JavaScript from setting file input values for security. This does NOT work:
```javascript
element.value = "/path/to/file.pdf"; // ❌ BLOCKED
```

### The Solution: DataTransfer API

**Complete Implementation:**

**1. Options Page - User Uploads File (options.html):**

```javascript
document.getElementById('resumeInput').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  
  // Validate file type
  if (!file.type.includes('pdf') && !file.type.includes('doc')) {
    alert('Please upload a PDF or DOC file');
    return;
  }
  
  // Check size (5MB limit for chrome.storage.local)
  if (file.size > 5 * 1024 * 1024) {
    alert('File too large. Max 5MB for chrome.storage');
    return;
  }
  
  // Read file as base64
  const reader = new FileReader();
  reader.onload = async (event) => {
    const base64Data = event.target.result.split(',')[1];
    
    // Store in chrome.storage.local
    await chrome.storage.local.set({
      'file_resume': {
        fileData: base64Data,
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        uploadedAt: new Date().toISOString()
      }
    });
    
    // Update profile reference
    const profile = await getUserProfile();
    profile.files.resumePath = 'stored_in_extension';
    await saveUserProfile(profile);
    
    alert(`✓ Resume "${file.name}" uploaded successfully`);
  };
  
  reader.onerror = () => {
    alert('Error reading file');
  };
  
  reader.readAsDataURL(file);
});
```

**2. Background Script - Retrieve File (background.js):**

```javascript
// background.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'readFile') {
    readFileFromStorage(request.fileType)
      .then(fileData => sendResponse({ success: true, ...fileData }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep message channel open
  }
});

async function readFileFromStorage(fileType) {
  const storageKey = `file_${fileType}`;
  const result = await chrome.storage.local.get([storageKey]);
  
  if (!result[storageKey]) {
    throw new Error(`${fileType} not found. Please upload in extension settings.`);
  }
  
  const fileInfo = result[storageKey];
  
  return {
    fileData: fileInfo.fileData,    // base64 string
    fileName: fileInfo.fileName,    // "resume.pdf"
    mimeType: fileInfo.mimeType,    // "application/pdf"
    size: fileInfo.size
  };
}
```

**3. Content Script - Inject File (content.js):**

```javascript
async function handleFileUpload(element, filePath, fileType) {
  try {
    console.log(`Uploading ${fileType} to field ${element.id}...`);
    
    // Request file from background script
    const response = await chrome.runtime.sendMessage({
      action: 'readFile',
      filePath: filePath,
      fileType: fileType
    });
    
    if (!response.success) {
      throw new Error(response.error);
    }
    
    // Convert base64 to binary
    const byteCharacters = atob(response.fileData);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    
    // Create Blob
    const blob = new Blob([byteArray], { type: response.mimeType });
    
    // Create File object (this is what the browser expects)
    const file = new File([blob], response.fileName, { 
      type: response.mimeType,
      lastModified: Date.now()
    });
    
    // CRITICAL: Use DataTransfer API
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    
    // Set the files property on the input element
    element.files = dataTransfer.files;
    
    // Trigger all necessary events
    element.dispatchEvent(new Event('change', { bubbles: true }));
    element.dispatchEvent(new Event('input', { bubbles: true }));
    
    console.log(`✓ Successfully uploaded: ${response.fileName} (${response.size} bytes)`);
    
    return true;
  } catch (error) {
    console.error('File upload error:', error);
    throw error;
  }
}
```

**Alternative: IndexedDB for Large Files**

For files > 5MB, use IndexedDB (unlimited storage):

```javascript
// Store in IndexedDB instead of chrome.storage
async function storeFileInIndexedDB(file, fileType) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('JobAutoFillerDB', 1);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('files')) {
        db.createObjectStore('files', { keyPath: 'type' });
      }
    };
    
    request.onsuccess = (event) => {
      const db = event.target.result;
      const transaction = db.transaction(['files'], 'readwrite');
      const store = transaction.objectStore('files');
      
      const reader = new FileReader();
      reader.onload = (e) => {
        store.put({
          type: fileType,
          data: e.target.result, // ArrayBuffer
          fileName: file.name,
          mimeType: file.type,
          size: file.size
        });
      };
      reader.readAsArrayBuffer(file);
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
```

---

## Step 4.2: Repetitive Sections - Advanced Handling

### Challenge: Dynamic Field IDs

**Problem**: After clicking "Add Work Experience", new fields may have IDs like:
- First entry: `company-1`, `position-1`
- Second entry: `company-2`, `position-2`
- Third entry: `company-3`, `position-3`

**Solution: Pattern Matching + Query Strategies**

```javascript
async function fillSectionEntry(mapping, data, results, entryIndex) {
  for (const fieldMapping of mapping) {
    let element = null;
    
    // Strategy 1: Try original field ID
    element = findElement(fieldMapping.fieldId);
    
    // Strategy 2: Replace index suffix (-1 → -2, -3, etc.)
    if (!element && entryIndex > 0) {
      const modifiedId = fieldMapping.fieldId.replace(
        /-1$/, 
        `-${entryIndex + 1}`
      );
      element = findElement(modifiedId);
    }
    
    // Strategy 3: Query by name pattern
    if (!element) {
      const baseName = fieldMapping.fieldId.replace(/[-_]\d+$/, '');
      const candidates = document.querySelectorAll(
        `[name^="${baseName}"], [id^="${baseName}"]`
      );
      element = candidates[entryIndex] || null;
    }
    
    // Strategy 4: Query within section container
    if (!element && fieldMapping.containerSelector) {
      const containers = document.querySelectorAll(fieldMapping.containerSelector);
      const container = containers[entryIndex];
      if (container) {
        element = container.querySelector(
          `input[type="text"], textarea`
        );
      }
    }
    
    // Fill if found
    if (element && data[fieldMapping.valueKey]) {
      await fillField(element, data[fieldMapping.valueKey]);
      results.filled.push(`${fieldMapping.fieldId}[${entryIndex}]`);
    } else {
      console.warn(`Could not find field: ${fieldMapping.fieldId} for entry ${entryIndex}`);
      results.failed.push({
        fieldId: fieldMapping.fieldId,
        entryIndex: entryIndex,
        reason: 'Element not found'
      });
    }
  }
}
```

### Detecting "Add" Buttons

**Enhanced Detection:**

```javascript
function detectRepetitiveSections() {
  const sections = [];
  
  // Find all clickable elements
  const clickables = document.querySelectorAll(
    'button, a, div[role="button"], span[role="button"]'
  );
  
  clickables.forEach(btn => {
    const text = btn.textContent.toLowerCase().trim();
    const ariaLabel = (btn.getAttribute('aria-label') || '').toLowerCase();
    const combinedText = text + ' ' + ariaLabel;
    
    // Work History patterns
    if (combinedText.match(/add.*(work|experience|employment|job|position)/i)) {
      sections.push({
        type: 'workHistory',
        addButtonSelector: generateUniqueSelector(btn),
        addButtonText: btn.textContent.trim(),
        containerSelector: generateUniqueSelector(
          btn.closest('section, div[class*="work"], div[class*="experience"]') || 
          btn.parentElement
        )
      });
    }
    
    // Education patterns
    if (combinedText.match(/add.*(education|school|degree|university)/i)) {
      sections.push({
        type: 'education',
        addButtonSelector: generateUniqueSelector(btn),
        addButtonText: btn.textContent.trim(),
        containerSelector: generateUniqueSelector(
          btn.closest('section, div[class*="education"], div[class*="school"]') || 
          btn.parentElement
        )
      });
    }
  });
  
  console.log(`Detected ${sections.length} repetitive sections`);
  return sections;
}
```

### Waiting for Dynamic Content

**Problem**: After clicking "Add", new fields may take time to appear in DOM.

**Solution: Smart Waiting**

```javascript
async function waitForNewFields(expectedCount, timeout = 5000) {
  const startTime = Date.now();
  const initialCount = document.querySelectorAll('input, textarea, select').length;
  
  while (Date.now() - startTime < timeout) {
    const currentCount = document.querySelectorAll('input, textarea, select').length;
    
    if (currentCount > initialCount) {
      console.log(`✓ New fields appeared (${currentCount - initialCount} added)`);
      return true;
    }
    
    await sleep(100);
  }
  
  console.warn('Timeout waiting for new fields');
  return false;
}

// Usage in fillRepetitiveSection:
addButton.click();
await waitForNewFields(expectedFieldCount);
await fillSectionEntry(mapping, dataArray[i], results, i);
```

---

## Step 5: Key Challenges & Considerations

### 5.1 API Latency & Cost Mitigation

**Cost Analysis (GPT-4o-mini):**
- Input tokens: ~3000 tokens (profile + page schema) = $0.0005
- Output tokens: ~1000 tokens (mapping JSON) = $0.0006
- **Total per application: ~$0.001** (extremely cheap!)

**Latency**: 2-5 seconds per API call

**Mitigation Strategies:**

#### Strategy 1: Intelligent Caching by Hostname

```javascript
// Cache mapping by domain + form structure hash
async function getCachedMapping(hostname, formHash) {
  const cacheKey = `mapping_${hostname}_${formHash}`;
  const cached = await chrome.storage.local.get([cacheKey]);
  
  if (cached[cacheKey]) {
    const age = Date.now() - cached[cacheKey].timestamp;
    // Cache valid for 7 days
    if (age < 7 * 24 * 60 * 60 * 1000) {
      console.log('✓ Using cached mapping');
      return cached[cacheKey].mapping;
    }
  }
  
  return null;
}

async function cacheMapping(hostname, formHash, mapping) {
  const cacheKey = `mapping_${hostname}_${formHash}`;
  await chrome.storage.local.set({
    [cacheKey]: {
      mapping: mapping,
      timestamp: Date.now(),
      hostname: hostname
    }
  });
}

// Generate form hash from field IDs
function generateFormHash(pageSchema) {
  const fieldIds = pageSchema.map(f => f.id).sort().join('|');
  return simpleHash(fieldIds);
}

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
}
```

#### Strategy 2: Loading Indicators

```javascript
// Show loading overlay while API processes
function showLoadingIndicator() {
  const overlay = document.createElement('div');
  overlay.id = 'autofill-loading';
  overlay.innerHTML = `
    <div style="position: fixed; top: 0; left: 0; right: 0; bottom: 0; 
                background: rgba(0,0,0,0.7); z-index: 999999; 
                display: flex; align-items: center; justify-content: center;">
      <div style="background: white; padding: 30px; border-radius: 10px; 
                  text-align: center; box-shadow: 0 4px 20px rgba(0,0,0,0.3);">
        <div class="spinner" style="border: 4px solid #f3f3f3; 
             border-top: 4px solid #3498db; border-radius: 50%; 
             width: 40px; height: 40px; animation: spin 1s linear infinite; 
             margin: 0 auto 15px;"></div>
        <h3>AI is analyzing this form...</h3>
        <p>This usually takes 2-3 seconds</p>
      </div>
    </div>
    <style>
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    </style>
  `;
  document.body.appendChild(overlay);
}

function hideLoadingIndicator() {
  document.getElementById('autofill-loading')?.remove();
}
```

#### Strategy 3: Background Pre-fetch

```javascript
// Pre-fetch mapping when user navigates to job page
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && isJobApplicationURL(tab.url)) {
    // Inject content script
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    });
    
    // Pre-fetch mapping in background
    chrome.tabs.sendMessage(tabId, { action: 'prefetchMapping' });
  }
});

function isJobApplicationURL(url) {
  const jobSites = [
    'greenhouse.io', 'lever.co', 'workday.com',
    'myworkday
