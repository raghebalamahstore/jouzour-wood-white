import { createContext, useContext } from 'react';
import { address, Language } from '../shared/shop';
import { Text, texts } from './text';

export const LanguageContext = createContext<Language>('ar');

export function usePage(): { language: Language; t: Text; to: (path: string) => string } {
  const language = useContext(LanguageContext);
  return { language, t: texts[language], to: (path) => address(language, path) };
}
