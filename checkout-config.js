// T2202Sheet Local v1.0.0 Free Preview configuration.
// Strictly locked to "free_preview" with checkoutEnabled: false and zero external network calls.
window.T2202SHEET_CHECKOUT_CONFIG = Object.freeze({
  version: '1.0.0',
  launchPhase: 'free_preview',
  productName: 'T2202Sheet Local',
  tagline: '100% Browser-Local CRA T2202 Tuition & Enrolment Certificate (T619 XML) Pre-Flight Validator, Splitter, CSV Batch Builder & Bilingual Vector Reference PDF Workbench',
  domain: 'https://t2202.deepfundai.com',
  supportEmail: 'support@deepfundai.com',
  checkoutEnabled: false,
  freeTier: {
    name: 'Free Preview Access',
    priceUsd: 0,
    description: 'Full browser-local CRA T619 + T2202 XML validation, RZ vs. CPA third-party T619 account audit, empty-tag blocker, O/A/C clean splitting, Form/CSV batch generator, Audit CSV & bilingual French-accent vector Reference PDF unlocked while checkout is paused.',
    allowValidate: true,
    allowSplit: true,
    allowBuilder: true,
    allowCsvExport: true,
    allowPdfExport: true
  },
  plannedPricing: {
    soloLifetime: {
      name: 'Solo School / Registrar License',
      priceUsd: 29,
      billing: 'one_time_lifetime',
      checkoutUrl: '',
      includes: [
        'Unlimited CRA T619 + T2202 XML batches in browser RAM (zero student SIN or tuition upload)',
        'Official CRA XSD structure audit: 15-char RZ account consistency, CPA T619 transmitter tolerance & empty-tag blocking',
        'Strict SIN Luhn Mod-10 (000000000 with warning), 4-session overlap/PT+FT<=12 & BigInt exact-cent Summary reconciliation',
        'O/A/C report-type clean XML splitter, CSV-to-T2202 generator & bilingual EN/FR vector Reference PDF',
        'One-time purchase — 15x-40x less than $495-$2,424/yr commercial Canadian tax-slip suites'
      ]
    },
    institutionLifetime: {
      name: 'Institution & CPA Firm License',
      priceUsd: 59,
      billing: 'one_time_lifetime',
      checkoutUrl: '',
      includes: [
        'Everything in Solo School / Registrar License',
        'Multi-campus & third-party CPA firm T619 transmission workflows across unlimited RZ accounts',
        'Offline workstation mode with one-click Clear RAM memory wipe for shared registrar & accounting desks'
      ]
    },
    competitorAnchorNote:
      'Planned one-time $29 Solo ($59 Institution / CPA Firm) lifetime license vs. $495-$1,095+/yr AvanTax eForms or $2,424 TaxCycle T2202.'
  },
  legalDisclaimer:
    'NOT affiliated with, endorsed by, or certified by the Canada Revenue Agency (CRA). Always validate final XML against the official CRA schema package before submitting via CRA Internet File Transfer (IFT). Reference PDF is a non-official student/audit copy (REFERENCE COPY - NOT AN OFFICIAL CRA FORM). 100% client-side browser RAM (CSP connect-src none, 0 SIN/PII upload).'
});
