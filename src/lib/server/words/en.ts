/**
 * Curated English common-word list for hangman play.
 *
 * Criteria:
 *  - 4–10 letters
 *  - lowercase ASCII letters only (no hyphens, apostrophes, accents)
 *  - commonly known vocabulary, nothing obscure or potentially offensive
 */
export const ENGLISH_WORDS: readonly string[] = [
	'about', 'above', 'actor', 'adult', 'after', 'again', 'agent', 'alarm', 'album', 'alert',
	'alien', 'allow', 'alone', 'along', 'amber', 'angel', 'anger', 'angle', 'angry', 'ankle',
	'apple', 'april', 'arena', 'argue', 'arise', 'armor', 'arrow', 'aside', 'assume', 'attach',
	'avenue', 'awake', 'award', 'aware', 'awful', 'bacon', 'badge', 'bakery', 'balance', 'balcony',
	'ballot', 'banana', 'bandit', 'banner', 'barber', 'barrel', 'basket', 'battle', 'beach', 'beard',
	'beast', 'beauty', 'beaver', 'beetle', 'behave', 'behind', 'belief', 'below', 'bench', 'better',
	'beyond', 'bicycle', 'birthday', 'biscuit', 'bitter', 'blade', 'blank', 'blanket', 'blast', 'bless',
	'blind', 'block', 'blonde', 'bloom', 'blossom', 'board', 'boat', 'bonus', 'border', 'borrow',
	'bottle', 'bottom', 'bounce', 'branch', 'brave', 'bread', 'breath', 'brick', 'bridge', 'bright',
	'bring', 'broken', 'bronze', 'brother', 'brown', 'brush', 'bucket', 'buffalo', 'bullet', 'bundle',
	'burden', 'butter', 'button', 'cabin', 'cable', 'cactus', 'camera', 'candle', 'candy', 'cannon',
	'canoe', 'canvas', 'canyon', 'captain', 'carpet', 'carrot', 'castle', 'cattle', 'cavern', 'center',
	'chair', 'chance', 'chapel', 'charm', 'cheese', 'cherry', 'chess', 'chicken', 'chili', 'chimney',
	'chorus', 'church', 'circle', 'circus', 'clever', 'client', 'cliff', 'climb', 'cloak', 'clock',
	'cloud', 'clover', 'clown', 'coast', 'coffee', 'cotton', 'couch', 'country', 'cousin', 'cowboy',
	'crater', 'creek', 'crime', 'crown', 'crystal', 'cursor', 'dagger', 'daisy', 'dance', 'danger',
	'dawn', 'daylight', 'decide', 'defend', 'desert', 'desk', 'detail', 'diamond', 'dinner', 'dirt',
	'dolphin', 'donkey', 'dragon', 'drama', 'dream', 'dress', 'drift', 'drink', 'driver', 'dusk',
	'eagle', 'early', 'earth', 'easy', 'eclipse', 'edge', 'eight', 'elbow', 'elder', 'elephant',
	'empire', 'energy', 'engine', 'enjoy', 'enter', 'evening', 'event', 'exile', 'expert', 'eyebrow',
	'fabric', 'famous', 'fancy', 'farmer', 'feather', 'fence', 'festival', 'fiction', 'field', 'fight',
	'finger', 'finish', 'flame', 'flash', 'flavor', 'flight', 'floor', 'flower', 'forest', 'fortune',
	'friend', 'frozen', 'future', 'galaxy', 'garden', 'gather', 'ghost', 'giant', 'glitter', 'glory',
	'gold', 'gossip', 'granite', 'grass', 'guitar', 'hammer', 'harbor', 'harvest', 'health', 'heart',
	'helmet', 'heron', 'highway', 'holiday', 'honey', 'horse', 'hunter', 'island', 'jacket', 'jelly',
	'jewel', 'jockey', 'journey', 'jungle', 'kettle', 'kingdom', 'kitchen', 'knight', 'ladder', 'lantern',
	'laser', 'laughter', 'leather', 'legend', 'lemon', 'library', 'lightning', 'lizard', 'lobby', 'locker',
	'lumber', 'magic', 'mammoth', 'marble', 'market', 'meadow', 'melody', 'member', 'memory', 'mercy',
	'meteor', 'midnight', 'mirror', 'monkey', 'monster', 'morning', 'mountain', 'music', 'mustard', 'native',
	'nectar', 'needle', 'nickel', 'noble', 'nomad', 'notebook', 'oasis', 'ocean', 'office', 'onion',
	'orange', 'orchard', 'outlaw', 'owl', 'oyster', 'painter', 'palace', 'panda', 'panic', 'parade',
	'pardon', 'parrot', 'pasture', 'peach', 'pearl', 'pebble', 'pepper', 'perfume', 'piano', 'pickle',
	'pigeon', 'pillow', 'pilot', 'pioneer', 'pirate', 'planet', 'plaza', 'poetry', 'police', 'pony',
	'potato', 'powder', 'prairie', 'price', 'pride', 'prince', 'prison', 'prize', 'puddle', 'puppy',
	'purple', 'puzzle', 'pyramid', 'quiet', 'rabbit', 'raccoon', 'radio', 'rainbow', 'ranger', 'reason',
	'rebel', 'recipe', 'reptile', 'rescue', 'revolver', 'ribbon', 'ridge', 'rifle', 'river', 'rodeo',
	'rope', 'rosemary', 'rugged', 'saddle', 'salad', 'saloon', 'sandal', 'sauce', 'scarf', 'school',
	'science', 'secret', 'sentry', 'sergeant', 'shadow', 'shelter', 'sheriff', 'shield', 'shiny', 'shovel',
	'silver', 'simple', 'sister', 'sketch', 'skull', 'sleep', 'smoke', 'snake', 'soldier', 'soup',
	'speaker', 'spider', 'spirit', 'spring', 'squirrel', 'stable', 'stage', 'stallion', 'statue', 'steam',
	'stone', 'stranger', 'stream', 'street', 'studio', 'sugar', 'summer', 'sunset', 'supper', 'swamp',
	'sword', 'table', 'tavern', 'teacher', 'teapot', 'temple', 'theater', 'thicket', 'thunder', 'tiger',
	'timber', 'tobacco', 'tornado', 'tower', 'train', 'traitor', 'treasure', 'triangle', 'tunnel', 'turtle',
	'umbrella', 'uncle', 'unicorn', 'valley', 'vanilla', 'velvet', 'victory', 'village', 'violin', 'virtue',
	'volcano', 'voyage', 'wagon', 'walnut', 'warden', 'warrior', 'waterfall', 'weather', 'western', 'whisper',
	'window', 'winter', 'wizard', 'wolf', 'woodland', 'workshop', 'wrench', 'yellow', 'zebra', 'zone'
];
