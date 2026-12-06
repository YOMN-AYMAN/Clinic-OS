import { AppLanguage, CountryCode } from '../enums';
import { normalizePhoneNumber, resolveCountrySettings } from './country-config';

describe('country-config', () => {
  it('defaults to Morocco, French language, MAD currency, and +212 code', () => {
    const settings = resolveCountrySettings();
    expect(settings).toEqual({
      country: CountryCode.MA,
      language: AppLanguage.FR,
      currency: 'MAD',
      phoneCode: '+212',
      timezone: 'Africa/Casablanca',
    });
  });

  it('resolves Egypt locale settings and preserves French default unless overridden', () => {
    const egyptDefault = resolveCountrySettings({ country: 'مصر' });
    expect(egyptDefault.country).toBe(CountryCode.EG);
    expect(egyptDefault.currency).toBe('EGP');
    expect(egyptDefault.phoneCode).toBe('+20');
    expect(egyptDefault.language).toBe(AppLanguage.FR);

    const egyptArabic = resolveCountrySettings({
      country: 'EG',
      language: AppLanguage.AR,
    });
    expect(egyptArabic.language).toBe(AppLanguage.AR);
  });

  it('normalizes local numbers with the clinic phoneCode without duplicating or corrupting explicit international prefixes', () => {
    expect(normalizePhoneNumber('0612345678', '+212')).toBe('+212612345678');
    expect(normalizePhoneNumber('01012345678', '+20')).toBe('+201012345678');
    expect(normalizePhoneNumber('+212 06 12 34 56 78', '+212')).toBe(
      '+212612345678',
    );
    expect(normalizePhoneNumber('00201012345678', '+212')).toBe(
      '+201012345678',
    );
    expect(normalizePhoneNumber('+201012345678', '+212')).toBe('+201012345678');
  });
});
