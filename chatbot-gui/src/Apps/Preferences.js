import { createContext, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const Preferences = createContext({ t: en => en, language: 'en' });
export const usePreferences = () => useContext(Preferences);

function usePreference(name, allowed, fallback) {
  const key = 'ownchat.' + name;
  const [value, setValue] = useState(() => {
    try {
      const saved = localStorage.getItem(key);
      if (allowed.includes(saved)) return saved;
    } catch {
      // Some browsers disallow storage. Keep the selection for this session.
    }
    return fallback;
  });
  return [value, next => {
    setValue(next);
    try { localStorage.setItem(key, next); } catch { /* session only */ }
  }];
}

export default function SiteFrame({ children }) {
  const [choice, setChoice] = usePreference('language', ['en', 'zh-TW'], null);
  const [theme, setTheme] = usePreference('theme', ['light', 'dark', 'system'], 'system');
  const [system, setSystem] = useState(() =>
    window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!media) return;
    const update = () => setSystem(media.matches ? 'dark' : 'light');
    update();
    media.addEventListener?.('change', update);
    return () => media.removeEventListener?.('change', update);
  }, []);
  const [siteLanguage, setSiteLanguage] = useState(null);
  const browser = /^zh\b/i.test(navigator.language) ? 'zh-TW' : 'en';
  const language = choice || siteLanguage || browser;
  const t = (en, zh) => language === 'zh-TW' ? zh : en;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return <Preferences.Provider value={{ t, language, setSiteLanguage }}>
    <div className="ownchat-shell" data-theme={theme} data-appearance={theme === 'system' ? system : theme}>
      <header className="ownchat-brand">
        <Link to="/">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path fill="currentColor" d="M16 2C8 2 2 7.4 2 15c0 4 1.9 7.5 5.3 10l-1.2 5 7-2.3 2.9.3c8 0 14-5.4 14-13S24 2 16 2Z"/>
            <path fill="var(--canvas)" d="M16 6c1.4 6.3 2.7 7.6 9 9-6.3 1.4-7.6 2.7-9 9-1.4-6.3-2.7-7.6-9-9 6.3-1.4 7.6-2.7 9-9Z"/>
          </svg>
          OwnChat
        </Link>
        <div className="site-preferences">
          <label>
            <svg width="18" height="18" viewBox="0 0 20 20" stroke="currentColor" strokeWidth="1.4" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="8"/><ellipse cx="10" cy="10" rx="3.7" ry="8"/><path d="M2 10h16"/>
            </svg>
            <select aria-label={t('Language', '語言')} value={language} onChange={e => setChoice(e.target.value)}>
              <option value="en">English</option>
              <option value="zh-TW">繁體中文</option>
            </select>
          </label>
          <label>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.4"/>
              <path d="M10 2a8 8 0 0 1 0 16Z" fill="currentColor"/>
            </svg>
            <select aria-label={t('Appearance', '外觀')} value={theme} onChange={e => setTheme(e.target.value)}>
              <option value="system">{t('System', '跟隨系統')}</option>
              <option value="light">{t('Light', '淺色')}</option>
              <option value="dark">{t('Dark', '深色')}</option>
            </select>
          </label>
        </div>
      </header>
      <main>{children}</main>
    </div>
  </Preferences.Provider>;
}
