export type Language = 'en' | 'hi' | 'kn';

export interface Translations {
  appName: string;
  tagline: string;
  nav: {
    dashboard: string;
    map: string;
    forecast: string;
    notifications: string;
    settings: string;
    admin: string;
  };
  dashboard: {
    liveAirQuality: string;
    currentLocation: string;
    locateMe: string;
    locating: string;
    selectStation: string;
    nearestStation: string;
    distance: string;
    freshness: string;
    dataSource: string;
    officialCPCB: string;
    syntheticDemo: string;
    prominentPollutant: string;
    weatherConditions: string;
    temp: string;
    humidity: string;
    windSpeed: string;
    pressure: string;
    pollutantBreakdown: string;
    safeLimit: string;
    past24Hours: string;
    aiForecast24h: string;
    healthAdvisory: string;
    sensitiveGroupSelector: string;
    groups: {
      general: string;
      children: string;
      elderly: string;
      respiratory: string;
    };
  };
  aqiCategories: {
    good: string;
    satisfactory: string;
    moderate: string;
    poor: string;
    veryPoor: string;
    severe: string;
  };
  forecast: {
    title: string;
    subtitle: string;
    horizon1h: string;
    horizon3h: string;
    horizon6h: string;
    horizon24h: string;
    uncertaintyBand: string;
    modelComparison: string;
    explainabilityTitle: string;
    explainabilitySubtitle: string;
    topFactors: string;
    methodologyNotice: string;
  };
  map: {
    title: string;
    subtitle: string;
    legend: string;
    searchStation: string;
    riskZonesLayer: string;
    timeHorizon: string;
    now: string;
  };
  alerts: {
    title: string;
    unreadCount: string;
    markAllRead: string;
    noAlerts: string;
    severityAll: string;
    severityCritical: string;
    severityDanger: string;
    severityWarning: string;
    thresholdExceeded: string;
    suddenSpike: string;
    forecastAlert: string;
    triggerCheck: string;
  };
  settings: {
    title: string;
    preferences: string;
    thresholdTitle: string;
    thresholdHelp: string;
    languageTitle: string;
    sensitiveProfileTitle: string;
    privacyTitle: string;
    clearData: string;
    dataCleared: string;
    savePreferences: string;
  };
}

