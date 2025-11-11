// content.js - The AI-Powered Content Script
// STEP 3: Core form scraping, LLM interaction, and form filling logic

console.log('Job Auto-Filler content script loaded');

// Import helper functions
// formScraper.js, llmHandler.js, formFiller.js will be separate modules

// ===== STEP 3.1: FIELD SCRAPING =====

/**
 * Scrapes all form fields from the current page and creates a "Page Schema" JSON
 * This schema will be sent to the LLM along with the user profile
 * @returns {Array} - Array of field objects with metadata
 */
function scrapeFormFields() {
  const fields = [];
  const formElements = document.querySelectorAll('input, textarea, select');
  
  formElements.forEach((element, index) => {
    // Skip hidden fields, submit buttons, and non-fillable elements
    const type = element.type?.toLowerCase();
    if (type === 'hidden' || type === 'submit' || type === 'button' || type === 'reset' || type === 'image') {
      return;
    }
    
    // Extract label text (try multiple strategies)
    const label = findLabelForElement(element);
    
    // Extract placeholder as additional context
    const placeholder = element.placeholder || '';
    
    // Get element's name, id, or generate a unique identifier
    const fieldId = element.id || element.name || `field-${index}`;
    
    // Determine if this is a file upload field
    const isFileUpload = type === 'file';
    
    // For select elements, capture available options
    let options = null;
    if (element.tagName.toLowerCase() === 'select') {
      options = Array.from(element.options).map(opt => ({
        value: opt.value,
        text: opt.text
      }));
    }
    
    // Get any aria-label or other accessibility attributes
    const ariaLabel = element.getAttribute('aria-label') || '';
    const ariaDescribedBy = element.getAttribute('aria-describedby');
    let ariaDescription = '';
    if (ariaDescribedBy) {
      const descElement = document.getElementById(ariaDescribedBy);
      ariaDescription = descElement?.textContent || '';
    }
    
    // Check if field is required
    const isRequired = element.required || element.getAttribute('aria-required') === 'true';
    
    // Get current value (if any)
    const currentValue = element.value || '';
    
    // Build field object
    const fieldObject = {
      id: fieldId,
      name: element.name || '',
      type: type || element.tagName.toLowerCase(),
      label: label,
      placeholder: placeholder,
      ariaLabel: ariaLabel,
      ariaDescription: ariaDescription,
      isRequired: isRequired,
      isFileUpload: isFileUpload,
      currentValue: currentValue,
      options: options,
      selector: generateUniqueSelector(element),
      domPath: generateDOMPath(element)
    };
    
    fields.push(fieldObject);
  });
  
  console.log(`Scraped ${fields.length} form fields`);
  return fields;
}

/**
 * Finds the label text associated with a form element
 */
function findLabelForElement(element) {
  // Strategy 1: Look for <label> with matching 'for' attribute
  if (element.id) {
    const label = document.querySelector(`label[for="${element.id}"]`);
    if (label) return label.textContent.trim();
  }
  
  // Strategy 2: Element is wrapped in a <label>
  const parentLabel = element.closest('label');
  if (parentLabel) {
    return parentLabel.textContent.trim();
  }
  
  // Strategy 3: Look for nearby text
  let sibling = element.previousElementSibling;
  if (sibling && (sibling.tagName === 'LABEL' || sibling.tagName === 'SPAN' || sibling.tagName === 'DIV')) {
    const text = sibling.textContent.trim();
    if (text.length < 100) return text;
  }
  
  return '';
}

function generateUniqueSelector(element) {
  if (element.id) return `#${element.id}`;
  if (element.name) return `[name="${element.name}"]`;
  
  const path = [];
  let current = element;
  
  while (current && current.tagName && path.length < 4) {
    let selector = current.tagName.toLowerCase();
    if (current.className) {
      const classes = current.className.split(' ').filter(c => c.trim().length > 0);
      if (classes.length > 0) selector += '.' + classes[0];
    }
    path.unshift(selector);
    current = current.parentElement;
  }
  
  return path.join(' > ');
}

function generateDOMPath(element) {
  const path = [];
  let current = element;
  
  while (current && current.tagName) {
    let segment = current.tagName.toLowerCase();
    if (current.id) segment += `#${current.id}`;
    path.unshift(segment);
    current = current.parentElement;
  }
  
  return path.join(' > ');
}

// ===== MESSAGE LISTENER - THIS IS CRITICAL! =====

console.log('✅ Content script message listener is being set up...');

/**
 * Main message listener - receives commands from popup
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('📨 Content script received message:', request.action);
  
  if (request.action === 'fillForm') {
    console.log('🎯 Starting form fill process...');
    
    // Handle async operation
    handleFillFormRequest(request)
      .then(result => {
        console.log('✅ Form fill completed successfully!');
        sendResponse({ success: true, result: result });
      })
      .catch(error => {
        console.error('❌ Form fill failed:', error);
        sendResponse({ 
          success: false, 
          error: error.message,
          stack: error.stack
        });
      });
    
    // Keep channel open for async response
    return true;
  } else if (request.action === 'ping') {
    console.log('🏓 Ping received, sending pong');
    sendResponse({ success: true, message: 'pong' });
    return true;
  } else {
    console.warn('⚠️ Unknown action:', request.action);
    sendResponse({ success: false, error: 'Unknown action: ' + request.action });
    return true;
  }
});

console.log('✅ Content script message listener is ACTIVE and ready!');

/**
 * Main form filling handler
 */
