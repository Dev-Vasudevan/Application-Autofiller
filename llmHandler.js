// llmHandler.js - LLM API interaction and prompt engineering
// STEP 3.2 & 3.3: LLM Prompt Engineering and API Calls

/**
 * Constructs the optimized prompt for the LLM
 * This is the "brain" of the extension
 */
function constructLLMPrompt(userProfile, pageSchema, repetitiveSections) {
  const prompt = `You are an intelligent form-filling assistant. Your task is to map a user's profile data to form fields on a job application page.

# USER PROFILE DATA:
${JSON.stringify(userProfile, null, 2)}

# PAGE FORM FIELDS SCHEMA:
${JSON.stringify(pageSchema, null, 2)}

# DETECTED REPETITIVE SECTIONS:
${JSON.stringify(repetitiveSections, null, 2)}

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
        {
          "fieldId": "field id for company name",
          "valueKey": "company",
          "confidence": 0.9
        }
      ],
      "sectionAddButtonSelector": "CSS selector for 'Add Work Experience' button or null"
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
      "fieldId": "field id for file upload",
      "valueKey": "files.resumePath",
      "fileType": "resume",
      "confidence": 0.95
    }
  ],
  "textGenerationFields": [
    {
      "fieldId": "field id for text that needs generation",
      "promptContext": "cover letter",
      "suggestedContent": "Generated text based on user profile",
      "confidence": 0.8
    }
  ],
  "selectMappings": [
    {
      "fieldId": "field id for dropdown/select",
      "valueKey": "the key path in userProfile",
      "mappedOption": "the option value that best matches",
      "confidence": 0.9
    }
  ],
  "unmappedFields": ["field-123"]
}

# MAPPING RULES:
1. Only map fields where you have HIGH confidence (> 0.7)
2. For name fields, look for "first", "last", "full name" patterns
3. Match email, phone, address to appropriate userProfile keys
4. For work history/education, identify repetitive section fields
5. For file uploads, identify resume, cover letter, transcript types
6. For text descriptions ("Why work here?"), use textGenerationFields
7. For dropdowns, match user data to available options
8. Add unclear fields to unmappedFields
9. Use label, placeholder, ariaLabel to understand field purpose
10. Ensure date formats match (YYYY-MM or MM/YYYY)

Return ONLY the JSON object, no additional text.`;

  return prompt;
}

/**
 * Sends the prompt to the LLM API and retrieves the mapping
 */
async function callLLMAPI(prompt, apiKey, apiEndpoint = 'openai') {
  try {
    let response;
    
    if (apiEndpoint === 'openai') {
      response = await fetch('https://api.openai.com/v1/chat/completions', {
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
        throw new Error(`API request failed: ${response.status}`);
      }
      
      const data = await response.json();
      const mappingText = data.choices[0].message.content;
      return JSON.parse(mappingText);
      
    } else if (apiEndpoint === 'anthropic') {
      response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: 'claude-3-haiku-20240307',
          max_tokens: 4096,
          messages: [{ role: 'user', content: prompt }]
        })
      });
      
      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }
      
      const data = await response.json();
      const mappingText = data.content[0].text;
      const jsonMatch = mappingText.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) {
        throw new Error('No JSON found in LLM response');
      }
      
      return JSON.parse(jsonMatch[0]);
    }
    
    throw new Error('Unsupported API endpoint');
    
  } catch (error) {
    console.error('Error calling LLM API:', error);
    throw error;
  }
}

/**
 * Validates the LLM mapping response
 */
function validateMapping(mapping) {
  if (!mapping || typeof mapping !== 'object') {
    throw new Error('Invalid mapping: not an object');
  }
  
  // Check for required top-level properties
  const requiredProps = ['simpleMappings', 'complexMappings', 'fileMappings'];
  for (const prop of requiredProps) {
    if (!(prop in mapping)) {
      console.warn(`Missing property: ${prop}`);
    }
  }
  
  // Validate confidence scores
  if (Array.isArray(mapping.simpleMappings)) {
    for (const m of mapping.simpleMappings) {
      if (m.confidence < 0.7) {
        console.warn(`Low confidence mapping: ${m.fieldId} (${m.confidence})`);
      }
    }
  }
  
  return true;
}
