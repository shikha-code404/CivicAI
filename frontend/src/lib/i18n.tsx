import React, { createContext, useContext, useState } from "react";

export type Locale = "en" | "hi" | "mr";

const translations: Record<Locale, Record<string, string>> = {
  en: {
    appName: "CivicAI",
    tagline: "Smart Grievance Redressal",
    navDashboard: "Citizen Dashboard",
    navReport: "Report Issue",
    navTrack: "Track Status",
    navHistory: "My Complaints",
    navMap: "Issue Map",
    navOfficer: "Officer Queue",
    navAnalytics: "Admin Analytics",
    demoBadge: "Demo Mode Active",
    notifications: "Notifications",
    markAllRead: "Mark all read",
    noNotifications: "You're all caught up.",
  },
  hi: {
    appName: "CivicAI",
    tagline: "स्मार्ट नागरिक शिकायत निवारण",
    navDashboard: "नागरिक डैशबोर्ड",
    navReport: "शिकायत दर्ज करें",
    navTrack: "स्थिति ट्रैक करें",
    navHistory: "मेरी शिकायतें",
    navMap: "समस्या मानचित्र",
    navOfficer: "अधिकारी कतार",
    navAnalytics: "प्रशासन विश्लेषण",
    demoBadge: "डेमो मोड सक्रिय",
    notifications: "सूचनाएं",
    markAllRead: "सभी को पढ़ा हुआ चिह्नित करें",
    noNotifications: "कोई नई सूचना नहीं है।",
  },
  mr: {
    appName: "CivicAI",
    tagline: "स्मार्ट नागरी तक्रार निवारण",
    navDashboard: "नागरी डॅशबोर्ड",
    navReport: "तक्रार नोंदवा",
    navTrack: "स्थिती तपासा",
    navHistory: "माझ्या तक्रारी",
    navMap: "समस्या नकाशा",
    navOfficer: "अधिकारी रांग",
    navAnalytics: "प्रशासन विश्लेषण",
    demoBadge: "डेमो मोड सक्रिय",
    notifications: "सूचना",
    markAllRead: "सर्व वाचलेले चिन्हांकित करा",
    noNotifications: "कोणतीही नवीन सूचना नाही.",
  },
};

interface I18nContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  locale: "en",
  setLocale: () => {},
  t: (key) => key,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("en");
  const t = (key: string) => translations[locale][key] ?? translations.en[key] ?? key;
  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
