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

// Continued in next file...
