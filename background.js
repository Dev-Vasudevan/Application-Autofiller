// background.js - Service Worker for Chrome Extension
// Handles API calls, file operations, caching, and coordination

console.log('Job Auto-Filler background service worker started');

// ===== CACHING SYSTEM =====

class MappingCache {
  constructor() {
    this.cachePrefix = 'mapping_cache_';
    this.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
  }
  
  async get(hostname, formHash) {
    const key = this.cachePrefix + hostname + '_' + formHash;
    const result = await chrome.storage.local.get([key]);
    
    if (result[key]) {
      const cached = result[key];
      const age = Date.now() - cached.timestamp;
      
      if (age < this.maxAge) {
        console.log(`✓ Cache HIT for ${hostname} (age: ${Math.floor(age / 3600000)}h)`);
        cached.hitCount = (cached.hitCount || 0) + 1;
        await chrome.storage.local.set({ [key]: cached });
        return cached.mapping;
      } else {
        console.log(`Cache EXPIRED for ${hostname}`);
        await chrome.storage.local.remove([key]);
      }
    }
    
    console.log(`Cache MISS for ${hostname}`);
    return null;
  }
  
  async set(hostname, formHash, mapping) {
    const key = this.cachePrefix + hostname + '_' + formHash;
    await chrome.storage.local.set({
      [key]: {
        mapping: mapping,
        timestamp: Date.now(),
        hostname: hostname,
        formHash: formHash,
        hitCount: 0
      }
    });
    console.log(`✓ Cached mapping for ${hostname}`);
  }
  
  async clearAll() {
    const all = await chrome.storage.local.get(null);
    const toRemove = [];
    
    for (const key in all) {
      if (key.startsWith(this.cachePrefix)) {
        toRemove.push(key);
      }
    }
    
    if (toRemove.length > 0) {
      await chrome.storage.local.remove(toRemove);
      console.log(`Cleared ${toRemove.length} cache entries`);
    }
  }
  
  async getStats() {
    const all = await chrome.storage.local.get(null);
    const cacheEntries = [];
    
    for (const key in all) {
      if (key.startsWith(this.cachePrefix)) {
        cacheEntries.push(all[key]);
      }
    }
    
    return {
      totalCached: cacheEntries.length,
      totalHits: cacheEntries.reduce((sum, e) => sum + (e.hitCount || 0), 0),
      mostUsed: cacheEntries
        .sort((a, b) => (b.hitCount || 0) - (a.hitCount || 0))
        .slice(0, 5)
        .map(e => ({ hostname: e.hostname, hits: e.hitCount }))
    };
  }
}

const mappingCache = new MappingCache();

