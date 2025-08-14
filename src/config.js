// Frontend configuration
const config = {
    // Supabase Configuration
    supabase: {
      url: import.meta.env.VITE_SUPABASE_URL || 'https://ozelvbfdrdjpjoahotcr.supabase.co',
      anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96ZWx2YmZkcmRqcGpvYWhvdGNyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQ4MzE1ODgsImV4cCI6MjA3MDQwNzU4OH0.xOry1g0UMvOXsUqoAxoPf-kXi9Myi7u5vTNgTCK676o'
    },
    
    // Gemini AI Configuration
    gemini: {
      apiKey: import.meta.env.VITE_GEMINI_API_KEY || '',
      model: import.meta.env.VITE_GEMINI_MODEL || 'gemini-1.5-flash',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models'
    },
    
    // TinyMCE Configuration
    tinymce: {
      apiKey: import.meta.env.VITE_TINYMCE_API_KEY || 'fx3jbj41mlipnlw5qpjt0eiphun2b7w3nlsv385l35e1snu3',
      // You can add more TinyMCE-specific config here
      plugins: [
        'advlist', 'autolink', 'lists', 'link', 'image', 'charmap', 'preview',
        'anchor', 'searchreplace', 'visualblocks', 'code', 'fullscreen',
        'insertdatetime', 'media', 'table', 'code', 'help', 'wordcount',
        'emoticons', 'codesample'
      ]
    },
    
    // App Configuration
    app: {
      name: 'Trading Journal',
      version: '1.0.0',
    },
    
    // Feature Flags
    features: {
      enableDebugMode: import.meta.env.VITE_DEBUG_MODE === 'true',
      enableAnalytics: import.meta.env.VITE_ENABLE_ANALYTICS === 'true',
      enableGeminiAI: import.meta.env.VITE_ENABLE_GEMINI_AI === 'true',
    }
  };
  
  export default config;