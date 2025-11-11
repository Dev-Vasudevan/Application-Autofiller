// User Profile Data Model - This is the schema that will be stored in chrome.storage.local
// and fed to the LLM as context for intelligent field mapping

const USER_PROFILE_SCHEMA = {
  // Basic Information (Simple key-value pairs)
  personalInfo: {
    firstName: "",
    middleName: "",
    lastName: "",
    email: "",
    phone: "",
    linkedInURL: "",
    portfolioURL: "",
    githubURL: "",
    website: ""
  },
  
  // Nested object for address
  address: {
    street: "",
    street2: "",
    city: "",
    state: "",
    zipCode: "",
    country: ""
  },
  
  // Array of objects for work history
  workHistory: [
    {
      company: "",
      position: "",
      startDate: "",      // Format: "YYYY-MM"
      endDate: "",        // Format: "YYYY-MM" or "Present"
      currentlyWorking: false,
      location: "",
      responsibilities: "", // Detailed text for "Describe your role"
      achievements: "",     // Bullet points or paragraph
      technologiesUsed: []  // Array of strings
    }
  ],
  
  // Array of objects for education
  education: [
    {
      institution: "",
      degree: "",          // e.g., "Bachelor of Science"
      major: "",           // e.g., "Computer Science"
      minor: "",
      startDate: "",       // Format: "YYYY-MM"
      endDate: "",         // Format: "YYYY-MM"
      gpa: "",
      honors: "",
      relevantCoursework: []
    }
  ],
  
  // Skills and certifications
  skills: {
    technical: [],        // Array of strings: ["JavaScript", "Python", "React"]
    soft: [],            // Array of strings: ["Leadership", "Communication"]
    languages: [         // Array of objects
      {
        language: "",
        proficiency: ""  // "Native", "Fluent", "Professional", "Basic"
      }
    ],
    certifications: [
      {
        name: "",
        issuer: "",
        dateObtained: "",
        expirationDate: "",
        credentialId: ""
      }
    ]
  },
  
  // File paths for local files (CRITICAL for file upload feature)
  files: {
    resumePath: "",           // Local file path to resume
    coverLetterTemplatePath: "", // Template that can be customized
    transcriptPath: "",
    portfolioPDFPath: ""
  },
  
  // Additional contextual information for LLM
  preferences: {
    desiredJobTitles: [],     // Array of job titles user is interested in
    desiredIndustries: [],    // Array of industries
    willingToRelocate: false,
    remoteWorkPreference: "", // "Remote Only", "Hybrid", "On-site", "Flexible"
    availableStartDate: "",
    expectedSalary: {
      min: "",
      max: "",
      currency: "USD"
    }
  },
  
  // Custom responses for common questions
  customResponses: {
    whyThisCompany: "",      // Template answer
    whyThisRole: "",
    biggestStrength: "",
    biggestWeakness: "",
    careerGoals: "",
    diversityStatement: "",
    additionalComments: ""
  },
  
  // Legal/Authorization (for visa/work authorization questions)
  authorization: {
    workAuthorization: "",    // "US Citizen", "Green Card", "H1B", "Requires Sponsorship"
    requiresSponsorship: false,
    veteranStatus: "",
    disabilityStatus: "",
    gender: "",              // Optional
    ethnicity: ""            // Optional
  }
};

// Export for use in other files
if (typeof module !== 'undefined' && module.exports) {
  module.exports = USER_PROFILE_SCHEMA;
}
