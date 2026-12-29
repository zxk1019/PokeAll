// Lo que sale de cada seccion debajo del titulo en Google y al compartir el enlace. Solo lo usa scripts/pages.mjs: en la web no se descarga.
import type { L } from './data';

export const DESCRIPTIONS: Record<string, Required<L>> = {
  pokedex: {
    zh: '全国图鉴的全部宝可梦，可按世代、属性、名称或种族值筛选和排序，还能查看超级进化和地区形态。',
    en: 'Every Pokémon in the National Pokédex. Filter by generation or type, sort by stats and see Mega Evolutions and regional forms.',
    es: 'Todos los Pokémon de la Pokédex Nacional. Filtra por generación o tipo, ordena por estadísticas y mira las megaevoluciones y formas regionales.',
  },
  data: {
    zh: '查询宝可梦的道具、特性、招式、属性相克和性格，还能查看名称的中英西对照。',
    en: 'Look up Pokémon items, Abilities, moves, type matchups and natures, and translate any name between Chinese, English and Spanish.',
    es: 'Consulta los objetos, habilidades, movimientos, tipos y naturalezas de Pokémon, y traduce cualquier nombre entre chino, inglés y español.',
  },
  items: {
    zh: '宝可梦的全部道具：有什么用、价格是多少、哪些野生宝可梦会携带。精灵球、树果、进化道具、招式学习器等。',
    en: 'Every Pokémon item: what it does, its price and which wild Pokémon hold it. Poké Balls, Berries, evolution items, TMs and more.',
    es: 'Todos los objetos de Pokémon: para qué sirven, cuánto cuestan y qué Pokémon salvajes los llevan. Poké Balls, bayas, objetos evolutivos, MT y más.',
  },
  abilities: {
    zh: '宝可梦的全部特性：游戏内说明、详细效果，以及拥有该特性的宝可梦，包括隐藏特性。',
    en: 'Every Pokémon Ability: its in-game description, how it works in detail and which Pokémon have it, Hidden Abilities included.',
    es: 'Todas las habilidades de Pokémon: qué dice el juego, qué hacen en detalle y qué Pokémon las tienen, también como habilidad oculta.',
  },
  moves: {
    zh: '宝可梦的全部招式：属性、威力、命中、PP 和优先度，以及哪些宝可梦能学会。',
    en: 'Every Pokémon move with its type, power, accuracy, PP and priority, plus the list of Pokémon that can learn it.',
    es: 'Todos los movimientos de Pokémon con su tipo, potencia, precisión, PP y prioridad, y la lista de Pokémon que pueden aprenderlos.',
  },
  types: {
    zh: '宝可梦属性相克表：选择一个或两个属性，查看弱点、抵抗、免疫，以及对哪些属性效果绝佳。',
    en: 'Pokémon type chart: pick one or two types to see their weaknesses, resistances and immunities, and what they hit super effectively.',
    es: 'Tabla de tipos de Pokémon: elige uno o dos tipos y mira sus debilidades, resistencias e inmunidades, y contra qué son muy eficaces.',
  },
  natures: {
    zh: '宝可梦的25种性格：每种会提升和降低哪项能力，以及喜欢和讨厌的口味。',
    en: 'The 25 Pokémon natures: which stat each one raises and lowers, and which flavors it likes and dislikes.',
    es: 'Las 25 naturalezas de Pokémon: qué estadística sube y cuál baja cada una, y qué sabores le gustan y cuáles no.',
  },
  translator: {
    zh: '输入宝可梦、招式、道具或特性的名称，立即查看官方的中文、英文和西班牙文叫法，支持拼音。',
    en: 'Type the name of a Pokémon, move, item or Ability and get its official name in Chinese, English and Spanish. Pinyin works too.',
    es: 'Escribe el nombre de un Pokémon, movimiento, objeto o habilidad y mira su nombre oficial en chino, inglés y español. También vale el pinyin.',
  },
  team: {
    zh: '组建最多6只宝可梦的队伍，查看全队的弱点和打击面，设置道具、招式和努力值，并用链接分享。',
    en: 'Build a team of up to 6 Pokémon, check its weaknesses and coverage, set items, moves and EVs, and share it with a link.',
    es: 'Crea un equipo de hasta 6 Pokémon, mira sus debilidades y su cobertura, elige objetos, movimientos y EV, y compártelo con un enlace.',
  },
  favorites: {
    zh: '你用星星收藏的宝可梦都在这里。不需要账号，保存在你的浏览器中。',
    en: 'The Pokémon you’ve starred, all in one place. No account needed: they’re saved in your browser.',
    es: 'Los Pokémon que has marcado con la estrella, todos juntos. No hace falta cuenta: se guardan en tu navegador.',
  },
  account: {
    zh: '免费注册 PokeAll 账号，让扫描过的宝可梦、卡片、收藏、队伍和连胜纪录同步到所有设备。',
    en: 'Create a free PokeAll account and keep your scanned Pokémon, cards, favorites, teams and streaks on all your devices.',
    es: 'Crea una cuenta gratis en PokeAll y ten tus Pokémon escaneados, cartas, favoritos, equipos y rachas en todos tus aparatos.',
  },
  privacy: {
    zh: 'PokeAll 会保存哪些数据、保存在哪里、用来做什么，以及如何删除。没有付费内容，也没有广告。',
    en: 'What data PokeAll keeps, where, what for and how to delete it. There are no payments and no ads.',
    es: 'Qué datos guarda PokeAll, dónde, para qué y cómo borrarlos. No hay pagos ni anuncios.',
  },
  support: {
    zh: '发现错误、数据有误，或者对 PokeAll 有好点子？在这里给我们留言。',
    en: 'Found a bug or a wrong fact, or have an idea for PokeAll? Send us a message here.',
    es: '¿Has visto un fallo o un dato mal, o tienes una idea para PokeAll? Envíanos un mensaje desde aquí.',
  },
  backup: {
    zh: '把 PokeAll 的收藏、队伍和卡片保存成文件，换手机时可以恢复，不需要账号。',
    en: 'Save your PokeAll favorites, teams and cards to a file and restore them on another phone, with no account.',
    es: 'Guarda tus favoritos, equipos y cartas de PokeAll en un archivo y recupéralos en otro móvil, sin cuenta.',
  },
  tools: {
    zh: '宝可梦实用工具：拍照识别、伤害计算、速度表、种族值比较、体型比较和捕获率计算。',
    en: 'Pokémon tools: photo scanner, damage calculator, speed tiers, stat and size comparison, and catch rate calculator.',
    es: 'Herramientas de Pokémon: escáner por foto, calculadora de daño, tabla de velocidades, comparadores y probabilidad de captura.',
  },
  scan: {
    zh: '给玩偶、手办、卡牌或游戏画面拍张照，看看是哪只宝可梦。照片只在你的设备上分析，不会上传。',
    en: 'Take a photo of a plush, figure, card or game screen and find out which Pokémon it is. The photo never leaves your device.',
    es: 'Haz una foto a un peluche, una figura, una carta o la pantalla del juego y descubre qué Pokémon es. La foto no sale de tu dispositivo.',
  },
  calc: {
    zh: '按《宝可梦 朱／紫》的规则计算招式伤害，支持道具、特性、太晶属性、天气、场地和能力变化。',
    en: 'Pokémon damage calculator with Scarlet and Violet rules: items, Abilities, Tera Types, weather, terrain and stat changes.',
    es: 'Calculadora de daño de Pokémon con las reglas de Escarlata y Púrpura: objetos, habilidades, teratipos, clima, campos y cambios de estadísticas.',
  },
  speed: {
    zh: '宝可梦速度表：查看每只宝可梦的最低、无努力值和最高速度，看看你的宝可梦能先于谁出手。',
    en: 'Pokémon speed tiers: minimum, uninvested and maximum Speed for each Pokémon, and which ones yours outspeeds.',
    es: 'Tabla de velocidades de Pokémon: la mínima, sin EV y la máxima de cada uno, y a cuáles gana el tuyo.',
  },
  compare: {
    zh: '最多同时比较4只宝可梦的种族值、属性和特性，一眼看出谁的各项能力最高。',
    en: 'Compare the stats, types and Abilities of up to 4 Pokémon side by side and see which one is best at each.',
    es: 'Compara las estadísticas, los tipos y las habilidades de hasta 4 Pokémon y mira cuál gana en cada una.',
  },
  size: {
    zh: '输入你的身高，看看宝可梦按真实比例站在你身边有多大，最多可选5只。',
    en: 'Enter your height and see how big up to 5 Pokémon would be standing next to you, drawn to scale.',
    es: 'Pon tu altura y mira a escala cómo de grandes serían hasta 5 Pokémon a tu lado.',
  },
  catch: {
    zh: '按《朱／紫》的规则计算宝可梦的捕获率：根据剩余 HP、异常状态、等级和回合，看看该用哪种球。',
    en: 'Catch rate calculator with Scarlet and Violet rules: see which Ball to use for its HP, status, level and turn.',
    es: 'Calcula la probabilidad de capturar un Pokémon en Escarlata y Púrpura y qué Ball te conviene según sus PS, estado, nivel y turno.',
  },
  games: {
    zh: '免费的宝可梦小游戏：每日神秘宝可梦、每日九宫格、猜剪影、猜叫声和每日卡包。',
    en: 'Free Pokémon minigames: a daily secret Pokémon, a daily grid, silhouettes, cries and a new card pack every day.',
    es: 'Minijuegos de Pokémon gratis: un Pokémon secreto y una cuadrícula cada día, siluetas, gritos y un sobre de cartas diario.',
  },
  pack: {
    zh: '每天免费打开一包宝可梦卡片，获得5张卡，收集进你的卡册。',
    en: 'Open a free Pokémon pack every day: 5 cards that go into your album.',
    es: 'Abre gratis un sobre de Pokémon cada día: trae 5 cartas que se guardan en tu álbum.',
  },
  album: {
    zh: '你从每日卡包里抽到的宝可梦卡片，以及还没收集到的卡片。',
    en: 'The Pokémon cards you’ve pulled from the daily packs, and the ones you still need.',
    es: 'Las cartas de Pokémon que te han tocado en los sobres diarios y las que aún te faltan.',
  },
  daily: {
    zh: '每天猜一只神秘宝可梦：每次猜测都会提示世代、属性、身高、体重和种族值总和是否相符。',
    en: 'Guess the secret Pokémon of the day. Each try gives clues about its generation, types, height, weight and stat total.',
    es: 'Adivina el Pokémon secreto del día. Cada intento te da pistas de su generación, tipos, altura, peso y total de estadísticas.',
  },
  grid: {
    zh: '每日宝可梦九宫格：在每个格子里填入同时符合行和列条件的宝可梦，不能重复。',
    en: 'A new 3×3 Pokémon grid every day: fill each cell with a Pokémon that fits both its row and its column, with no repeats.',
    es: 'Cada día, una cuadrícula de Pokémon de 3×3: pon en cada casilla uno que cumpla lo de su fila y su columna, sin repetir.',
  },
  quiz: {
    zh: '我是谁？根据剪影猜宝可梦，可以选择世代、使用提示，用任何语言作答。',
    en: 'Who’s that Pokémon? Guess it from its silhouette, choose the generations and answer in any language.',
    es: '¿Quién es ese Pokémon? Adivínalo por su silueta, elige las generaciones y responde en cualquier idioma.',
  },
  cry: {
    zh: '听宝可梦的叫声，猜猜是哪一只，看看你能连对多少次。',
    en: 'Listen to a Pokémon’s cry, guess who it belongs to and see how long a streak you can get.',
    es: 'Escucha el grito de un Pokémon, adivina de quién es y mira cuántos aciertas seguidos.',
  },
  'higher-lower': {
    zh: '两只宝可梦，谁的攻击、速度或体重更高？选出答案，挑战最长连胜。',
    en: 'Two Pokémon: which has more Attack, Speed or weight? Pick one and go for your longest streak.',
    es: 'Dos Pokémon: ¿cuál tiene más ataque, velocidad o peso? Elige y consigue la racha más larga.',
  },
  'type-quiz': {
    zh: '宝可梦属性相克测验：判断攻击是效果绝佳、效果不好还是没有效果。',
    en: 'Pokémon type matchup quiz: is the attack super effective, not very effective or does it have no effect?',
    es: 'Test de tipos de Pokémon: ¿el ataque es muy eficaz, poco eficaz o no le afecta?',
  },
  top10: {
    zh: '不断二选一，排出你最喜欢的10只宝可梦。',
    en: 'Choose between two Pokémon again and again until you have your personal top 10.',
    es: 'Elige entre dos Pokémon, una y otra vez, hasta tener tu top 10 de favoritos.',
  },
};