async function handleFillFormRequest(request) {
  console.log('\n========== FORM FILL PROCESS STARTED ==========');
  
  try {
    const { userProfile } = request;
    
    // Step 1: Validate user profile
    console.log('📋 Step 1: Validating user profile...');
    if (!userProfile) {
      throw new Error('No user profile provided. Please configure your profile in settings.');
    }
    console.log('✅ User profile validated');
    
    // Step 2: Scrape form fields
    console.log('\n🔍 Step 2: Scraping form fields...');
    const pageSchema = scrapeFormFields();
    
    if (pageSchema.length === 0) {
      throw new Error('No form fields found on this page. Are you on a job application form?');
    }
    console.log(`✅ Found ${pageSchema.length} form fields`);
    console.log('Form fields:', pageSchema.map(f => `${f.label || f.name} (${f.type})`).join(', '));
    
    // Step 3: Generate form hash for caching
    console.log('\n🔑 Step 3: Generating form hash...');
    const hostname = window.location.hostname;
    const formHash = generateSimpleHash(pageSchema);
    console.log(`✅ Form hash generated: ${formHash}`);
    
    // Step 4: Get LLM mapping from background script
    console.log('\n🧠 Step 4: Getting AI mapping from background script...');
    console.log('Sending to background:', { hostname, formHash });
    
    let mappingResponse;
    try {
      mappingResponse = await chrome.runtime.sendMessage({
        action: 'getLLMMapping',
        pageSchema: pageSchema,
        userProfile: userProfile,
        hostname: hostname,
        formHash: formHash
      });
    } catch (error) {
      throw new Error(`Failed to communicate with background script: ${error.message}. Try reloading the extension.`);
    }
    
    if (!mappingResponse.success) {
      throw new Error(`Background script error: ${mappingResponse.error}`);
    }
    
    const mapping = mappingResponse.mapping;
    const fromCache = mappingResponse.fromCache;
    
    console.log(`✅ AI mapping received (${fromCache ? 'from cache' : 'from API'})`);
    console.log('Mapping:', mapping);
    
    // Step 5: Fill the form
    console.log('\n📝 Step 5: Filling form fields...');
    const fillResults = await fillFormWithMapping(mapping, userProfile);
    
    console.log('✅ Form filling complete!');
    console.log(`Filled: ${fillResults.filled.length} fields`);
    console.log(`Failed: ${fillResults.failed.length} fields`);
    console.log(`Files uploaded: ${fillResults.filesUploaded.length}`);
    
    console.log('\n========== FORM FILL PROCESS COMPLETE ==========\n');
    
    return {
      filled: fillResults.filled,
      failed: fillResults.failed,
      filesUploaded: fillResults.filesUploaded,
      fromCache: fromCache,
      totalFields: pageSchema.length
    };
    
  } catch (error) {
    console.error('\n❌❌❌ FORM FILL ERROR ❌❌❌');
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    console.error('========================================\n');
    throw error;
  }
}

/**
 * Fill form using LLM mapping
 */
async function fillFormWithMapping(mapping, userProfile) {
  const results = {
    filled: [],
    failed: [],
    filesUploaded: []
  };
  
  try {
    // Fill simple mappings
    if (mapping.simpleMappings && mapping.simpleMappings.length > 0) {
      console.log(`\n📝 Filling ${mapping.simpleMappings.length} simple fields...`);
      
      for (const m of mapping.simpleMappings) {
        try {
          const element = findElementBySelector(m.fieldId);
          if (!element) {
            console.warn(`⚠️ Field not found: ${m.fieldId}`);
            results.failed.push({ fieldId: m.fieldId, reason: 'Element not found' });
            continue;
          }
          
          const value = getNestedValue(userProfile, m.valueKey);
          if (value !== null && value !== undefined && value !== '') {
            fillField(element, value);
            console.log(`✅ Filled: ${m.fieldId} = ${value}`);
            results.filled.push(m.fieldId);
          } else {
            console.log(`⏭️  Skipped: ${m.fieldId} (no value in profile)`);
          }
        } catch (error) {
          console.error(`❌ Error filling ${m.fieldId}:`, error.message);
          results.failed.push({ fieldId: m.fieldId, reason: error.message });
        }
      }
    }
    
    // Note: Complex mappings (work history, education) would be implemented here
    // File uploads would be implemented here
    // For now, we're focusing on basic functionality
    
    return results;
    
  } catch (error) {
    console.error('❌ Error in fillFormWithMapping:', error);
    throw error;
  }
}

/**
 * Find element by various selectors
 */
function findElementBySelector(selector) {
  // Try by ID
  let element = document.getElementById(selector);
  if (element) return element;
  
  // Try by name
  element = document.querySelector(`[name="${selector}"]`);
  if (element) return element;
  
  // Try as CSS selector
  try {
    element = document.querySelector(selector);
    if (element) return element;
  } catch (e) {
    // Invalid selector
  }
  
  return null;
}

/**
 * Fill a form field with a value
 */
function fillField(element, value) {
  if (Array.isArray(value)) {
    value = value.join(', ');
  }
  
  value = String(value);
  
  element.value = value;
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
  element.dispatchEvent(new Event('blur', { bubbles: true }));
}

/**
 * Get nested value from object using dot notation
 */
function getNestedValue(obj, path) {
  return path.split('.').reduce((current, key) => 
    current?.[key], obj
  );
}

/**
 * Generate simple hash from page schema
 */
function generateSimpleHash(pageSchema) {
  const structure = pageSchema
    .map(f => `${f.type}:${f.label}`)
    .sort()
    .join('|');
  
  let hash = 0;
  for (let i = 0; i < structure.length; i++) {
    const char = structure.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

console.log('✅ Content script fully loaded and ready!');
console.log('📍 Current page:', window.location.href);
