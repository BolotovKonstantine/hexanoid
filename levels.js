// Блоки, камни, страны и карты уровней. Всё, что касается содержания игры, правится здесь.

// W O C G R B M Y K N: обычные блоки, S: сталь (несколько ударов), X: золото (не бьётся)
const BRICKS = {
  W: { color: '#f7efdc', pts: 50 },
  O: { color: '#ff8a1f', pts: 60 },
  C: { color: '#5cc8ee', pts: 70 },
  G: { color: '#4fc47a', pts: 80 },
  R: { color: '#e8402c', pts: 90 },
  B: { color: '#3f6fe0', pts: 100 },
  M: { color: '#f0709f', pts: 110 },
  Y: { color: '#ffd02e', pts: 120 },
  K: { color: '#4a5160', pts: 70 },
  N: { color: '#b8713c', pts: 60 },
  S: { model: 'steel', color: '#b9c6d2', pts: 50 },
  X: { model: 'gold', color: '#ffc24a', pts: 0 },
};

/* Страны. stones: три характерных камня, от частого к редкому
   (cut: модель огранки, glow: собственное свечение, k: караты за камень).
   foes: летающие противники, модели foe_<страна>1 и 2; tile: форма плитки поля.
   scale: лад, в котором звучат блоки, в полутонах.
   Карта уровня: левая половина с серединой (7 знаков, правая отражается) или все 13. */