export const translations: Record<Language, Translations> = {
  en: {
    appName: "AirGuard AI",
    tagline: "Environmental Intelligence & Predictive Air Health",
    nav: {
      dashboard: "Dashboard",
      map: "Pollution Map",
      forecast: "AI Forecasts",
      notifications: "Alerts",
      settings: "Settings",
      admin: "Admin",
    },
    dashboard: {
      liveAirQuality: "Real-Time Air Quality Index",
      currentLocation: "Your Location Exposure",
      locateMe: "Detect Location",
      locating: "Locating...",
      selectStation: "Select Monitoring Station",
      nearestStation: "Nearest Station",
      distance: "Distance",
      freshness: "Data Freshness",
      dataSource: "Provenance",
      officialCPCB: "Official CPCB / CAAQMS Observation",
      syntheticDemo: "Demonstration Environmental Dataset",
      prominentPollutant: "Prominent Pollutant",
      weatherConditions: "Atmospheric & Weather Conditions",
      temp: "Temperature",
      humidity: "Humidity",
      windSpeed: "Wind Speed",
      pressure: "Atmospheric Pressure",
      pollutantBreakdown: "Pollutant Concentrations (µg/m³)",
      safeLimit: "CPCB 24h Standard Limit",
      past24Hours: "24-Hour Historical Trend",
      aiForecast24h: "24-Hour Multi-Horizon Forecast",
      healthAdvisory: "Personalized Health Advisory",
      sensitiveGroupSelector: "Profile Guidance",
      groups: {
        general: "General Public",
        children: "Children & Infants",
        elderly: "Senior Citizens (65+)",
        respiratory: "Asthma & Respiratory Patients",
      },
    },
    aqiCategories: {
      good: "Good (0 - 50)",
      satisfactory: "Satisfactory (51 - 100)",
      moderate: "Moderate (101 - 200)",
      poor: "Poor (201 - 300)",
      veryPoor: "Very Poor (301 - 400)",
      severe: "Severe (401 - 500)",
    },
    forecast: {
      title: "AI Forecasting & Predictive Intelligence",
      subtitle: "Multi-horizon XGBoost models trained on chronological meteorological and temporal lag features",
      horizon1h: "+1 Hour",
      horizon3h: "+3 Hours",
      horizon6h: "+6 Hours",
      horizon24h: "+24 Hours",
      uncertaintyBand: "95% Prediction Confidence Interval",
      modelComparison: "Held-Out Chronological Evaluation (Test Split)",
      explainabilityTitle: "SHAP Explainability & Factor Attribution",
      explainabilitySubtitle: "Plain-language synthesis of key environmental and diurnal drivers influencing the forecast",
      topFactors: "Primary Contributing Factors",
      methodologyNotice: "Evaluated with strict chronological time splitting to ensure zero forward data leakage.",
    },
    map: {
      title: "Geospatial Pollution Intelligence Map",
      subtitle: "Real-time CAAQMS station observations and regional risk zones across Bengaluru",
      legend: "NAQI Category Breakpoints",
      searchStation: "Search monitoring station...",
      riskZonesLayer: "Show High-Risk Corridors",
      timeHorizon: "Forecast Time Step",
      now: "Current Live",
    },
    alerts: {
      title: "Intelligent Environmental Alerts",
      unreadCount: "Unread Alerts",
      markAllRead: "Mark All as Read",
      noAlerts: "No active environmental warnings in your vicinity.",
      severityAll: "All Severities",
      severityCritical: "Critical",
      severityDanger: "Danger",
      severityWarning: "Warning",
      thresholdExceeded: "Threshold Exceeded",
      suddenSpike: "Sudden Spike Detected",
      forecastAlert: "Predictive Risk Alert",
      triggerCheck: "Evaluate Station Risks",
    },
    settings: {
      title: "Preferences & Privacy Controls",
      preferences: "Alert and Sensitivity Configuration",
      thresholdTitle: "Custom Alert AQI Threshold",
      thresholdHelp: "Receive alerts when air quality exceeds this level (Standard Unhealthy is 150)",
      languageTitle: "Preferred Interface Language",
      sensitiveProfileTitle: "Health Sensitivity Profile",
      privacyTitle: "Privacy & Geolocation Rights",
      clearData: "Reset Local Preferences & Stored Coordinates",
      dataCleared: "All client preferences cleared.",
      savePreferences: "Save Preferences",
    },
  },
  hi: {
    appName: "एयरगार्ड एआई",
    tagline: "पर्यावरणीय बुद्धिमत्ता एवं वायु स्वास्थ्य पूर्वानुमान",
    nav: {
      dashboard: "डैशबोर्ड",
      map: "प्रदूषण मानचित्र",
      forecast: "एआई पूर्वानुमान",
      notifications: "अलर्ट",
      settings: "सेटिंग्स",
      admin: "प्रशासन",
    },
    dashboard: {
      liveAirQuality: "रीयल-टाइम वायु गुणवत्ता सूचकांक (AQI)",
      currentLocation: "आपके स्थान की वायु गुणवत्ता",
      locateMe: "स्थान का पता लगाएं",
      locating: "स्थान खोज रहे हैं...",
      selectStation: "निगरानी स्टेशन चुनें",
      nearestStation: "निकटतम स्टेशन",
      distance: "दूरी",
      freshness: "डेटा ताजगी",
      dataSource: "डेटा स्रोत",
      officialCPCB: "सीपीसीबी आधिकारिक प्रेक्षण",
      syntheticDemo: "प्रदर्शन पर्यावरणीय डेटासेट",
      prominentPollutant: "प्रमुख प्रदूषक",
      weatherConditions: "मौसम एवं वायुमंडलीय स्थिति",
      temp: "तापमान",
      humidity: "आर्द्रता",
      windSpeed: "हवा की गति",
      pressure: "वायुमंडलीय दबाव",
      pollutantBreakdown: "प्रदूषक सांद्रता (µg/m³)",
      safeLimit: "सीपीसीबी 24 घंटे मानक सीमा",
      past24Hours: "पिछले 24 घंटे का रुझान",
      aiForecast24h: "अगले 24 घंटे का एआई पूर्वानुमान",
      healthAdvisory: "व्यक्तिगत स्वास्थ्य परामर्श",
      sensitiveGroupSelector: "प्रोफ़ाइल मार्गदर्शन",
      groups: {
        general: "आम जनता",
        children: "बच्चे एवं शिशु",
        elderly: "वरिष्ठ नागरिक (65+)",
        respiratory: "अस्थमा एवं सांस के रोगी",
      },
    },
    aqiCategories: {
      good: "अच्छा (0 - 50)",
      satisfactory: "संतोषजनक (51 - 100)",
      moderate: "मध्यम (101 - 200)",
      poor: "खराब (201 - 300)",
      veryPoor: "अत्यंत खराब (301 - 400)",
      severe: "गंभीर (401 - 500)",
    },
    forecast: {
      title: "एआई पूर्वानुमान एवं विश्लेषिकी",
      subtitle: "मौसम संबंधी और समय अंतराल विशेषताओं पर प्रशिक्षित मल्टी-हॉराइजन एक्सजीबूस्ट मॉडल",
      horizon1h: "+1 घंटा",
      horizon3h: "+3 घंटे",
      horizon6h: "+6 घंटे",
      horizon24h: "+24 घंटे",
      uncertaintyBand: "95% भविष्यवाणी विश्वसनीयता सीमा",
      modelComparison: "समय-श्रृंखला मूल्यांकन (परीक्षण सेट)",
      explainabilityTitle: "SHAP व्याख्या और कारक विश्लेषण",
      explainabilitySubtitle: "पूर्वानुमान को प्रभावित करने वाले प्रमुख पर्यावरणीय और दैनिक कारकों की सरल व्याख्या",
      topFactors: "प्रमुख योगदानकर्ता कारक",
      methodologyNotice: "डेटा रिसाव रोकने के लिए कालानुक्रमिक विभाजन द्वारा सत्यापित।",
    },
    map: {
      title: "स्थानिक प्रदूषण मानचित्र",
      subtitle: "बेंगलुरु में रीयल-टाइम स्टेशन प्रेक्षण और क्षेत्रीय जोखिम क्षेत्र",
      legend: "राष्ट्रीय एक्यूआई श्रेणियां",
      searchStation: "स्टेशन खोजें...",
      riskZonesLayer: "उच्च जोखिम वाले गलियारे दिखाएं",
      timeHorizon: "पूर्वानुमान समय",
      now: "वर्तमान लाइव",
    },
    alerts: {
      title: "बुद्धिमान पर्यावरणीय अलर्ट",
      unreadCount: "अपठित अलर्ट",
      markAllRead: "सभी को पढ़ा हुआ चिह्नित करें",
      noAlerts: "आपके क्षेत्र में कोई सक्रिय चेतावनी नहीं है।",
      severityAll: "सभी श्रेणियां",
      severityCritical: "गंभीर",
      severityDanger: "खतरनाक",
      severityWarning: "चेतावनी",
      thresholdExceeded: "सीमा पार हो गई",
      suddenSpike: "अचानक वृद्धि पाई गई",
      forecastAlert: "पूर्वानुमान जोखिम चेतावनी",
      triggerCheck: "जोखिम मूल्यांकन चलाएं",
    },
    settings: {
      title: "प्राथमिकताएं एवं गोपनीयता",
      preferences: "अलर्ट और स्वास्थ्य विन्यास",
      thresholdTitle: "कस्टम अलर्ट एक्यूआई सीमा",
      thresholdHelp: "वायु गुणवत्ता इस स्तर से ऊपर जाने पर अलर्ट प्राप्त करें (मानक अस्वस्थ 150 है)",
      languageTitle: "पसंदीदा इंटरफ़ेस भाषा",
      sensitiveProfileTitle: "स्वास्थ्य संवेदनशीलता प्रोफ़ाइल",
      privacyTitle: "गोपनीयता और स्थान सुरक्षा",
      clearData: "स्थानीय डेटा और सहेजा गया स्थान रीसेट करें",
      dataCleared: "सभी प्राथमिकताएं रीसेट कर दी गई हैं।",
      savePreferences: "प्राथमिकताएं सहेजें",
    },
  },
  kn: {
    appName: "ಏರ್‌ಗಾರ್ಡ್ AI",
    tagline: "ಪರಿಸರ ಗುಪ್ತಚರ ಮತ್ತು ಮುನ್ಸೂಚಕ ವಾಯು ಆರೋಗ್ಯ",
    nav: {
      dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
      map: "ಮಾಲಿನ್ಯ ನಕ್ಷೆ",
      forecast: "AI ಮುನ್ಸೂಚನೆ",
      notifications: "ಎಚ್ಚರಿಕೆಗಳು",
      settings: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು",
      admin: "ನಿರ್ವಾಹಕರು",
    },
    dashboard: {
      liveAirQuality: "ನೈಜ-ಸಮಯದ ವಾಯು ಗುಣಮಟ್ಟ ಸೂಚ್ಯಂಕ (AQI)",
      currentLocation: "ನಿಮ್ಮ ಸ್ಥಳದ ವಾಯು ಗುಣಮಟ್ಟ",
      locateMe: "ಸ್ಥಳ ಪತ್ತೆಹಚ್ಚಿ",
      locating: "ಪತ್ತೆಹಚ್ಚಲಾಗುತ್ತಿದೆ...",
      selectStation: "ವೀಕ್ಷಣಾ ಕೇಂದ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
      nearestStation: "ಹತ್ತಿರದ ಕೇಂದ್ರ",
      distance: "ದೂರ",
      freshness: "ಡೇಟಾ ತಾಜಾತನ",
      dataSource: "ಡೇಟಾ ಮೂಲ",
      officialCPCB: "ಅಧಿಕೃತ CPCB ವೀಕ್ಷಣೆ",
      syntheticDemo: "ಡೆಮೊ ಪರಿಸರ ಡೇಟಾಸೆಟ್",
      prominentPollutant: "ಪ್ರಮುಖ ಮಾಲಿನ್ಯಕಾರಕ",
      weatherConditions: "ವಾತಾವರಣ ಮತ್ತು ಹವಾಮಾನ ಸ್ಥಿತಿ",
      temp: "ತಾಪಮಾನ",
      humidity: "ಆರ್ದ್ರತೆ",
      windSpeed: "ಗಾಳಿಯ ವೇಗ",
      pressure: "ವಾತಾವರಣದ ಒತ್ತಡ",
      pollutantBreakdown: "ಮಾಲಿನ್ಯಕಾರಕ ಸಾಂದ್ರತೆ (µg/m³)",
      safeLimit: "CPCB 24 ಗಂಟೆಗಳ ಮಾನದಂಡ",
      past24Hours: "ಕಳೆದ 24 ಗಂಟೆಗಳ ಟ್ರೆಂಡ್",
      aiForecast24h: "ಮುಂದಿನ 24 ಗಂಟೆಗಳ AI ಮುನ್ಸೂಚನೆ",
      healthAdvisory: "ವೈಯಕ್ತಿಕ ಆರೋಗ್ಯ ಸಲಹೆ",
      sensitiveGroupSelector: "ಪ್ರೊಫೈಲ್ ಮಾರ್ಗದರ್ಶನ",
      groups: {
        general: "ಸಾಮಾನ್ಯ ಸಾರ್ವಜನಿಕರು",
        children: "ಮಕ್ಕಳು ಮತ್ತು ಶಿಶುಗಳು",
        elderly: "ಹಿರಿಯ ನಾಗರಿಕರು (65+)",
        respiratory: "ಆಸ್ತಮಾ ಮತ್ತು ಉಸಿರಾಟದ ರೋಗಿಗಳು",
      },
    },
    aqiCategories: {
      good: "ಉತ್ತಮ (0 - 50)",
      satisfactory: "ತೃಪ್ತಿದಾಯಕ (51 - 100)",
      moderate: "ಮಧ್ಯಮ (101 - 200)",
      poor: "ಕಳಪೆ (201 - 300)",
      veryPoor: "ಅತ್ಯಂತ ಕಳಪೆ (301 - 400)",
      severe: "ತೀವ್ರ (401 - 500)",
    },
    forecast: {
      title: "AI ಮುನ್ಸೂಚನೆ ಮತ್ತು ವಿಶ್ಲೇಷಣೆ",
      subtitle: "ಹವಾಮಾನ ಮತ್ತು ಕಾಲಾವಧಿ ವೈಶಿಷ್ಟ್ಯಗಳ ಮೇಲೆ ತರಬೇತಿ ಪಡೆದ XGBoost ಮಾದರಿಗಳು",
      horizon1h: "+1 ಗಂಟೆ",
      horizon3h: "+3 ಗಂಟೆಗಳು",
      horizon6h: "+6 ಗಂಟೆಗಳು",
      horizon24h: "+24 ಗಂಟೆಗಳು",
      uncertaintyBand: "95% ಮುನ್ಸೂಚನೆ ವಿಶ್ವಾಸಾರ್ಹತೆ ಮಿತಿ",
      modelComparison: "ಸಮಯ-ಸರಣಿ ಮಾದರಿ ಮೌಲ್ಯಮಾಪನ",
      explainabilityTitle: "SHAP ವಿವರಣೆ ಮತ್ತು ಕಾರಣ ವಿಶ್ಲೇಷಣೆ",
      explainabilitySubtitle: "ಮುನ್ಸೂಚನೆಯ ಮೇಲೆ ಪ್ರಭಾವ ಬೀರುವ ಪ್ರಮುಖ ಪರಿಸರ ಅಂಶಗಳ ಸರಳ ವಿವರಣೆ",
      topFactors: "ಪ್ರಮುಖ ಕೊಡುಗೆ ಅಂಶಗಳು",
      methodologyNotice: "ಡೇಟಾ ಸೋರಿಕೆಯನ್ನು ತಡೆಗಟ್ಟಲು ಕಟ್ಟುನಿಟ್ಟಾದ ಕಾಲಾನುಕ್ರಮದ ವಿಭಜನೆಯಿಂದ ಮೌಲ್ಯಮಾಪನ ಮಾಡಲಾಗಿದೆ.",
    },
    map: {
      title: "ಸ್ಥಳೀಯ ಮಾಲಿನ್ಯ ನಕ್ಷೆ",
      subtitle: "ಬೆಂಗಳೂರಿನ ನೈಜ-ಸಮಯದ ಕೇಂದ್ರ ವೀಕ್ಷಣೆಗಳು ಮತ್ತು ಪ್ರಾದೇಶಿಕ ಅಪಾಯಕಾರಿ ವಲಯಗಳು",
      legend: "ರಾಷ್ಟ್ರೀಯ AQI ವರ್ಗಗಳು",
      searchStation: "ಕೇಂದ್ರವನ್ನು ಹುಡುಕಿ...",
      riskZonesLayer: "ಅಧಿಕ ಅಪಾಯದ ಕಾರಿಡಾರ್‌ಗಳನ್ನು ತೋರಿಸಿ",
      timeHorizon: "ಮುನ್ಸೂಚನಾ ಸಮಯ",
      now: "ಪ್ರಸ್ತುತ ಲೈವ್",
    },
    alerts: {
      title: "ಬುದ್ಧಿವಂತ ಪರಿಸರ ಎಚ್ಚರಿಕೆಗಳು",
      unreadCount: "ಓದದ ಎಚ್ಚರಿಕೆಗಳು",
      markAllRead: "ಎಲ್ಲವನ್ನೂ ಓದಿದೆ ಎಂದು ಗುರುತಿಸಿ",
      noAlerts: "ನಿಮ್ಮ ಸಮೀಪದಲ್ಲಿ ಯಾವುದೇ ಸಕ್ರಿಯ ಎಚ್ಚರಿಕೆಗಳಿಲ್ಲ.",
      severityAll: "ಎಲ್ಲಾ ತೀವ್ರತೆಗಳು",
      severityCritical: "ತೀವ್ರ ತುರ್ತು",
      severityDanger: "ಅಪಾಯ",
      severityWarning: "ಎಚ್ಚರಿಕೆ",
      thresholdExceeded: "ಮಿತಿ ಮೀರಿದೆ",
      suddenSpike: "ಹಠಾತ್ ಏರಿಕೆ ಪತ್ತೆಯಾಗಿದೆ",
      forecastAlert: "ಮುನ್ಸೂಚನಾ ಅಪಾಯದ ಎಚ್ಚರಿಕೆ",
      triggerCheck: "ಅಪಾಯ ಮೌಲ್ಯಮಾಪನ ಚಲಾಯಿಸಿ",
    },
    settings: {
      title: "ಆದ್ಯತೆಗಳು ಮತ್ತು ಗೌಪ್ಯತೆ",
      preferences: "ಎಚ್ಚರಿಕೆ ಮತ್ತು ಆರೋಗ್ಯ ಸಂರಚನೆ",
      thresholdTitle: "ಕಸ್ಟಮ್ ಎಚ್ಚರಿಕೆ AQI ಮಿತಿ",
      thresholdHelp: "ವಾಯು ಗುಣಮಟ್ಟ ಈ ಮಟ್ಟವನ್ನು ಮೀರಿದಾಗ ಎಚ್ಚರಿಕೆ ಪಡೆಯಿರಿ (ಪ್ರಮಾಣಿತ ಅನಾರೋಗ್ಯಕರ 150)",
      languageTitle: "ಆದ್ಯತೆಯ ಭಾಷೆ",
      sensitiveProfileTitle: "ಆರೋಗ್ಯ ಸೂಕ್ಷ್ಮತೆ ಪ್ರೊಫೈಲ್",
      privacyTitle: "ಗೌಪ್ಯತೆ ಮತ್ತು ಸ್ಥಳ ಹಕ್ಕುಗಳು",
      clearData: "ಸ್ಥಳೀಯ ಆದ್ಯತೆಗಳು ಮತ್ತು ಉಳಿಸಿದ ಸ್ಥಳವನ್ನು ಮರುಹೊಂದಿಸಿ",
      dataCleared: "ಎಲ್ಲಾ ಆದ್ಯತೆಗಳನ್ನು ಮರುಹೊಂದಿಸಲಾಗಿದೆ.",
      savePreferences: "ಆದ್ಯತೆಗಳನ್ನು ಉಳಿಸಿ",
    },
  },
};

