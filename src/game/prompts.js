// Tiers, most common first: Common, Uncommon, Rare, Epic, Mythic.
// "a|b" lists aliases of one answer. Rules for writing prompts: docs/PROMPT_GUIDELINES.md
// Generated prompts (scripts/generate-prompts.mjs) live in src/generated/prompts.json.
import GENERATED from '../generated/prompts.json' with { type: 'json' };
export const TIERS = [
  { name: 'Common', dmg: 10 },
  { name: 'Uncommon', dmg: 30 },
  { name: 'Rare', dmg: 60 },
  { name: 'Epic', dmg: 85 },
  { name: 'Mythic', dmg: 100 },
];

const s = (str) => str.split(',').map((x) => x.trim()).filter(Boolean);

const HANDMADE = [
  { q: 'Name a country that shares a land border with China', tiers: [
    s('india, russia, mongolia, north korea|dprk'),
    s('pakistan, vietnam, nepal, afghanistan'),
    s('kazakhstan, myanmar|burma, laos, bhutan'),
    s('kyrgyzstan'),
    s('tajikistan'),
  ] },
  { q: 'Name an element whose symbol does not start with the first letter of its English name', tiers: [
    s('gold, iron, sodium'),
    s('silver, lead, potassium'),
    s('copper, mercury'),
    s('tin, tungsten'),
    s('antimony'),
  ] },
  { q: 'Name a Pixar feature film', tiers: [
    s('toy story, finding nemo, cars, up, inside out'),
    s('monsters inc, incredibles, ratatouille, wall e|walle, coco, toy story 2, toy story 3, toy story 4'),
    s('a bugs life|bugs life, brave, finding dory, incredibles 2, soul, luca, turning red, elemental, inside out 2, cars 2, toy story 5'),
    s('good dinosaur, cars 3, monsters university'),
    s('onward, lightyear, elio, hoppers'),
  ] },
  { q: 'Name a Beatles song', tiers: [
    s('hey jude, let it be, yesterday, here comes the sun, yellow submarine'),
    s('come together, help, twist and shout, i want to hold your hand, all you need is love, hello goodbye'),
    s('something, blackbird, eleanor rigby, penny lane, strawberry fields forever, a hard days night, love me do, while my guitar gently weeps, octopuss garden|octopus garden, ob la di ob la da, lucy in the sky with diamonds'),
    s('across the universe, in my life, drive my car, norwegian wood, i am the walrus, revolution, get back, paperback writer, day tripper, ticket to ride, the long and winding road, she loves you, all my loving, eight days a week, nowhere man, with a little help from my friends, sgt peppers lonely hearts club band, a day in the life, michelle, i saw her standing there, cant buy me love, back in the ussr, helter skelter, dear prudence'),
    s('taxman, tomorrow never knows, rain, i me mine, dig a pony|i dig a pony, maxwells silver hammer, mean mr mustard, polythene pam, her majesty, because, sun king, golden slumbers, carry that weight, the end, piggies, rocky raccoon, glass onion, savoy truffle, martha my dear, julia, mother natures son, birthday, yer blues, honey pie, good night, revolution 9, wild honey pie, for no one, got to get you into my life, here there and everywhere, and your bird can sing, doctor robert, she said she said, im only sleeping, good day sunshine, girl, run for your life, getting better, fixing a hole, lovely rita, being for the benefit of mr kite, within you without you, when im sixty four, shes leaving home, blue jay way, hey bulldog, old brown shoe, the ballad of john and yoko, dont let me down, two of us, now and then'),
  ] },
  { q: 'Name a bone in the arm, wrist, or hand', tiers: [
    s('humerus, radius, ulna'),
    s('phalanges|phalanx|phalange|finger bone, metacarpal|metacarpals'),
    s('carpal|carpals, scaphoid'),
    s('lunate, hamate, capitate, trapezium, pisiform'),
    s('triquetrum, trapezoid'),
  ] },
  { q: 'Name a current NBA team (nickname or unique city)', tiers: [
    s('lakers, celtics|boston, bulls|chicago, warriors|golden state, heat|miami, knicks'),
    s('nets|brooklyn, spurs|san antonio, mavericks|mavs|dallas, cavaliers|cavs|cleveland, rockets|houston, 76ers|sixers|philadelphia, suns|phoenix, clippers, raptors|toronto'),
    s('bucks|milwaukee, nuggets|denver, thunder|okc|oklahoma city, timberwolves|wolves|minnesota, trail blazers|blazers|portland, jazz|utah, magic|orlando, hawks|atlanta, pistons|detroit'),
    s('hornets|charlotte, pacers|indiana, wizards|washington, kings|sacramento'),
    s('pelicans|new orleans, grizzlies|memphis'),
  ] },
  { q: 'Name a country with a Mediterranean Sea coastline', tiers: [
    s('spain, france, italy, greece, turkey|turkiye, egypt'),
    s('morocco, israel, lebanon, croatia, cyprus, malta, tunisia, libya, algeria'),
    s('syria, albania, montenegro'),
    s('slovenia, monaco'),
    s('bosnia and herzegovina|bosnia'),
  ] },
  { q: 'Name a marsupial', tiers: [
    s('kangaroo, koala, opossum|possum'),
    s('wallaby, wombat, tasmanian devil'),
    s('sugar glider, quokka, bandicoot, numbat'),
    s('quoll, bilby, wallaroo, tree kangaroo, cuscus, pademelon'),
    s('thylacine|tasmanian tiger, potoroo, bettong, dunnart, antechinus, marsupial mole, monito del monte, shrew opossum, kowari, mulgara, planigale, phascogale, honey possum'),
  ] },
  { q: 'Name a country whose capital is not its largest city', tiers: [
    s('australia, canada, usa|united states|america, brazil, turkey|turkiye'),
    s('switzerland, china, new zealand, nigeria, pakistan, south africa'),
    s('morocco, vietnam, kazakhstan, myanmar|burma, philippines'),
    s('tanzania, ivory coast|cote divoire, bolivia, belize, sri lanka'),
    s('benin, burundi, malta, liechtenstein, palau'),
  ] },
  { q: 'Name a Harry Potter character (books or films)', tiers: [
    s('harry potter|harry, hermione|hermione granger, ron|ron weasley, dumbledore|albus dumbledore, voldemort|tom riddle, snape|severus snape, hagrid'),
    s('draco|malfoy|draco malfoy, sirius|sirius black, neville|neville longbottom, ginny|ginny weasley, dobby, mcgonagall, luna|luna lovegood'),
    s('lupin|remus lupin, bellatrix|bellatrix lestrange, fred weasley|fred, george weasley|george, cedric|cedric diggory, dudley|dudley dursley, hedwig, lucius|lucius malfoy, cho chang|cho, umbridge|dolores umbridge, quirrell, filch|argus filch, mad eye moody|moody'),
    s('arthur weasley, molly weasley, percy weasley|percy, charlie weasley, bill weasley, tonks, kingsley shacklebolt|kingsley, peter pettigrew|pettigrew|wormtail, lockhart|gilderoy lockhart, slughorn, trelawney, sprout, flitwick, madam hooch|hooch, fawkes, buckbeak, kreacher, aragog, fluffy, crabbe, goyle, seamus finnigan|seamus, dean thomas, oliver wood, moaning myrtle|myrtle, nearly headless nick, grindelwald, petunia dursley|petunia, vernon dursley|vernon, lily potter, james potter, viktor krum|krum, fleur delacour|fleur, scabbers, crookshanks, norbert'),
    s('aberforth, ariana dumbledore, mundungus fletcher|mundungus, xenophilius lovegood, griphook, ollivander, professor binns|binns, lavender brown, parvati patil, padma patil, romilda vane, cormac mclaggen, ernie macmillan, hannah abbott, justin finch fletchley, colin creevey, katie bell, angelina johnson, lee jordan, marcus flint, pansy parkinson, blaise zabini, rita skeeter, barty crouch, ludo bagman, cornelius fudge|fudge, rufus scrimgeour, fenrir greyback|greyback, narcissa malfoy|narcissa, andromeda tonks, teddy lupin, bathilda bagshot, peeves, bloody baron, fat friar, grey lady, firenze, grawp, winky, nagini, errol, pigwidgeon, trevor, arabella figg, dedalus diggle, amos diggory'),
  ] },
  { q: 'Name a mammal that lives in the ocean', tiers: [
    s('whale, dolphin, seal'),
    s('sea lion, orca|killer whale, walrus, sea otter, manatee'),
    s('blue whale, humpback whale|humpback, narwhal, beluga, sperm whale, porpoise, dugong, polar bear'),
    s('elephant seal, fur seal, leopard seal, minke whale, gray whale|grey whale, right whale, bowhead whale, fin whale, sei whale, pilot whale, harbor seal, monk seal, bottlenose dolphin'),
    s('vaquita, beaked whale, pygmy right whale, brydes whale, false killer whale, melon headed whale, rissos dolphin, spinner dolphin, hectors dolphin, irrawaddy dolphin, steller sea lion, weddell seal, crabeater seal, ross seal, hooded seal, ribbon seal, bearded seal, harp seal, ringed seal, marine otter, dalls porpoise, finless porpoise, pygmy sperm whale, dwarf sperm whale'),
  ] },
  { q: 'Name a Nobel Prize winner in Physics, Chemistry, or Medicine', tiers: [
    s('einstein|albert einstein, marie curie|curie'),
    s('niels bohr|bohr, richard feynman|feynman, max planck|planck, alexander fleming|fleming'),
    s('rutherford|ernest rutherford, heisenberg, schrodinger, dirac, enrico fermi|fermi, james watson|watson, francis crick|crick, linus pauling|pauling, rontgen|roentgen, pierre curie, banting|frederick banting, pavlov'),
    s('peter higgs|higgs, roger penrose|penrose, bardeen, chandrasekhar, cv raman|raman, max born, wolfgang pauli|pauli, de broglie, arthur compton|compton, millikan, jj thomson, michelson, yukawa, gell mann, steven weinberg, frederick sanger|sanger, dorothy hodgkin, kary mullis|mullis, jennifer doudna|doudna, charpentier, kariko, weissman, robert koch|koch, ramon y cajal|cajal, camillo golgi|golgi, hans krebs|krebs, paul ehrlich|ehrlich, lorentz, becquerel, marconi'),
    s('van der waals, arrhenius, fritz haber|haber, walther nernst|nernst, otto hahn|hahn, glenn seaborg|seaborg, barbara mcclintock|mcclintock, rita levi montalcini|levi montalcini, rosalyn yalow|yalow, gertrude elion|elion, tu youyou, severo ochoa, har gobind khorana|khorana, joshua lederberg|lederberg, max delbruck|delbruck, jacques monod|monod, peter medawar|medawar, howard florey|florey, ernst chain, landsteiner, eric kandel|kandel, andre geim|geim, novoselov, richard smalley|smalley, harold kroto|kroto'),
  ] },
  { q: 'Name a type of cloud', tiers: [
    s('cumulus, cirrus, stratus'),
    s('cumulonimbus, nimbostratus'),
    s('altostratus, altocumulus, cirrostratus, cirrocumulus, stratocumulus'),
    s('mammatus, lenticular, fog, contrail, nimbus, shelf cloud, wall cloud'),
    s('noctilucent, nacreous|polar stratospheric, asperitas, kelvin helmholtz|fluctus, pileus, virga, arcus, roll cloud, funnel cloud, pyrocumulus|flammagenitus, cap cloud, velum, castellanus, floccus, undulatus'),
  ] },
  { q: 'Name a Taylor Swift song', tiers: [
    s('shake it off, love story, blank space, anti hero, cruel summer, you belong with me'),
    s('bad blood, we are never ever getting back together, style, all too well, cardigan, look what you made me do, delicate, lover, i knew you were trouble'),
    s('22, mean, our song, teardrops on my guitar, wildest dreams, fifteen, red, enchanted, willow, karma, betty, august, exile, champagne problems, mirrorball, the 1, me, the man, you need to calm down, fortnight, getaway car, cornelia street, lavender haze, midnight rain, bejeweled, back to december, mine, white horse, the fate of ophelia'),
    s('tim mcgraw, picture to burn, shouldve said no, fearless, dear john, the story of us, long live, state of grace, holy ground, begin again, treacherous, out of the woods, clean, new romantics, i wish you would, ready for it, end game, dress, call it what you want, new years day, paper rings, death by a thousand cuts, the archer, daylight, seven, the last great american dynasty, my tears ricochet, invisible string, tis the damn season, tolerate it, no body no crime, marjorie, evermore, maroon, snow on the beach, youre on your own kid, vigilante shit, mastermind, down bad, so long london, but daddy i love him, florida, guilty as sin, i can do it with a broken heart, the smallest man who ever lived, opalite, elizabeth taylor, father figure, the life of a showgirl'),
    s('cold as you, the outside, tied together with a smile, stay beautiful, marys song, a place in this world, hey stephen, breathe, tell me why, youre not sorry, the best day, change, jump then fall, untouchable, superman, innocent, haunted, last kiss, ours, sad beautiful tragic, the lucky one, starlight, everything has changed, the last time, stay stay stay, wonderland, i know places, all you had to do was stay, how you get the girl, king of my heart, so it goes, i did something bad, afterglow, london boy, soon youll get better, its nice to have a friend, epiphany, mad woman, illicit affairs, this is me trying, the lakes, closure, right where you left me, bigger than the whole sky, glitch, paris, high infidelity, dear reader, the albatross, peter, robin, the prophecy, cassandra, the bolter, thank you aimee, the manuscript, loml, the alchemy, clara bow, the black dog'),
  ] },
  { q: 'Name a NATO member country', tiers: [
    s('usa|united states|america, uk|united kingdom|britain|great britain, canada, france, germany'),
    s('italy, spain, turkey|turkiye, poland, netherlands|holland, norway'),
    s('belgium, denmark, portugal, greece, sweden, finland'),
    s('hungary, czech republic|czechia, romania, bulgaria, croatia, iceland, estonia, latvia, lithuania'),
    s('slovakia, slovenia, albania, montenegro, north macedonia, luxembourg'),
  ] },
  { q: 'Name a Star Wars character (films or live-action series)', tiers: [
    s('luke skywalker|luke, darth vader|vader, han solo|han, yoda, leia|princess leia, chewbacca|chewie'),
    s('obi wan kenobi|obi wan|kenobi, r2 d2|r2d2, c 3po|c3po, anakin|anakin skywalker, palpatine|darth sidious|emperor, boba fett, kylo ren|ben solo, rey, jabba|jabba the hutt, grogu|baby yoda, din djarin|mando|the mandalorian'),
    s('padme|padme amidala, darth maul|maul, lando|lando calrissian, qui gon jinn|qui gon, finn, poe dameron|poe, jar jar binks|jar jar, mace windu, count dooku|dooku, general grievous|grievous, bb 8|bb8, ahsoka|ahsoka tano'),
    s('admiral ackbar|ackbar, wedge antilles|wedge, jango fett, cassian andor|andor, jyn erso, k 2so|k2so, snoke, general hux|hux, captain phasma|phasma, rose tico, grand moff tarkin|tarkin, thrawn, ezra bridger, hera syndulla, sabine wren, cad bane, shmi skywalker, watto, sebulba, nute gunray, bossk, ig 88, greedo, wicket, mon mothma, bail organa, saw gerrera, chirrut imwe, orson krennic|krennic, moff gideon, cara dune, greef karga, fennec shand, bo katan, luthen rael|luthen'),
    s('zuckuss, dengar, porkins, biggs darklighter|biggs, admiral piett|piett, general veers|veers, max rebo, oola, lobot, nien nunb, ponda baba, figrin dan, yaddle, plo koon, kit fisto, ki adi mundi, shaak ti, aayla secura, depa billaba, wat tambor, poggle the lesser, lama su, zam wesell, mas amedda, dexter jettster, owen lars|uncle owen, beru lars|aunt beru, captain panaka|panaka, boss nass, maz kanata, unkar plutt, bib fortuna, salacious crumb, dedra meero, syril karn, baze malbus, bodhi rook'),
  ] },
  { q: 'Name a sport played with a racket or paddle', tiers: [
    s('tennis, badminton, table tennis|ping pong, pickleball'),
    s('squash, racquetball'),
    s('padel, platform tennis|paddle tennis'),
    s('real tennis|court tennis, beach tennis, frontenis'),
    s('rackets|racquets, crossminton|speedminton, soft tennis, matkot|frescobol, ball badminton'),
  ] },
  { q: 'Name an official constellation (asterisms like the Big Dipper do not count)', tiers: [
    s('orion, ursa major|great bear, ursa minor|little bear, cassiopeia'),
    s('leo, scorpius|scorpio, gemini, taurus, aries, cancer, virgo, libra, sagittarius, capricornus|capricorn, aquarius, pisces'),
    s('andromeda, pegasus, perseus, draco, cygnus, lyra, hercules, centaurus, canis major, crux|southern cross'),
    s('aquila, auriga, bootes, cepheus, corona borealis, delphinus, eridanus, hydra, lupus, ophiuchus, phoenix, canis minor, carina, monoceros, sagitta, serpens, triangulum, vela, pavo, lepus, columba, corvus, cetus'),
    s('antlia, apus, caelum, camelopardalis, chamaeleon, circinus, coma berenices, corona australis, crater, dorado, equuleus, fornax, grus, horologium, hydrus, indus, lacerta, leo minor, lynx, mensa, microscopium, musca, norma, octans, pictor, piscis austrinus, puppis, pyxis, reticulum, sculptor, scutum, sextans, telescopium, triangulum australe, tucana, volans, vulpecula, ara'),
  ] },
  { q: 'Name a European Union member country', tiers: [
    s('france, germany, italy, spain'),
    s('netherlands|holland, belgium, poland, portugal, greece, sweden, austria, ireland'),
    s('denmark, finland, czech republic|czechia, hungary, romania, croatia'),
    s('bulgaria, slovakia, slovenia, luxembourg, estonia, latvia, lithuania'),
    s('malta, cyprus'),
  ] },
  { q: 'Name a part of a flowering plant', tiers: [
    s('petal, stem, leaf|leaves, root, pollen'),
    s('stamen, pistil, sepal, seed, thorn'),
    s('anther, stigma, ovary, filament, style, nectar, bud'),
    s('carpel, ovule, receptacle, pedicel, peduncle, nectary, bract, calyx, corolla, node, xylem, phloem, stomata|stoma'),
    s('tepal, perianth, androecium, gynoecium, hypanthium, micropyle, funiculus, staminode, internode, petiole, stipule, cotyledon, cambium, rhizome'),
  ] },
];

export const PROMPTS = [...HANDMADE, ...GENERATED];