const COUNTRIES = [
  { id: 'egypt', name: 'Египет', table: '#f2b13a', floor: '#1b5f8c', pipe: '#f0b040', scale: [0, 1, 4, 5, 7, 8, 11],
    foes: ['Крылатый скарабей', 'Фараон'], tile: 'square',
    stones: [
      { name: 'Бирюза', cut: 'cab', color: '#2ec4c0', glow: '#063836', k: 1 },
      { name: 'Сердолик', cut: 'oval', color: '#e2502a', glow: '#3c0c02', k: 2 },
      { name: 'Перидот', cut: 'step', color: '#a8d82c', glow: '#253803', k: 4 } ],
    relics: ['Скарабей', 'Анх', 'Картуш'],
    levels: [
      { name: 'Пирамида', map: ['......Y', '.....YY', '.....YO', '....YYO', '....YOY', '...YYOY', '...YOYY', '..YYOYY', '..YOYYO', '.YYOYYY', 'NNNNNNN'] },
      { name: 'Ключ жизни', map: ['....YYY', '...YY..', '...YY..', '...YY.C', '....YYY', '.....YY', '.CCCCYY', '.CCCCYY', '.....YY', '.....YY', '.....YY', '...SSSS'] },
      { name: 'Священный жук', map: ['.....KK', '..K.KKB', '..K.BBB', '...KBCB', '.KKBBCB', '...BBBS', '.KKBCBS', '..KBCBS', '.K.BBBS', '.K..BBB', '.....YY'] },
    ] },
  { id: 'india', name: 'Индия', table: '#f79256', floor: '#84204e', pipe: '#f2a65a', scale: [0, 2, 4, 6, 7, 9, 11],
    foes: ['Кобра', 'Тигр'], tile: 'rhomb',
    stones: [
      { name: 'Гранат', cut: 'hex', color: '#b3122f', glow: '#33020a', k: 1 },
      { name: 'Сапфир', cut: 'oval', color: '#2a55f0', glow: '#020d4c', k: 2 },
      { name: 'Алмаз', cut: 'round', color: '#e6f8ff', glow: '#2a3c44', k: 4 } ],
    relics: ['Лотос', 'Ваджра', 'Перстень Моголов'],
    levels: [
      { name: 'Лотос', map: ['......M', '...M.MM', '...MMMW', '.M.MMWW', '.MMMWWM', '.MMWWMM', '..MWMMY', '..MMMYY', '...MMMY', '.GG.MMM', '..GGGGG'] },
      { name: 'Мраморный дворец', map: ['......Y', '......W', '.W...WW', '.W..WWW', '.W..WWW', '.W...WW', '.W.WWWW', '.W.WCWW', '.W.WCWC', '.W.WCWC', 'SSSSSSS'] },
      { name: 'Слон', map: ['....RRR', '...KRYR', 'KKKKKRK', 'KMKKKKK', 'KMKKWKK', 'KMKKKKK', 'KKKKKKK', '.KKKKKK', '...WWKK', '...W.KK', '...W.KK', '.....SK'] },
    ] },
  { id: 'china', name: 'Китай', table: '#ee6a52', floor: '#0e5a4b', pipe: '#e9b64a', scale: [0, 2, 4, 7, 9],
    foes: ['Воздушный змей', 'Дракон'], tile: 'round',
    stones: [
      { name: 'Нефрит', cut: 'cab', color: '#3f9b62', glow: '#052412', k: 1 },
      { name: 'Флюорит', cut: 'shard', color: '#9b6be6', glow: '#1c0740', k: 2 },
      { name: 'Киноварь', cut: 'hex', color: '#ff2a1a', glow: '#4c0400', k: 4 } ],
    relics: ['Монета', 'Фонарь', 'Ваза Мин'],
    levels: [
      { name: 'Пагода', map: ['......Y', '....RRR', '...RRRR', '.....YY', '...RRRR', '..RRRRR', '....YYC', '..RRRRR', '.RRRRRR', '...YYYC', '.SSSSSS'] },
      { name: 'Великая стена', map: ['.............', 'N.N.N........', 'NNNNN....N.N.', 'NNKNN....NNNN', 'NNNNNN..NNKNN', 'NNKNNNNNNNNNN', 'NNNNNNNNNNKNN', 'SNNNNNNNNNNNS', 'SGNNGGNNNGGNS', 'GGGGGGGGGGGGG', '.GGG.GGGG.GG.'] },
      { name: 'Дракон', map: ['..G.....G.YY.', '..GG...GG.YRY', '.GGGGGGGG..YY', '.GWKGGKWG....', '.GGGGGGGG.GG.', '..GRRRRG..GGG', '..GWGGWG...GG', '...GGGG...GGG', '..YGG..GGGGG.', '..YYGGGGGGG..', '...YYGGGGG...', 'X...........X'] },
    ] },
  { id: 'japan', name: 'Япония', table: '#f6b7c6', floor: '#39427a', pipe: '#e2574c', scale: [0, 1, 5, 7, 8],
    foes: ['Бумажный журавлик', 'Они'], tile: 'round',
    stones: [
      { name: 'Коралл', cut: 'cab', color: '#f4604e', glow: '#3a0a06', k: 1 },
      { name: 'Жадеит', cut: 'step', color: '#a9e0bb', glow: '#11301c', k: 2 },
      { name: 'Жемчуг Акоя', cut: 'pearl', color: '#fff2ee', glow: '#30201e', k: 4, iri: 1 } ],
    relics: ['Веер', 'Магатама', 'Цуба'],
    levels: [
      { name: 'Тории', map: ['K......', 'KKKKKKK', '.RRRRRR', '...R..R', '...R..R', '.RRRRRR', '...R...', '...R...', '...R...', '...R...', '...R...', '..KK...'] },
      { name: 'Фудзи', map: ['.........RRR.', '.....WW..RRR.', '....WWWW.RRR.', '....WWWW.....', '...BWBWWB....', '...BBBBBB....', '..BBBBBBBB...', '..BBBBBBBB...', '.BBBBBBBBBB..', 'BBBBBBBBBBBB.', 'CWCCWCCWCCWCC', 'WCCWCCWCCWCCW'] },
      { name: 'Сакура', map: ['....MM.', '...MMMM', '...MWMM', '.MM.MMM', 'MMMMMM.', 'MWMMMYY', 'MMMMYYY', '.MM.MYY', '...MMMM', '..MMWMM', '..MMMM.', '...SS..'] },
    ] },
  { id: 'russia', name: 'Россия', table: '#9ccbe8', floor: '#8c2230', pipe: '#e8b84a', scale: [0, 2, 3, 5, 7, 8, 10],
    foes: ['Снегирь', 'Змей Горыныч'], tile: 'square',
    stones: [
      { name: 'Малахит', cut: 'band', color: '#0f9a5e', glow: '#022a16', k: 1 },
      { name: 'Чароит', cut: 'cab', color: '#8b3fc4', glow: '#1c043a', k: 2 },
      { name: 'Александрит', cut: 'round', color: '#23a88e', glow: '#3a0426', k: 4, iri: 1 } ],
    relics: ['Матрёшка', 'Самовар', 'Пасхальное яйцо'],
    levels: [
      { name: 'Купола', map: ['......Y', '..B...Y', '..B..YY', '.BBB.YY', '.BBB.YY', '.WWW..Y', '.WWWWWW', '.WRWWWW', '.WRWWRW', '.WWWWRW', 'RRRRRRR'] },
      { name: 'Матрёшка', map: ['....RRR', '...RRYR', '...RWWW', '...RWBW', '...RWWW', '...RRWR', '..RRYYR', '..RYRRY', '..RYRRY', '..RRYYR', '...RRRR', '...SSSS'] },
      { name: 'Снежинка', map: ['C..C..C', '.C.CC.C', '..CC.CC', 'CCCC..C', '...CC.C', '.C..CCS', 'CCCCCSS', '.C..CCS', '...CC.C', 'CCCC..C', '..CC.CC', '.C.CC.C', 'C..C..C'] },
    ] },
  { id: 'norway', name: 'Норвегия', table: '#8fc0b8', floor: '#273c56', pipe: '#b9c4cc', scale: [0, 2, 3, 5, 7, 9, 10],
    foes: ['Ворон', 'Тролль'], tile: 'hex',
    stones: [
      { name: 'Ларвикит', cut: 'cab', color: '#4a6a8e', glow: '#04142c', k: 1, iri: 1 },
      { name: 'Тулит', cut: 'hex', color: '#e0688c', glow: '#360a18', k: 2 },
      { name: 'Солнечный камень', cut: 'oval', color: '#ff9a3c', glow: '#4a1c02', k: 4 } ],
    relics: ['Молот Тора', 'Щит викинга', 'Рунный камень'],
    levels: [
      { name: 'Драккар', map: ['......N', '..RWRWR', '..RWRWR', '..RWRWR', '..RWRWR', '......N', 'N.....N', 'NN....N', '.NYNYNY', '.NNNNNN', '..NNNNN', 'BBBBBBB'] },
      { name: 'Шлем', map: ['W......', 'WW..SSS', '.WWSSSS', '.WWSSSS', '..WSSYS', '...KKYK', '...KCKY', '...KKKY', '...OO.Y', '...OOOO', '....OOO', '.....OO'] },
      { name: 'Северное сияние', map: ['G...G...G....', 'GG.GGG.GGG..G', 'CGGGCGGGCGGGG', 'CCGCCCGCCCGGC', 'BCCCBCCCBCCCC', '.BCB.BCB.BCB.', '..B...B...B..', '.............', '..W.....W....', '.WWW...WWW..W', 'WWKWW.WWKWWWW', 'KKKKKKKKKKKKK'] },
    ] },
  { id: 'mexico', name: 'Мексика', table: '#f7a23c', floor: '#0c7a74', pipe: '#e8604a', scale: [0, 2, 4, 5, 7, 9, 11],
    foes: ['Колибри', 'Пернатый змей'], tile: 'square',
    stones: [
      { name: 'Обсидиан', cut: 'shard', color: '#23232e', glow: '#08080e', k: 1 },
      { name: 'Янтарь', cut: 'cab', color: '#ffae1a', glow: '#4a2202', k: 2 },
      { name: 'Огненный опал', cut: 'oval', color: '#ff5a1f', glow: '#5c1200', k: 4, iri: 1 } ],
    relics: ['Солнечный диск', 'Сахарный череп', 'Маракас'],
    levels: [
      { name: 'Храм майя', map: ['....RRR', '....RKR', '....RRR', '...YYCC', '...YYCC', '..YYYCC', '..OOOCC', '.OOOOCC', '.YYYYCC', 'YYYYYCC', 'OOOOOCC'] },
      { name: 'Кактус', map: ['.....GG', '.....GG', 'GG...GG', 'GG...GW', 'GG...GG', 'GGG..GG', '.GGGGGW', '..GGGGG', '.....GG', '.....GW', '.....GG', 'NNNNNNN'] },
      { name: 'День мёртвых', map: ['...WWWW', '..WWWMW', '.WWWMYM', '.WWWWMW', '.WKKKWW', '.WKCKWW', '.WKKKWK', '.WWWWKK', '..WWWWW', '...WKWK', '...WKWK', 'X..WWWW'] },
    ] },
  { id: 'brazil', name: 'Бразилия', table: '#8ccb5e', floor: '#174f94', pipe: '#f2c93c', scale: [0, 2, 4, 5, 7, 9, 10],
    foes: ['Ара', 'Паук-птицеед'], tile: 'hex',
    stones: [
      { name: 'Аметист', cut: 'hex', color: '#8a3fe0', glow: '#1a0344', k: 1 },
      { name: 'Топаз империал', cut: 'step', color: '#ff9e3a', glow: '#4c1c04', k: 2 },
      { name: 'Параиба', cut: 'oval', color: '#12e0dc', glow: '#04484a', k: 4 } ],
    relics: ['Карнавальная маска', 'Пандейро', 'Золотой кубок'],
    levels: [
      { name: 'Ромб', map: ['GGGGGGG', 'GGGGGGY', 'GGGGYYY', 'GGYYYBB', 'YYYYBBB', 'YYYBWWW', 'YYYYBBB', 'GGYYYBB', 'GGGGYYY', 'GGGGGGY', 'GGGGGGG'] },
      { name: 'Тукан', map: ['....KKKK.....', '...KKKKKK....', 'OOOKWWKKKK...', 'OOYYWBKKKK...', 'OOYYWWKKKK...', '.OOYYWWKKKK..', '.....WWWKKK..', '.....WWWKKKK.', '......WWKKKK.', '.......RKKKK.', 'NNNNNNNNNNNNN', '........KK...', '.........KK..'] },
      { name: 'Карнавал', map: ['G..Y..M', 'GG.YY.M', '.GG.YMM', '..GGYMM', 'BBBBBBB', 'BMMMBBB', 'BM..MBB', 'BM..MBY', 'BMMMBBY', '.BBBBYY', '..BBB.Y', 'X......'] },
    ] },
  { id: 'tanzania', name: 'Танзания', table: '#e6b06c', floor: '#64301f', pipe: '#d9702e', scale: [0, 3, 5, 7, 10],
    foes: ['Птица-носорог', 'Лев'], tile: 'rhomb',
    stones: [
      { name: 'Рубин', cut: 'hex', color: '#ee1640', glow: '#4a020c', k: 1 },
      { name: 'Цаворит', cut: 'round', color: '#18b850', glow: '#023c14', k: 2 },
      { name: 'Танзанит', cut: 'oval', color: '#5548e8', glow: '#100850', k: 4 } ],
    relics: ['Щит масаи', 'Барабан нгома', 'Маска маконде'],
    levels: [
      { name: 'Килиманджаро', map: ['.............', '.....WWW.....', '....WWWWW....', '...WWBWWWB...', '...BBBBWBB...', '..BBBBBBBBB..', '.BBBBBBBBBBB.', 'BBBBBBBBBBBBB', 'YYYYYYYYYYYYY', 'YGYYGYYGYYGYY', 'OOOOOOOOOOOOO'] },
      { name: 'Жираф', map: ['..Y.Y........', '..YYYY.......', '.YYKYY.......', 'YYYYYN.......', '...YNY.......', '...YYN.......', '...NYY.......', '...YYNYNYY...', '...YNYYYNYY..', '...YYYNYYYNY.', '...YNYYYNYY.Y', '...Y.Y..Y.Y..', '...N.N..N.N..', 'GGGGGGGGGGGGG'] },
      { name: 'Маска', map: ['...RRRR', '..RNNNR', '.RNNWNN', '.RNWNNN', '.NKKKNN', '.NKWKNW', '.NKKKNW', '.NNNNNW', '.NWNNKK', '..NWKRR', '..NNNKK', '...SSNN', '.....SS'] },
    ] },
  { id: 'australia', name: 'Австралия', table: '#ef8f56', floor: '#0d5f80', pipe: '#c9d3da', scale: [0, 2, 3, 7, 9],
    foes: ['Какаду', 'Крокодил'], tile: 'round',
    stones: [
      { name: 'Хризопраз', cut: 'cab', color: '#5fd890', glow: '#0a3c1c', k: 1 },
      { name: 'Розовый бриллиант', cut: 'round', color: '#ff9cc4', glow: '#4a1428', k: 2 },
      { name: 'Чёрный опал', cut: 'oval', color: '#27348c', glow: '#0a4a5c', k: 4, iri: 1 } ],
    relics: ['Бумеранг', 'Черепаха', 'Диджериду'],
    levels: [
      { name: 'Опера', map: ['.......W.....', '......WW.....', '..W..WWW.....', '.WW..WWWW..W.', '.WWWWWWWW.WW.', 'WWWWWWWWWWWW.', 'WWCWWCWWCWWCW', 'NNNNNNNNNNNNN', 'NNNNNNNNNNNNN', 'BBCBBBCBBBCBB', 'CBBBCBBBCBBBC'] },
      { name: 'Кенгуру', map: ['.......N.N...', '.......NNN...', '......NNKNN..', '......NNNNN..', '.....NNN.....', '...NNNNNN....', '..NNNNNNNN...', '..NNNNWN.N...', '..NNNNWW.....', 'N..NNNNN.....', 'NN.NN.NN.....', '.NNN...NNN...', 'OOOOOOOOOOOOO', 'RRSRRRSRRRSRR'] },
      { name: 'Большой риф', map: ['C.OO..C..M..C', '.OWOO.O.MMM.B', 'OKOWOOO..M.BB', '.OWOO.O.B..B.', '..OO...BBB...', '.M......BB..Y', 'MMM..YY....YY', '.M..YYKY.YYY.', '....YYYYYYYY.', 'G.G..YYYY..YY', 'GGG.G.YY.G..Y', '.GMGGG..GGMG.', 'SSSSSSXXSSSSS'] },
    ] },
];

