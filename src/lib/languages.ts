export const LANGUAGES = ['English', 'Telugu', 'Hindi'] as const;
export type Language = (typeof LANGUAGES)[number];

export const toLanguage = (value: unknown): Language =>
  LANGUAGES.find((language) => language === value) ?? 'English';
