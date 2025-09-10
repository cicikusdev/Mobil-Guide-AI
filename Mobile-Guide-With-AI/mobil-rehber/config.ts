// Configuration file for the app
export const CONFIG = {
  // Backend Configuration
  BACKEND_URL: 'http://10.250.103.239:8000',
  API_ENDPOINT: '/analyze',
  
  // Camera Settings
  CAMERA_QUALITY: 0.8,
  FRAME_INTERVAL: 1500, // 1.5 saniyede bir analiz (daha dinamik)
  CAMERA_RATIO: '16:9',
  
  // AI Analysis Settings
  CONFIDENCE_THRESHOLD: 0.75, // Daha yüksek güven eşiği
  MAX_OBJECTS: 8, // Daha az nesne (performans için)
  
  // TTS Settings
  TTS_LANGUAGE: 'tr-TR',
  TTS_RATE: 0.5,
  TTS_PITCH: 1.0,
  
  // Network Settings
  REQUEST_TIMEOUT: 10000,
  MAX_RETRIES: 3,
};

// Helper function to get full API URL
export const getApiUrl = (endpoint: string = CONFIG.API_ENDPOINT) => {
  return `${CONFIG.BACKEND_URL}${endpoint}`;
};
