// Service catalog with typical prices by region. Prices change: update them here.
// Regions: ua = Ukraine, us = United States, eu = Euro area.
// Plan price per region:
//   number             -> amount in the region's usual billing currency (us/ua: USD, eu: EUR)
//   [amount, currency] -> explicit currency ('UAH' | 'USD' | 'EUR')
//   null               -> available, price unknown (user enters it)
//   false              -> not available in this region
//   missing            -> derived from the US price: ua = US price + 20% VAT if the service has `vat`, otherwise the US price; eu = same number in EUR
// Ukraine sources (2026): YouTube Premium (thepage.ua, fakty.com.ua), Netflix (vikna.tv), Spotify (engage.org.ua), Apple Music (hi-tech.ua),
// iCloud+ (mezha.ua), Sweet.tv L (nfront.org.ua), Megogo Sport (moyo.ua). AI services: US price + 20% VAT (estimate).
// share: N = plan can be split between up to N people (family / duo plans). Services without it hide 'Split with friends'.
// Plan flags: base (plan name is not added to the service name), def (default plan: true, or a region code like 'ua'), per (months, default 1), tag ('student'), trial (free trial days).
window.CATALOG = {
  updated: 'December 2026',
  regions: {
    ua: { name: 'Ukraine', cur: 'UAH' },
    us: { name: 'United States', cur: 'USD' },
    eu: { name: 'Europe', cur: 'EUR' }
  },
  categories: [
    { id: 'ai', name: 'AI', services: [
      { name: 'ChatGPT', vat: true, plans: [{ n: 'Plus', us: 20, def: true }, { n: 'Pro', us: 200 }] },
      { name: 'Claude', vat: true, plans: [{ n: 'Pro', us: 20, def: true }, { n: 'Pro', us: 200, per: 12 }, { n: 'Max 5x', us: 100 }, { n: 'Max 20x', us: 200 }] },
      { name: 'Gemini', vat: true, plans: [{ n: 'AI Plus', us: false, eu: false, ua: [224.99, 'UAH'] }, { n: 'AI Pro', us: 19.99, ua: 19.99, def: true, trial: 30, share: 6 }, { n: 'AI Ultra', us: 249.99, ua: 249.99 }] },
      { name: 'Perplexity', vat: true, plans: [{ n: 'Pro', us: 20, def: true }, { n: 'Max', us: 200 }] },
      { name: 'Midjourney', vat: true, plans: [{ n: 'Basic', us: 10, def: true }, { n: 'Standard', us: 30 }, { n: 'Pro', us: 60 }] }
    ] },
    { id: 'streaming', name: 'Streaming', services: [
      { name: 'Netflix', plans: [
        { n: 'Basic', us: false, eu: false, ua: [4.99, 'EUR'] },
        { n: 'Standard with ads', us: 7.99, eu: 5.99, ua: false },
        { n: 'Standard', us: 17.99, eu: 13.99, ua: [7.49, 'EUR'], def: true },
        { n: 'Premium', us: 24.99, eu: 19.99, ua: [9.99, 'EUR'], share: 4 }] },
      { name: 'YouTube Premium', plans: [
        { n: 'Individual', base: true, def: true, us: 15.99, eu: 12.99, ua: [179, 'UAH'] },
        { n: 'Family', us: 26.99, eu: 25.99, ua: [299, 'UAH'], share: 6 },
        { n: 'Student', tag: 'student', us: 8.99, eu: 7.49, ua: [109, 'UAH'] },
        { n: 'Lite', trial: 30, us: 7.99, eu: 6.99, ua: [99, 'UAH'] }] },
      { name: 'Disney+', plans: [{ n: 'Standard with ads', us: 9.99, eu: 5.99, ua: false }, { n: 'Premium', us: 18.99, eu: 13.99, ua: false, def: true }] },
      { name: 'HBO Max', plans: [{ n: 'Basic with ads', us: 10.99, eu: 5.99, ua: false }, { n: 'Standard', us: 18.49, eu: 9.99, ua: [7.99, 'EUR'], def: true }, { n: 'Premium', us: 22.99, eu: 13.99, ua: [9.99, 'EUR'] }] },
      { name: 'Prime Video', plans: [{ n: 'Monthly', base: true, def: true, us: 8.99, eu: 5.99, ua: null }] },
      { name: 'Megogo', plans: [{ n: 'Maximum', def: true, us: false, eu: false, ua: [449, 'UAH'] }, { n: 'Sport', us: false, eu: false, ua: [349, 'UAH'] }, { n: 'Other plan', base: true, us: false, eu: false, ua: null }] },
      { name: 'Sweet.tv', plans: [{ n: 'L', def: true, us: false, eu: false, ua: [299, 'UAH'] }, { n: 'Other plan', base: true, us: false, eu: false, ua: null }] }
    ] },
    { id: 'music', name: 'Music', services: [
      { name: 'Spotify', plans: [
        { n: 'Individual', base: true, def: true, trial: 30, us: 12.99, eu: 11.99, ua: 4.99 },
        { n: 'Student', tag: 'student', us: 6.99, eu: 5.99, ua: 2.49 },
        { n: 'Duo', us: 16.99, eu: 16.99, ua: 6.49, share: 2 },
        { n: 'Family', us: 19.99, eu: 19.99, ua: 7.99, share: 6 }] },
      { name: 'Apple Music', plans: [
        { n: 'Individual', base: true, def: true, trial: 30, us: 10.99, eu: 10.99, ua: 4.99 },
        { n: 'Student', tag: 'student', us: 5.99, eu: 5.99, ua: 2.99 },
        { n: 'Family', us: 16.99, eu: 16.99, ua: 7.99, share: 6 }] },
      { name: 'YouTube Music', plans: [{ n: 'Individual', base: true, def: true, us: 10.99, eu: 10.99, ua: null }, { n: 'Student', tag: 'student', us: 5.49, eu: 5.49, ua: null }] },
      { name: 'Deezer', plans: [{ n: 'Premium', base: true, def: true, us: 11.99, eu: 11.99, ua: null }, { n: 'Student', tag: 'student', us: 5.99, eu: 5.99, ua: null }] },
      { name: 'Tidal', plans: [{ n: 'Individual', base: true, def: true, us: 10.99, eu: 10.99, ua: null }, { n: 'Student', tag: 'student', us: 5.49, eu: 5.49, ua: null }] }
    ] },
    { id: 'communities', name: 'Communities', services: [
      { name: 'Telegram channel', custom: true, noshare: true, hint: 'paid channel, chat or bot' },
      { name: 'Telegram Premium', plans: [{ n: 'Monthly', base: true, def: true, us: 4.99 }, { n: 'Yearly', base: true, us: 35.99, per: 12 }] },
      { name: 'Discord server', custom: true, noshare: true, hint: 'paid server role or club' },
      { name: 'Discord Nitro', plans: [{ n: 'Basic', us: 2.99 }, { n: 'Nitro', base: true, def: true, us: 9.99 }, { n: 'Nitro', base: true, us: 99.99, per: 12 }] },
      { name: 'Patreon', custom: true, noshare: true, hint: 'support a creator' },
      { name: 'YouTube membership', custom: true, noshare: true, hint: 'channel membership' }
    ] },
    { id: 'cloud', name: 'Cloud & apps', services: [
      { name: 'iCloud+', plans: [{ n: '50GB', us: 0.99, def: true }, { n: '200GB', us: 2.99, share: 6 }, { n: '2TB', us: 9.99, share: 6 }] },
      { name: 'Google One', plans: [{ n: '100GB', us: 1.99, def: true, share: 6 }, { n: '2TB', us: 9.99, share: 6 }] },
      { name: 'Microsoft 365', plans: [{ n: 'Basic', us: 1.99, ua: null }, { n: 'Personal', us: 9.99, ua: null, def: true }, { n: 'Family', us: 12.99, ua: false, share: 6 }, { n: 'Family', us: 129.99, eu: 129, ua: [3399, 'UAH'], per: 12, def: 'ua', share: 6 }] },
      { name: 'Dropbox', plans: [{ n: 'Plus', us: 11.99, def: true }] },
      { name: 'Notion', vat: true, plans: [{ n: 'Plus', us: 10, def: true }] }
    ] },
    { id: 'gaming', name: 'Gaming', services: [
      // Ukraine: only PC Game Pass is sold officially in hryvnia; console plans are bought via other regions
      { name: 'Xbox Game Pass', plans: [{ n: 'PC', us: 16.49, eu: 14.99, ua: [230, 'UAH'], def: 'ua' }, { n: 'Essential', us: 9.99, ua: null }, { n: 'Premium', us: 14.99, ua: null }, { n: 'Ultimate', us: 29.99, ua: null, def: true }] },
      { name: 'PlayStation Plus', plans: [{ n: 'Essential', us: 9.99, ua: null, def: true }, { n: 'Extra', us: 14.99, ua: null }, { n: 'Premium', us: 17.99, ua: null }] },
      { name: 'Nintendo Switch Online', plans: [{ n: 'Individual', base: true, def: true, us: 19.99, ua: false, per: 12 }, { n: 'Expansion Pack', us: 49.99, ua: false, per: 12 }, { n: 'Family', us: 34.99, ua: false, per: 12, share: 8 }] },
      { name: 'Apple Arcade', plans: [{ n: 'Monthly', base: true, def: true, us: 6.99, ua: null, trial: 30 }] },
      { name: 'EA Play', plans: [{ n: 'Standard', base: true, def: true, us: 5.99, ua: [129, 'UAH'] }, { n: 'Pro', us: 16.99, ua: null }] }
    ] },
    { id: 'learning', name: 'Learning & health', services: [
      { name: 'Duolingo', plans: [{ n: 'Super', us: 12.99, ua: null, def: true, trial: 14 }, { n: 'Super', us: 59.99, ua: null, per: 12 }, { n: 'Max', us: 29.99, ua: null }, { n: 'Family', us: 119.99, ua: null, per: 12, share: 6 }] },
      { name: 'Headspace', plans: [{ n: 'Monthly', base: true, def: true, us: 12.99, trial: 7 }, { n: 'Yearly', base: true, us: 69.99, per: 12 }] },
      { name: 'Strava', plans: [{ n: 'Monthly', base: true, def: true, us: 11.99, trial: 30 }, { n: 'Yearly', base: true, us: 79.99, per: 12 }] },
      { name: 'Calm', plans: [{ n: 'Yearly', base: true, def: true, us: 69.99, per: 12, trial: 7 }] },
      { name: 'Coursera Plus', plans: [{ n: 'Monthly', base: true, def: true, us: 59 }, { n: 'Yearly', base: true, us: 399, per: 12 }] }
    ] }
  ]
};
