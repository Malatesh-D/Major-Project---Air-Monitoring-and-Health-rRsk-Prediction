"""
Personalized Health Advisories Service.
Provides reviewed, precautionary environmental health guidance based on official CPCB and WHO guidelines.
Supports English, Hindi, and Kannada.
"""
from typing import Dict, List, Any
from backend.app.schemas.health import HealthAdvisoryOut, AdvisoryItem


ADVISORIES_DATA: Dict[str, Dict[str, Dict[str, Any]]] = {
    "en": {
        "Good": {
            "headline": "Clean & Healthy Air",
            "description": "Air quality is considered satisfactory, and air pollution poses little or no risk.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="Ideal conditions for outdoor sports, walking, and leisure activities.", precaution_level="low"),
                AdvisoryItem(category="indoor", recommendation="Natural ventilation and open windows are recommended to circulate fresh air.", precaution_level="low"),
                AdvisoryItem(category="exercise", recommendation="Perfect for morning runs and high-intensity aerobic exercise.", precaution_level="low")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="No special precautions needed for sensitive groups today.", precaution_level="low")
            ]
        },
        "Satisfactory": {
            "headline": "Acceptable Air Quality",
            "description": "Air quality is acceptable. Minor discomfort may be felt by unusually sensitive individuals.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="Normal outdoor activities can be enjoyed safely.", precaution_level="low"),
                AdvisoryItem(category="exercise", recommendation="Outdoor workouts and activities are safe for the general public.", precaution_level="low")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="Individuals with hyper-sensitive respiratory symptoms should monitor for mild cough.", precaution_level="moderate")
            ]
        },
        "Moderate": {
            "headline": "Moderate Pollution Notice",
            "description": "May cause breathing discomfort to people with lung disease, asthma, and heart conditions.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="Consider reducing strenuous prolonged outdoor activities if feeling fatigued.", precaution_level="moderate"),
                AdvisoryItem(category="exercise", recommendation="Schedule intensive runs during morning hours before peak traffic rises.", precaution_level="moderate")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="Children and elderly individuals should take frequent breaks during outdoor play.", precaution_level="high"),
                AdvisoryItem(category="sensitive", recommendation="Individuals with asthma should keep relief inhalers accessible.", precaution_level="high")
            ]
        },
        "Poor": {
            "headline": "Unhealthy Air Warning",
            "description": "Breathing discomfort to most people on prolonged exposure. Significantly affects sensitive groups.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="Avoid prolonged heavy exertion outdoors. Consider wearing a certified N95 mask near heavy traffic.", precaution_level="high"),
                AdvisoryItem(category="indoor", recommendation="Keep windows closed during peak traffic hours (8-11 AM, 6-9 PM). Use HEPA air purifiers if available.", precaution_level="high"),
                AdvisoryItem(category="exercise", recommendation="Move intense cardiovascular workouts indoors.", precaution_level="high")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="Children, seniors, and heart/lung patients should strictly restrict outdoor physical exertion.", precaution_level="extreme"),
                AdvisoryItem(category="sensitive", recommendation="Consult your doctor if you experience chest tightness, wheezing, or unusual fatigue.", precaution_level="extreme")
            ]
        },
        "Very Poor": {
            "headline": "Very Poor Air Quality Alert",
            "description": "Respiratory illness on prolonged exposure. Pronounced effect on people with existing cardiovascular and lung conditions.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="Strictly minimize outdoor exposure. Wear an N95/FFP2 respirator when leaving home.", precaution_level="extreme"),
                AdvisoryItem(category="indoor", recommendation="Run indoor air filtration on high. Seal gaps in doors and windows.", precaution_level="extreme"),
                AdvisoryItem(category="exercise", recommendation="Avoid all outdoor athletic activities.", precaution_level="extreme")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="High-risk individuals, asthmatic patients, and pregnant women should remain indoors in filtered environments.", precaution_level="extreme")
            ]
        },
        "Severe": {
            "headline": "Severe Environmental Hazard",
            "description": "Affects healthy people and seriously impacts those with existing medical conditions. Public health emergency level.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="Stay strictly indoors. Avoid all unnecessary outdoor transit.", precaution_level="extreme"),
                AdvisoryItem(category="indoor", recommendation="Operate air cleaners continuously. Wet mop floors instead of dry sweeping.", precaution_level="extreme"),
                AdvisoryItem(category="exercise", recommendation="Strictly prohibit all outdoor physical exertion.", precaution_level="extreme")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="Vulnerable populations must seek immediate medical assistance if experiencing shortness of breath.", precaution_level="extreme")
            ]
        }
    },
    "hi": {
        "Good": {
            "headline": "स्वच्छ एवं शुद्ध वायु",
            "description": "वायु गुणवत्ता अच्छी है और स्वास्थ्य के लिए कोई जोखिम नहीं है।",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="बाहरी खेलों, टहलने और भ्रमण के लिए आदर्श स्थिति।", precaution_level="low"),
                AdvisoryItem(category="indoor", recommendation="घर में ताजी हवा के लिए खिड़कियां खुली रख सकते हैं।", precaution_level="low")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="संवेदनशील समूहों के लिए किसी विशेष सावधानी की आवश्यकता नहीं है।", precaution_level="low")
            ]
        },
        "Satisfactory": {
            "headline": "संतोषजनक वायु गुणवत्ता",
            "description": "वायु गुणवत्ता स्वीकार्य है। संवेदनशील लोगों को हल्की परेशानी हो सकती है।",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="सामान्य बाहरी गतिविधियों का आनंद लिया जा सकता है।", precaution_level="low")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="अत्यधिक संवेदनशील लोग खाँसी या सांस में परेशानी पर नजर रखें।", precaution_level="moderate")
            ]
        },
        "Moderate": {
            "headline": "मध्यम वायु प्रदूषण सूचना",
            "description": "फेफड़ों के रोग, अस्थमा और हृदय रोग से पीड़ित लोगों को सांस लेने में कठिनाई हो सकती है।",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="थकान महसूस होने पर लंबे समय तक बाहर भारी श्रम से बचें।", precaution_level="moderate"),
                AdvisoryItem(category="exercise", recommendation="तीव्र व्यायाम सुबह के समय करें जब ट्रैफिक कम हो।", precaution_level="moderate")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="बच्चे और बुजुर्ग बाहर खेलते समय बार-बार आराम करें।", precaution_level="high"),
                AdvisoryItem(category="sensitive", recommendation="अस्थमा रोगी अपना इनहेलर साथ रखें।", precaution_level="high")
            ]
        },
        "Poor": {
            "headline": "खराब वायु गुणवत्ता चेतावनी",
            "description": "लंबे समय तक रहने पर अधिकांश लोगों को सांस लेने में तकलीफ हो सकती है।",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="बाहर भारी श्रम से बचें। व्यस्त ट्रैफिक वाले क्षेत्रों में N95 मास्क पहनें।", precaution_level="high"),
                AdvisoryItem(category="indoor", recommendation="पीक ऑवर्स में खिड़कियां बंद रखें और एयर प्यूरीफायर का उपयोग करें।", precaution_level="high")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="बच्चे, बुजुर्ग और हृदय/सांस रोगी बाहरी गतिविधियों को सीमित करें।", precaution_level="extreme")
            ]
        },
        "Very Poor": {
            "headline": "अत्यंत खराब वायु गुणवत्ता चेतावनी",
            "description": "लंबे समय तक संपर्क में रहने पर श्वसन संबंधी गंभीर बीमारी हो सकती है।",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="बाहर निकलना न्यूनतम करें। बाहर जाने पर N95 रेस्पिरेटर अवश्य पहनें।", precaution_level="extreme"),
                AdvisoryItem(category="exercise", recommendation="बाहरी खेलकूद और दौड़ना पूरी तरह बंद रखें।", precaution_level="extreme")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="संवेदनशील समूह घर के अंदर ही रहें।", precaution_level="extreme")
            ]
        },
        "Severe": {
            "headline": "गंभीर वायु प्रदूषण आपातकाल",
            "description": "स्वस्थ लोगों पर भी प्रतिकूल प्रभाव पड़ता है और पहले से बीमार लोगों पर गंभीर असर होता है।",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="पूरी तरह घर के अंदर रहें। अनावश्यक यात्रा बिल्कुल न करें।", precaution_level="extreme")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="सांस फूलने या सीने में जकड़न होने पर तुरंत डॉक्टर से संपर्क करें।", precaution_level="extreme")
            ]
        }
    },
    "kn": {
        "Good": {
            "headline": "ಸ್ವಚ್ಛ ಮತ್ತು ಆರೋಗ್ಯಕರ ಗಾಳಿ",
            "description": "ಗಾಳಿಯ ಗುಣಮಟ್ಟ ತೃಪ್ತಿಕರವಾಗಿದೆ, ಯಾವುದೇ ಆರೋಗ್ಯದ ಅಪಾಯವಿಲ್ಲ.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="ಹೊರಾಂಗಣ ಕ್ರೀಡೆಗಳು ಮತ್ತು ವಾಯುವಿಹಾರಕ್ಕೆ ಅತ್ಯುತ್ತಮ ವಾತಾವರಣ.", precaution_level="low"),
                AdvisoryItem(category="indoor", recommendation="ಸ್ವಚ್ಛ ಗಾಳಿಗಾಗಿ ಕಿಟಕಿಗಳನ್ನು ತೆರೆದಿಡಬಹುದು.", precaution_level="low")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="ಯಾವುದೇ ವಿಶೇಷ ಮುನ್ನೆಚ್ಚರಿಕೆಯ ಅಗತ್ಯವಿಲ್ಲ.", precaution_level="low")
            ]
        },
        "Satisfactory": {
            "headline": "ತೃಪ್ತಿದಾಯಕ ಗಾಳಿಯ ಗುಣಮಟ್ಟ",
            "description": "ಗಾಳಿಯ ಗುಣಮಟ್ಟ ಸ್ವೀಕಾರಾರ್ಹವಾಗಿದೆ. ಸೂಕ್ಷ್ಮ ವ್ಯಕ್ತಿಗಳಲ್ಲಿ ಸಣ್ಣ ಅಸ್ವಸ್ಥತೆ ಇರಬಹುದು.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="ಸಾಮಾನ್ಯ ಹೊರಾಂಗಣ ಚಟುವಟಿಕೆಗಳನ್ನು ಮುಂದುವರಿಸಬಹುದು.", precaution_level="low")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="ಉಸಿರಾಟದ ತೊಂದರೆ ಇರುವವರು ನಿಗಾವಹಿಸಿ.", precaution_level="moderate")
            ]
        },
        "Moderate": {
            "headline": "ಮಧ್ಯಮ ಮಟ್ಟದ ಮಾಲಿನ್ಯ ಸೂಚನೆ",
            "description": "ಶ್ವಾಸಕೋಶ, ಆಸ್ತಮಾ ಮತ್ತು ಹೃದಯ ಸಂಬಂಧಿ ಕಾಯಿಲೆ ಇರುವವರಿಗೆ ಉಸಿರಾಟದ ತೊಂದರೆ ಉಂಟಾಗಬಹುದು.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="ದೀರ್ಘಾವಧಿಯ ಕಠಿಣ ಹೊರಾಂಗಣ ವ್ಯಾಯಾಮವನ್ನು ಕಡಿಮೆ ಮಾಡಿ.", precaution_level="moderate")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="ಮಕ್ಕಳು ಮತ್ತು ಹಿರಿಯರು ಹೊರಗೆ ವಿಶ್ರಾಂತಿ ತೆಗೆದುಕೊಳ್ಳುತ್ತಾ ಆಡಬೇಕು.", precaution_level="high"),
                AdvisoryItem(category="sensitive", recommendation="ಆಸ್ತಮಾ ರೋಗಿಗಳು ಇನ್ಹೇಲರ್ ಜೊತೆಗಿಟ್ಟುಕೊಳ್ಳಿ.", precaution_level="high")
            ]
        },
        "Poor": {
            "headline": "ಅನಾರೋಗ್ಯಕರ ಗಾಳಿಯ ಎಚ್ಚರಿಕೆ",
            "description": "ಹೆಚ್ಚು ಸಮಯ ಹೊರಗಿದ್ದರೆ ಹೆಚ್ಚಿನ ಜನರಿಗೆ ಉಸಿರಾಟದ ತೊಂದರೆ ಉಂಟಾಗಬಹುದು.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="ಹೊರಾಂಗಣ ಶ್ರಮವನ್ನು ತಪ್ಪಿಸಿ. ಹೊರಗೆ ಹೋಗುವಾಗ N95 ಮಾಸ್ಕ್ ಧರಿಸಿ.", precaution_level="high"),
                AdvisoryItem(category="indoor", recommendation="ಟ್ರಾಫಿಕ್ ಸಮಯದಲ್ಲಿ ಕಿಟಕಿಗಳನ್ನು ಮುಚ್ಚಿಡಿ.", precaution_level="high")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="ಮಕ್ಕಳು ಮತ್ತು ಹಿರಿಯರು ಹೊರಗೆ ಹೋಗುವುದನ್ನು ತಪ್ಪಿಸಿ.", precaution_level="extreme")
            ]
        },
        "Very Poor": {
            "headline": "ಅತ್ಯಂತ ಕಳಪೆ ಗಾಳಿಯ ಗುಣಮಟ್ಟ",
            "description": "ದೀರ್ಘಕಾಲದ ಮಾನ್ಯತೆಯಿಂದ ಗಂಭೀರ ಉಸಿರಾಟದ ಕಾಯಿಲೆಗಳು ಉಂಟಾಗಬಹುದು.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="ಹೊರಹೋಗುವುದನ್ನು ಕಡ್ಡಾಯವಾಗಿ ಕಡಿಮೆ ಮಾಡಿ. N95 ಮಾಸ್ಕ್ ಧರಿಸಿ.", precaution_level="extreme")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="ಸೂಕ್ಷ್ಮ ವ್ಯಕ್ತಿಗಳು ಒಳಾಂಗಣದಲ್ಲೇ ಇರಿ.", precaution_level="extreme")
            ]
        },
        "Severe": {
            "headline": "ತೀವ್ರ ಮಾಲಿನ್ಯ ತುರ್ತು ಪರಿಸ್ಥಿತಿ",
            "description": "ಆರೋಗ್ಯವಂತ ಜನರಿಗೂ ತೀವ್ರ ಪರಿಣಾಮ ಬೀರುತ್ತದೆ. ಸಾರ್ವಜನಿಕ ಆರೋಗ್ಯ ತುರ್ತುಸ್ಥಿತಿ.",
            "general": [
                AdvisoryItem(category="outdoor", recommendation="ಸಂಪೂರ್ಣವಾಗಿ ಮನೆಯಲ್ಲೇ ಇರಿ. ಅನಗತ್ಯ ಪ್ರಯಾಣ ತಪ್ಪಿಸಿ.", precaution_level="extreme")
            ],
            "sensitive": [
                AdvisoryItem(category="sensitive", recommendation="ಉಸಿರಾಟದ ತೊಂದರೆ ಕಂಡುಬಂದರೆ ತಕ್ಷಣ ವೈದ್ಯರನ್ನು ಸಂಪರ್ಕಿಸಿ.", precaution_level="extreme")
            ]
        }
    }
}


def get_health_advisory(
    aqi: float,
    aqi_category: str,
    prominent_pollutant: str = "PM2.5",
    language: str = "en",
    sensitive_group: str = "general"
) -> HealthAdvisoryOut:
    """Generates official reviewed health advisory matching category, language, and sensitive group."""
    lang = language.lower() if language.lower() in ADVISORIES_DATA else "en"
    cat_data = ADVISORIES_DATA[lang].get(aqi_category, ADVISORIES_DATA["en"]["Moderate"])

    precautions: List[AdvisoryItem] = list(cat_data.get("general", []))
    if sensitive_group != "none" and sensitive_group != "general":
        precautions.extend(cat_data.get("sensitive", []))

    return HealthAdvisoryOut(
        aqi=aqi,
        aqi_category=aqi_category,
        primary_pollutant=prominent_pollutant,
        language=lang,
        target_group=sensitive_group,
        headline=cat_data["headline"],
        description=cat_data["description"],
        actionable_precautions=precautions,
        official_reference="CPCB National Air Quality Index (NAQI) Health Criteria"
    )