// ===== MESSAGE HANDLERS =====

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Received message:', request.action);
  
  switch (request.action) {
    case 'getLLMMapping':
      handleGetLLMMapping(request)
        .then(result => sendResponse({ success: true, ...result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true; // Keep channel open for async response
      
    case 'readFile':
      handleReadFile(request)
        .then(result => sendResponse({ success: true, ...result }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getCacheStats':
      mappingCache.getStats()
        .then(stats => sendResponse({ success: true, stats }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'clearCache':
      mappingCache.clearAll()
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    default:
      sendResponse({ success: false, error: 'Unknown action' });
  }
});

// ===== LLM MAPPING HANDLER =====

async function handleGetLLMMapping(request) {
  const { pageSchema, userProfile, hostname, formHash } = request;
  
  // Check cache first
  const cached = await mappingCache.get(hostname, formHash);
  if (cached) {
    return { mapping: cached, fromCache: true };
  }
  
  // Get API settings
  const settings = await chrome.storage.local.get(['apiKey', 'apiEndpoint']);
  
  if (!settings.apiKey) {
    throw new Error('API key not configured. Please add it in extension options.');
  }
  
  // Call LLM API
  const mapping = await callLLMAPI(
    pageSchema,
    userProfile,
    settings.apiKey,
    settings.apiEndpoint || 'openai'
  );
  
  // Cache the result
  await mappingCache.set(hostname, formHash, mapping);
  
  return { mapping, fromCache: false };
}

async function callLLMAPI(pageSchema, userProfile, apiKey, apiEndpoint) {
  // Construct prompt
  const prompt = constructLLMPrompt(userProfile, pageSchema);
  
  console.log(`Calling ${apiEndpoint} API...`);
  
  if (apiEndpoint === 'openai') {
    return await callOpenAI(prompt, apiKey);
  } else if (apiEndpoint === 'anthropic') {
    return await callAnthropic(prompt, apiKey);
  } else {
    throw new Error(`Unsupported API endpoint: ${apiEndpoint}`);
  }
}

async function callOpenAI(prompt, apiKey) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content: 'You are a precise form-filling assistant that returns only valid JSON.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    })
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI API error: ${response.status} - ${error}`);
  }
  
  const data = await response.json();
  const mappingText = data.choices[0].message.content;
  
  return JSON.parse(mappingText);
}

async function callAnthropic(prompt, apiKey) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: 'claude-3-haiku-20240307',
      max_tokens: 4096,
      messages: [
        {
          role: 'user',
          content: prompt
        }
      ]
    })
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Anthropic API error: ${response.status} - ${error}`);
  }
  
  const data = await response.json();
  const mappingText = data.content[0].text;
  
  // Extract JSON from response
  const jsonMatch = mappingText.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in LLM response');
  }
  
  return JSON.parse(jsonMatch[0]);
}

function constructLLMPrompt(userProfile, pageSchema) {
  return `You are an intelligent form-filling assistant. Your task is to map a user's profile data to form fields on a job application page.

# USER PROFILE DATA:
${JSON.stringify(userProfile, null, 2)}

# PAGE FORM FIELDS SCHEMA:
${JSON.stringify(pageSchema, null, 2)}

# YOUR TASK:
Analyze the form fields and create a precise mapping between the user's profile data and the form fields. Return your response as a valid JSON object with the following structure:

{
  "simpleMappings": [
    {
      "fieldId": "the id or selector from pageSchema",
      "valueKey": "the key path in userProfile (e.g., 'personalInfo.firstName')",
      "confidence": 0.95
    }
  ],
  "complexMappings": {
    "workHistory": {
      "arrayPath": "workHistory",
      "sectionType": "workHistory",
      "mapping": [
        {"fieldId": "field id", "valueKey": "company", "confidence": 0.9}
      ],
      "sectionAddButtonSelector": "CSS selector or null"
    },
    "education": {
      "arrayPath": "education",
      "sectionType": "education",
      "mapping": [],
      "sectionAddButtonSelector": null
    }
  },
  "fileMappings": [
    {
      "fieldId": "field id",
      "valueKey": "files.resumePath",
      "fileType": "resume",
      "confidence": 0.95
    }
  ],
  "textGenerationFields": [
    {
      "fieldId": "field id",
      "promptContext": "cover letter",
      "suggestedContent": "Generated text",
      "confidence": 0.8
    }
  ],
  "selectMappings": [
    {
      "fieldId": "field id",
      "valueKey": "path in profile",
      "mappedOption": "option value",
      "confidence": 0.9
    }
  ],
  "unmappedFields": ["field-123"]
}

# MAPPING RULES:
1. Only map fields where you have HIGH confidence (> 0.7)
2. For name fields, look for patterns like "first name", "last name"
3. Match email, phone, address to appropriate userProfile keys
4. For work history/education, identify repetitive section fields
5. For file uploads, identify resume, cover letter types
6. For text descriptions, use textGenerationFields
7. For dropdowns, match user data to available options
8. Add unclear fields to unmappedFields
9. Use label, placeholder, ariaLabel to understand field purpose
10. Ensure date formats match (YYYY-MM or MM/YYYY)

Return ONLY the JSON object, no additional text.`;
}

// ===== FILE HANDLING =====

async function handleReadFile(request) {
  const { fileType } = request;
  const storageKey = `file_${fileType}`;
  
  const result = await chrome.storage.local.get([storageKey]);
  
  if (!result[storageKey]) {
    throw new Error(`${fileType} not found. Please upload file in extension settings.`);
  }
  
  const fileInfo = result[storageKey];
  
  return {
    fileData: fileInfo.fileData,
    fileName: fileInfo.fileName,
    mimeType: fileInfo.mimeType,
    size: fileInfo.size
  };
}

// ===== JOB APPLICATION PAGE DETECTION =====

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && isJobApplicationURL(tab.url)) {
    console.log('Detected job application page:', tab.url);
    
    // Set badge to indicate extension is ready
    await chrome.action.setBadgeText({ text: '✓', tabId: tabId });
    await chrome.action.setBadgeBackgroundColor({ color: '#4CAF50', tabId: tabId });
    
    // Inject content script if not already injected
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: ['content.js']
      });
    } catch (error) {
      // Script may already be injected
      console.log('Content script already injected or error:', error.message);
    }
  }
});

function isJobApplicationURL(url) {
  const jobSitePatterns = [
    'greenhouse.io',
    'lever.co',
    'workday.com',
    'myworkdayjobs.com',
    'careers.',
    'jobs.',
    'apply.',
    '/careers/',
    '/jobs/',
    '/apply/',
    'ashbyhq.com',
    'breezy.hr',
    'bamboohr.com'
  ];
  
  return jobSitePatterns.some(pattern => url.includes(pattern));
}

// ===== INSTALLATION & UPDATE =====

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    console.log('Extension installed');
    
    // Open options page on first install
    chrome.runtime.openOptionsPage();
    
    // Set default settings
    await chrome.storage.local.set({
      apiEndpoint: 'openai',
      autoFillEnabled: true
    });
  } else if (details.reason === 'update') {
    console.log('Extension updated');
  }
});

// ===== UTILITIES =====

function generateFormHash(pageSchema) {
  const structure = pageSchema
    .map(f => `${f.type}:${f.label}:${f.name}`)
    .sort()
    .join('|');
  
  return simpleHash(structure);
}

function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}