// Плоский список уровней: полная карта, страна и номер внутри страны
const LEVELS = COUNTRIES.flatMap((c, ci) => c.levels.map((l, n) => ({
  name: l.name, country: ci, n,
  map: l.map.map(r => r.length === 7 ? r + [...r.slice(0, 6)].reverse().join('') : r),
})));

// Мастерская. cost: цена каждого уровня в каратах
const UPGRADES = [
  { id: 'width', name: 'Широкий корпус', text: 'Ракетка длиннее на 10% за уровень', cost: [8, 20, 40] },
  { id: 'speed', name: 'Форсаж', text: 'Ракетка быстрее на 12% за уровень', cost: [6, 15, 30] },
  { id: 'magnet', name: 'Магнит', text: 'Притягивает падающие камни и реликвии', cost: [12, 28, 50] },
  { id: 'compass', name: 'Компас', text: 'Блок с реликвией искрит с большего расстояния', cost: [10, 25] },
  { id: 'digger', name: 'Старатель', text: 'На один камень больше в каждом уровне', cost: [15, 30, 50] },
  { id: 'net', name: 'Страховочная сетка', text: 'Ловит упущенный мяч: раз за уровень на каждую ступень', cost: [18, 45] },
  { id: 'life', name: 'Запасная ракетка', text: 'Ещё одна жизнь в начале экспедиции', cost: [20, 50] },
];
