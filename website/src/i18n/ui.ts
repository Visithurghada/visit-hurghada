import {
  languageConfig,
  defaultLanguage,
} from './config.ts';

export const languages = {
  en: languageConfig.en.nativeName,
  de: languageConfig.de.nativeName,
} as const;

export const defaultLang = defaultLanguage;

export const ui = {
  en: {
    'nav.home': 'Home',
    'nav.activities': 'Things to Do',
    'nav.tours': 'Tours & Excursions',
    'nav.hotels': 'Hotels & Resorts',
    'nav.transfers': 'Airport Transfers',
    'nav.diving': 'Diving & Snorkelling',
    'nav.guide': 'Travel Guide',
    'nav.contact': 'Contact',
    'nav.bookings': 'My Bookings',
    'hero.title': 'Discover Hurghada',
    'hero.subtitle': 'Your gateway to unforgettable Red Sea experiences.',
    'hero.search': 'What would you like to experience?',
    'hero.button': 'Explore Hurghada',
    'common.book': 'Book Now',
    'common.from': 'From',
    'common.explore': 'Explore More',
  },
  de: {
    'nav.home': 'Startseite',
    'nav.activities': 'Aktivitäten',
    'nav.tours': 'Touren & Ausflüge',
    'nav.hotels': 'Hotels & Resorts',
    'nav.transfers': 'Flughafentransfer',
    'nav.diving': 'Tauchen & Schnorcheln',
    'nav.guide': 'Reiseführer',
    'nav.contact': 'Kontakt',
    'nav.bookings': 'Meine Buchungen',
    'hero.title': 'Entdecke Hurghada',
    'hero.subtitle': 'Dein Tor zu unvergesslichen Erlebnissen am Roten Meer.',
    'hero.search': 'Was möchtest du erleben?',
    'hero.button': 'Hurghada entdecken',
    'common.book': 'Jetzt buchen',
    'common.from': 'Ab',
    'common.explore': 'Mehr entdecken',
  },
} as const;
