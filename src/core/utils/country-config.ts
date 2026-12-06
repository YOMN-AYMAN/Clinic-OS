import { AppLanguage, CountryCode } from '../enums';

export interface CountryLocaleConfig {
  code: CountryCode;
  name: string;
  nameAr: string;
  phoneCode: string;
  currency: string;
  defaultLanguage: AppLanguage;
  timezone: string;
}

export const COUNTRY_CONFIGS: Record<CountryCode, CountryLocaleConfig> = {
  [CountryCode.MA]: {
    code: CountryCode.MA,
    name: 'Morocco',
    nameAr: 'المغرب',
    phoneCode: '+212',
    currency: 'MAD',
    defaultLanguage: AppLanguage.FR,
    timezone: 'Africa/Casablanca',
  },
  [CountryCode.EG]: {
    code: CountryCode.EG,
    name: 'Egypt',
    nameAr: 'مصر',
    phoneCode: '+20',
    currency: 'EGP',
    defaultLanguage: AppLanguage.FR,
    timezone: 'Africa/Cairo',
  },
  [CountryCode.SA]: {
    code: CountryCode.SA,
    name: 'Saudi Arabia',
    nameAr: 'السعودية',
    phoneCode: '+966',
    currency: 'SAR',
    defaultLanguage: AppLanguage.AR,
    timezone: 'Asia/Riyadh',
  },
  [CountryCode.AE]: {
    code: CountryCode.AE,
    name: 'United Arab Emirates',
    nameAr: 'الإمارات',
    phoneCode: '+971',
    currency: 'AED',
    defaultLanguage: AppLanguage.AR,
    timezone: 'Asia/Dubai',
  },
  [CountryCode.TN]: {
    code: CountryCode.TN,
    name: 'Tunisia',
    nameAr: 'تونس',
    phoneCode: '+216',
    currency: 'TND',
    defaultLanguage: AppLanguage.FR,
    timezone: 'Africa/Tunis',
  },
  [CountryCode.DZ]: {
    code: CountryCode.DZ,
    name: 'Algeria',
    nameAr: 'الجزائر',
    phoneCode: '+213',
    currency: 'DZD',
    defaultLanguage: AppLanguage.FR,
    timezone: 'Africa/Algiers',
  },
  [CountryCode.FR]: {
    code: CountryCode.FR,
    name: 'France',
    nameAr: 'فرنسا',
    phoneCode: '+33',
    currency: 'EUR',
    defaultLanguage: AppLanguage.FR,
    timezone: 'Europe/Paris',
  },
};

const COUNTRY_ALIASES: Record<string, CountryCode> = {
  ma: CountryCode.MA,
  morocco: CountryCode.MA,
  maroc: CountryCode.MA,
  المغرب: CountryCode.MA,
  eg: CountryCode.EG,
  egypt: CountryCode.EG,
  egypte: CountryCode.EG,
  مصر: CountryCode.EG,
  sa: CountryCode.SA,
  ksa: CountryCode.SA,
  السعودية: CountryCode.SA,
  ae: CountryCode.AE,
  uae: CountryCode.AE,
  الإمارات: CountryCode.AE,
  tn: CountryCode.TN,
  tunisia: CountryCode.TN,
  تونس: CountryCode.TN,
  dz: CountryCode.DZ,
  algeria: CountryCode.DZ,
  الجزائر: CountryCode.DZ,
  fr: CountryCode.FR,
  france: CountryCode.FR,
  فرنسا: CountryCode.FR,
};

const KNOWN_PHONE_CODES = Object.values(COUNTRY_CONFIGS)
  .map((c) => c.phoneCode)
  .sort((a, b) => b.length - a.length);

export function resolveCountryCode(country?: string): CountryCode {
  if (!country) {
    return CountryCode.MA;
  }
  const normalized = country.trim().toLowerCase();
  return COUNTRY_ALIASES[normalized] ?? CountryCode.MA;
}

export function resolveCountrySettings(input?: {
  country?: string;
  language?: AppLanguage;
  currency?: string;
  phoneCode?: string;
  timezone?: string;
}) {
  const code = resolveCountryCode(input?.country);
  const base = COUNTRY_CONFIGS[code];

  const rawPhoneCode = input?.phoneCode?.trim();
  const phoneCode = rawPhoneCode
    ? rawPhoneCode.startsWith('+')
      ? rawPhoneCode
      : `+${rawPhoneCode.replace(/^0+/, '')}`
    : base.phoneCode;

  return {
    country: code,
    language: input?.language ?? base.defaultLanguage ?? AppLanguage.FR,
    currency: input?.currency?.trim().toUpperCase() || base.currency,
    phoneCode,
    timezone: input?.timezone?.trim() || base.timezone,
  };
}

/**
 * Formats a phone number with the appropriate international country code,
 * avoiding duplicate prefixes or accidentally prepending the wrong country code
 * when an explicit international prefix is already provided.
 */
export function normalizePhoneNumber(
  rawPhone: string,
  defaultPhoneCode = '+212',
): string {
  const cleaned = rawPhone.replace(/[\s\-().]/g, '').trim();
  if (!cleaned) {
    return cleaned;
  }

  const normalizedDefaultCode = defaultPhoneCode.startsWith('+')
    ? defaultPhoneCode
    : `+${defaultPhoneCode.replace(/^0+/, '')}`;

  let phone = cleaned.startsWith('00') ? `+${cleaned.slice(2)}` : cleaned;

  if (phone.startsWith('+')) {
    for (const code of KNOWN_PHONE_CODES) {
      if (phone.startsWith(code)) {
        const rest = phone.slice(code.length);
        // Strip redundant local trunk leading zero after country code (e.g. +21206... -> +2126...)
        if (rest.startsWith('0') && rest.length > 1) {
          return `${code}${rest.replace(/^0+/, '')}`;
        }
        return phone;
      }
    }
    return phone;
  }

  const defaultCodeDigits = normalizedDefaultCode.slice(1);
  if (
    phone.startsWith(defaultCodeDigits) &&
    phone.length >= defaultCodeDigits.length + 8
  ) {
    const rest = phone.slice(defaultCodeDigits.length).replace(/^0+/, '');
    return `${normalizedDefaultCode}${rest}`;
  }

  for (const code of KNOWN_PHONE_CODES) {
    const digits = code.slice(1);
    if (phone.startsWith(digits) && phone.length >= digits.length + 8) {
      const rest = phone.slice(digits.length).replace(/^0+/, '');
      return `${code}${rest}`;
    }
  }

  // Local national number starting with 0 (e.g. 0612345678 -> +212612345678, 01012345678 -> +201012345678)
  if (phone.startsWith('0')) {
    phone = phone.replace(/^0+/, '');
  }

  return `${normalizedDefaultCode}${phone}`;
}
