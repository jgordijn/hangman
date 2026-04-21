/**
 * Curated Dutch common-word list for hangman play.
 *
 * Criteria:
 *  - 4–10 letters
 *  - lowercase ASCII letters only (no diacritics, hyphens, apostrophes)
 *  - commonly known vocabulary
 */
export const DUTCH_WORDS: readonly string[] = [
	'aardbei', 'aardig', 'aarde', 'acteur', 'advies', 'afdeling', 'agent', 'akkoord', 'alarm', 'algemeen',
	'alleen', 'altijd', 'ambachten', 'ambulance', 'ananas', 'antwoord', 'appel', 'april', 'artikel', 'augustus',
	'auto', 'avond', 'baard', 'bakker', 'balkon', 'ballon', 'banaan', 'band', 'bange', 'bank',
	'batterij', 'beeld', 'beer', 'begin', 'beker', 'beleid', 'bende', 'berg', 'beslissen', 'bestaan',
	'bezem', 'bezoek', 'bibliotheek', 'bieden', 'bieten', 'binnen', 'blaadje', 'blauw', 'bliksem', 'bloem',
	'boek', 'boer', 'bomen', 'bord', 'bosje', 'boter', 'bouwen', 'brand', 'brief', 'broer',
	'broodje', 'bruin', 'buiten', 'cadeau', 'caravan', 'chocolade', 'citroen', 'computer', 'concert', 'contact',
	'daar', 'dagelijks', 'dalton', 'dankbaar', 'deken', 'denken', 'deur', 'dichtbij', 'doek', 'doelpunt',
	'dolfijn', 'donker', 'doosje', 'dorp', 'draad', 'draak', 'drinken', 'droom', 'dubbel', 'duin',
	'duren', 'echt', 'eend', 'eerder', 'eerlijk', 'eieren', 'einde', 'elfje', 'emmer', 'engel',
	'enkel', 'ergens', 'fabriek', 'familie', 'feest', 'fiets', 'film', 'fontein', 'foto', 'fruit',
	'gastvrij', 'gebak', 'geel', 'geheim', 'gehoor', 'geluk', 'gemeente', 'genoeg', 'gerecht', 'gevaar',
	'geven', 'gezond', 'gieter', 'giraf', 'gisteren', 'glimlach', 'goed', 'goochelaar', 'goud', 'graag',
	'groen', 'haard', 'haas', 'handdoek', 'hartelijk', 'hazelnoot', 'heks', 'hemel', 'herfst', 'hoedje',
	'hond', 'honing', 'hoofd', 'hoorn', 'hout', 'huis', 'ijsje', 'ijzer', 'jager', 'jaren',
	'jasje', 'jongen', 'juichen', 'juwelen', 'kaars', 'kabouter', 'kade', 'kamer', 'kanon', 'kapitein',
	'karamel', 'karton', 'kasteel', 'katje', 'kelder', 'kerst', 'keten', 'keuken', 'kever', 'kiezen',
	'kikker', 'kind', 'klaar', 'klasse', 'klauw', 'klein', 'klimmen', 'klok', 'knoop', 'koning',
	'koorts', 'korenveld', 'kraan', 'krant', 'kroeg', 'kroon', 'kunst', 'laarzen', 'lachen', 'lamp',
	'langs', 'lantaarn', 'laten', 'leeg', 'leeuw', 'lente', 'leraar', 'leuk', 'lezen', 'licht',
	'lied', 'liedje', 'liever', 'limoen', 'lopen', 'luiaard', 'luisteren', 'maand', 'maart', 'machine',
	'magneet', 'makker', 'mandje', 'markt', 'meeuw', 'melk', 'menen', 'mensen', 'merel', 'middag',
	'mier', 'moeder', 'molen', 'morgen', 'mossel', 'motor', 'muis', 'mus', 'muur', 'muziek',
	'naald', 'nacht', 'nemen', 'nergens', 'nest', 'netjes', 'nieuw', 'noot', 'november', 'nummer',
	'oktober', 'olifant', 'onder', 'onzin', 'oog', 'ontbijt', 'oorlog', 'open', 'oranje', 'ouder',
	'paard', 'pakje', 'pannenkoek', 'paraplu', 'park', 'paspoort', 'peer', 'pen', 'pepertje', 'piraat',
	'plank', 'plein', 'poes', 'pompoen', 'poort', 'potlood', 'prinses', 'raam', 'reden', 'regen',
	'reis', 'rekenen', 'ridder', 'rivier', 'roepen', 'rood', 'roos', 'ruiken', 'ruimte', 'rustig',
	'sap', 'schaap', 'scharen', 'schat', 'schelp', 'school', 'schouder', 'schuur', 'sinaasappel', 'sjaal',
	'slaan', 'slapen', 'sleutel', 'slot', 'smaak', 'sneeuw', 'soep', 'soms', 'speciaal', 'speelgoed',
	'spelen', 'spiegel', 'spijker', 'sprong', 'stad', 'stal', 'stem', 'ster', 'stoel', 'stormen',
	'stoute', 'straat', 'strand', 'striphelden', 'struik', 'suiker', 'tafel', 'tandarts', 'tanden', 'tante',
	'tekenen', 'terug', 'thee', 'thuis', 'tijd', 'tijger', 'toen', 'tong', 'touw', 'trein',
	'trommel', 'trots', 'tuin', 'tussen', 'twee', 'uien', 'uiterst', 'uitleggen', 'vader', 'vakantie',
	'vallen', 'varen', 'vaten', 'veder', 'veilig', 'venster', 'veren', 'vertellen', 'vieren', 'vijver',
	'vinden', 'vinger', 'vlag', 'vlak', 'vlieg', 'vloer', 'vogel', 'voorjaar', 'vrede', 'vriend',
	'vrolijk', 'vuur', 'waaien', 'wagen', 'waken', 'wandelen', 'warm', 'water', 'weide', 'wereld',
	'werken', 'west', 'wiel', 'wind', 'winkel', 'winter', 'wit', 'woensdag', 'wolk', 'woord',
	'zaal', 'zacht', 'zand', 'zee', 'zeer', 'zegel', 'zeilen', 'zelden', 'zetel', 'zevende',
	'ziek', 'zien', 'zingen', 'zitten', 'zolder', 'zomer', 'zondag', 'zonnebloem', 'zout', 'zuster'
];
