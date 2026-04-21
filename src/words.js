const { Language } = require('./models');

const DUTCH_WORDS = [
  'appel', 'huis', 'tafel', 'stoel', 'boek', 'school', 'fiets', 'auto', 'zomer', 'winter',
  'lente', 'herfst', 'vriend', 'vrouw', 'man', 'kind', 'hond', 'kat', 'paard', 'vogel',
  'vis', 'boom', 'bloem', 'gras', 'water', 'vuur', 'lucht', 'aarde', 'zon', 'maan',
  'ster', 'wolk', 'regen', 'sneeuw', 'wind', 'berg', 'rivier', 'zee', 'strand', 'stad',
  'dorp', 'weg', 'brug', 'deur', 'raam', 'dak', 'muur', 'keuken', 'slaapkamer', 'tuin',
  'kleur', 'rood', 'blauw', 'groen', 'geel', 'wit', 'zwart', 'bruin', 'oranje', 'paars',
  'muziek', 'lied', 'dans', 'spel', 'sport', 'voetbal', 'tennis', 'zwemmen', 'lopen', 'springen',
  'eten', 'drinken', 'brood', 'kaas', 'melk', 'koffie', 'thee', 'vlees', 'vis', 'fruit',
  'groente', 'aardbei', 'banaan', 'druif', 'peer', 'sinaasappel', 'tomaat', 'aardappel', 'ui', 'knoflook',
  'tijd', 'uur', 'minuut', 'dag', 'week', 'maand', 'jaar', 'gisteren', 'vandaag', 'morgen',
  'werk', 'baan', 'leraar', 'dokter', 'politie', 'brandweer', 'winkel', 'markt', 'restaurant', 'hotel',
  'reizen', 'trein', 'bus', 'vliegtuig', 'boot', 'kaart', 'paspoort', 'koffer', 'ticket', 'route',
  'geld', 'euro', 'bank', 'wisselen', 'kopen', 'verkopen', 'prijs', 'korting', 'duur', 'goedkoop',
  'gelukkig', 'verdrietig', 'boos', 'bang', 'moe', 'ziek', 'gezond', 'sterk', 'zwak', 'mooi',
  'lelijk', 'groot', 'klein', 'lang', 'kort', 'dik', 'dun', 'jong', 'oud', 'nieuw',
  'warm', 'koud', 'hard', 'zacht', 'schoon', 'vuil', 'open', 'dicht', 'vol', 'leeg',
  'snel', 'langzaam', 'makkelijk', 'moeilijk', 'beter', 'best', 'eerst', 'laatst', 'veel', 'weinig',
  'alle', 'sommige', 'niets', 'iets', 'iedereen', 'iemand', 'nergens', 'ergens', 'altijd', 'nooit',
  'soms', 'vaak', 'misschien', 'zeker', 'waar', 'onwaar', 'juist', 'fout', 'links', 'rechts',
  'boven', 'onder', 'voor', 'achter', 'naast', 'tussen', 'binnen', 'buiten', 'thuis', 'hier',
  'daar', 'overal', 'ver', 'dichtbij', 'hoog', 'laag', 'diep', 'vlak', 'rond', 'vierkant',
];

const ENGLISH_WORDS = [
  'apple', 'house', 'table', 'chair', 'book', 'school', 'bicycle', 'car', 'summer', 'winter',
  'spring', 'autumn', 'friend', 'woman', 'man', 'child', 'dog', 'cat', 'horse', 'bird',
  'fish', 'tree', 'flower', 'grass', 'water', 'fire', 'air', 'earth', 'sun', 'moon',
  'star', 'cloud', 'rain', 'snow', 'wind', 'mountain', 'river', 'sea', 'beach', 'city',
  'village', 'road', 'bridge', 'door', 'window', 'roof', 'wall', 'kitchen', 'bedroom', 'garden',
  'color', 'red', 'blue', 'green', 'yellow', 'white', 'black', 'brown', 'orange', 'purple',
  'music', 'song', 'dance', 'game', 'sport', 'football', 'tennis', 'swimming', 'running', 'jumping',
  'eat', 'drink', 'bread', 'cheese', 'milk', 'coffee', 'tea', 'meat', 'fish', 'fruit',
  'vegetable', 'strawberry', 'banana', 'grape', 'pear', 'orange', 'tomato', 'potato', 'onion', 'garlic',
  'time', 'hour', 'minute', 'day', 'week', 'month', 'year', 'yesterday', 'today', 'tomorrow',
  'work', 'job', 'teacher', 'doctor', 'police', 'firefighter', 'shop', 'market', 'restaurant', 'hotel',
  'travel', 'train', 'bus', 'airplane', 'boat', 'map', 'passport', 'suitcase', 'ticket', 'route',
  'money', 'dollar', 'bank', 'exchange', 'buy', 'sell', 'price', 'discount', 'expensive', 'cheap',
  'happy', 'sad', 'angry', 'afraid', 'tired', 'sick', 'healthy', 'strong', 'weak', 'beautiful',
  'ugly', 'big', 'small', 'tall', 'short', 'thick', 'thin', 'young', 'old', 'new',
  'warm', 'cold', 'hard', 'soft', 'clean', 'dirty', 'open', 'closed', 'full', 'empty',
  'fast', 'slow', 'easy', 'difficult', 'better', 'best', 'first', 'last', 'many', 'few',
  'all', 'some', 'nothing', 'something', 'everyone', 'someone', 'nowhere', 'somewhere', 'always', 'never',
  'sometimes', 'often', 'maybe', 'sure', 'true', 'false', 'correct', 'wrong', 'left', 'right',
  'above', 'below', 'front', 'back', 'next', 'between', 'inside', 'outside', 'home', 'here',
  'there', 'everywhere', 'far', 'near', 'high', 'low', 'deep', 'flat', 'round', 'square',
];

const WORDS = {
  [Language.DUTCH]: DUTCH_WORDS,
  [Language.ENGLISH]: ENGLISH_WORDS,
};

function isValidWord(word) {
  if (!word || typeof word !== 'string') return false;
  const trimmed = word.trim().toLowerCase();
  if (trimmed.length === 0) return false;
  if (trimmed.length < 3 || trimmed.length > 20) return false;
  if (!/^[a-z]+$/.test(trimmed)) return false;
  return true;
}

function getRandomWord(language) {
  const list = WORDS[language];
  if (!list) {
    throw new Error(`No valid words available for language: ${language}`);
  }
  const validWords = list.filter(isValidWord);
  if (validWords.length === 0) {
    throw new Error(`No valid words available for language: ${language}`);
  }
  if (validWords.length === 0) {
    throw new Error(`No valid words available for language: ${language}`);
  }
  const index = Math.floor(Math.random() * validWords.length);
  return validWords[index].toLowerCase();
}

module.exports = {
  DUTCH_WORDS,
  ENGLISH_WORDS,
  getRandomWord,
  isValidWord,
};
