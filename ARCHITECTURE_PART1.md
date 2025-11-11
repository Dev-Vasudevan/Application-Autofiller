# AI-Powered Job Application Auto-Filler - Architecture Part 1

## Step 1: Core Extension Architecture & Manifest V3

### Manifest Configuration (manifest.json)

**Key Permissions Explained:**
- `storage`: Store user profile data locally
- `activeTab`: Access current tab when user clicks extension
- `scripting`: Inject content script dynamically  
- `tabs`: Read tab info (URL, title)
- `host_permissions: ["<all_urls>"]`: Access all job application sites

### Component Architecture

```
popup.html/js → User clicks "Fill Page"
    ↓
background.js → Coordinates API calls, file operations, caching
    ↓
content.js (injected) → Scrapes form, calls LLM, fills fields
    ↓
chrome.storage.local → User profile data
```

## Step 2: User Profile Data Model

See `userProfileSchema.js` for complete schema.

**Key Design Principles:**
1. Clear hierarchical structure (personalInfo, address, workHistory)
2. Arrays for repeating items (workHistory[], education[])
3. File paths stored as strings
4. LLM-friendly key names (firstName, not fn)

**Storage Code Examples:**

```javascript
// Save profile
await chrome.storage.local.set({
  userProfile: profileData,
  lastUpdated: new Date().toISOString()
});

// Retrieve profile
const result = await chrome.storage.local.get(['userProfile']);
return result.userProfile;

// Update section
const profile = await getUserProfile();
profile.workHistory.push(newWorkExp);
await saveUserProfile(profile);
```

## Step 3.1: Field Scraping - Creating Page Schema

**Process:**
1. Query all `input`, `textarea`, `select` elements
2. Extract metadata: id, name, type, label, placeholder, aria-label
3. Generate unique CSS selector for each field
4. Detect file upload fields
5. Capture dropdown options

**Example Page Schema:**
```json
[
  {
    "id": "firstName",
    "name": "firstName", 
    "type": "text",
    "label": "First Name",
    "placeholder": "Enter your first name",
    "isRequired": true,
    "isFileUpload": false,
    "selector": "#firstName"
  },
  {
    "id": "resume",
    "type": "file",
    "label": "Upload Resume",
    "isFileUpload": true,
    "selector": "#resume"
  }
]
```

**Label Finding Strategy** (5 methods):
1. `<label for="id">` attribute match
2. Element wrapped in `<label>`
3. Previous sibling text
4. Parent container text
5. Nearby heading text

## Step 3.2: LLM Prompt Engineering

**The Optimized Prompt** (see `llmHandler.js`):

```
You are a form-filling assistant. Map user profile to form fields.

# USER PROFILE DATA:
{userProfile JSON}

# PAGE FORM FIELDS:
{pageSchema JSON}

# TASK:
Return JSON mapping with this structure:
{
  "simpleMappings": [...],
  "complexMappings": {...},
  "fileMappings": [...],
  "selectMappings": [...],
  "unmappedFields": [...]
}

# RULES:
1. Only map with confidence > 0.7
2. Use label/placeholder to understand field purpose
3. Identify work history/education sections
4. Match dropdown options to user data
5. Generate text for essay questions
```

**Why This Works:**
- Context-rich: Provides full profile + page structure
- Structured output: Defines exact JSON format
- Confidence scores: LLM expresses uncertainty
- Clear rules: Prevents hallucination

## Step 3.3: LLM Output Format

```json
{
  "simpleMappings": [
    {
      "fieldId": "firstName",
      "valueKey": "personalInfo.firstName",
      "confidence": 0.98
    }
  ],
  "complexMappings": {
    "workHistory": {
      "arrayPath": "workHistory",
      "mapping": [
        {"fieldId": "company_1", "valueKey": "company", "confidence": 0.92},
        {"fieldId": "position_1", "valueKey": "position", "confidence": 0.93}
      ],
      "sectionAddButtonSelector": "#add-work-btn"
    }
  },
  "fileMappings": [
    {
      "fieldId": "resume",
      "valueKey": "files.resumePath",
      "fileType": "resume",
      "confidence": 0.99
    }
  ],
  "selectMappings": [
    {
      "fieldId": "country",
      "valueKey": "address.country",
      "mappedOption": "United States"
    }
  ],
  "unmappedFields": ["field-42"]
}
```
