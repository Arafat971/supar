// Lightweight i18n: English is the identity mapping (keys ARE the English
// strings), Arabic looks keys up in the AR dictionary. Language persists in
// localStorage and drives <html lang> + <html dir> for full RTL layout.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AR } from './locales/ar';

export type Lang = 'en' | 'ar';

interface LangContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
  dir: 'ltr' | 'rtl';
}

const LangContext = createContext<LangContextValue | null>(null);
const STORAGE_KEY = 'nft_lang';

function readLang(): Lang {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readLang);
  const dir: 'ltr' | 'rtl' = lang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* private mode — language still applies for this session */
    }
  }, []);

  const t = useCallback((key: string) => (lang === 'ar' ? AR[key] ?? key : key), [lang]);

  const value = useMemo(() => ({ lang, setLang, t, dir }), [lang, setLang, t, dir]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang(): LangContextValue {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside LangProvider');
  return ctx;
}
