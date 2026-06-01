'use strict';

const WORD_LISTS = {
  en: [
    'SHERIFF', 'SALOON', 'OUTLAW', 'COWBOY', 'RANGER', 
    'REVOLVER', 'WANTED', 'WHISKEY', 'DESERT', 'SADDLE', 
    'GALLOWS', 'CACTUS', 'DEPUTY', 'FRONTIER', 'PISTOL', 
    'SPURS', 'RODEO', 'LASSO', 'BARREL', 'CANYON'
  ],
  nl: [
    'SHERIFF', 'SALOON', 'COWBOY', 'REVOLVER', 'GEZOCHT', 
    'WOESTIJN', 'ZADEL', 'GALG', 'CACTUS', 'PISTOOL', 
    'HENGST', 'SPOREN', 'STOFFIG', 'PREMIE', 'HUURMOORDENAAR',
    'GOUDZOEKER', 'BANDIET', 'TAVERNE', 'HUIFKAR', 'POEDER'
  ]
};

function isValidWord(word) {
  if (typeof word !== 'string') return false;
  const clean = word.trim();
  if (clean.length < 3) return false;
  // Must only contain alphabetic letters
  return /^[a-zA-Z]+$/.test(clean);
}

function getRandomWord(language = 'en') {
  const lang = (language === 'nl') ? 'nl' : 'en';
  const list = WORD_LISTS[lang];
  const validList = list.filter(isValidWord);
  
  if (validList.length === 0) {
    return 'HANGMAN'; // safe fallback
  }
  
  const randomIndex = Math.floor(Math.random() * validList.length);
  return validList[randomIndex].toUpperCase();
}

module.exports = {
  WORD_LISTS,
  isValidWord,
  getRandomWord
};
