'use strict';

const WORD_GROUPS = {
  wildlife: 'ant bear bee bird butterfly camel cat chicken cow crane deer dog dolphin duck eagle elephant falcon fish fox frog goat gorilla hawk horse kangaroo lion lizard lobster monkey mouse owl panda parrot penguin pig rabbit rat raven rhino shark sheep snake spider squirrel tiger turtle whale wolf zebra bat dragon alligator alpaca armadillo badger beaver beetle bison cobra coyote cricket crow donkey ferret finch flamingo gazelle gecko hamster hare hedgehog heron hyena jaguar kiwi koala lynx macaw mole mongoose moose newt ocelot orca ostrich otter peacock pelican pigeon platypus porcupine puma quail raccoon reindeer robin salamander sardine scorpion seahorse skunk sloth snail sparrow squid stork swan tapir termite toad tortoise toucan vulture walrus wasp weasel wolverine wombat woodpecker yak',
  food: 'apple avocado bacon banana bean bread broccoli burger cake candy carrot cereal cheese cherry chocolate cinnamon coconut corn cookie cream cucumber donut egg garlic grape honey lemon lettuce lime mango melon mushroom noodle olive onion orange peach peanut pear pepper pickle pie pineapple pizza plum potato pumpkin rice salad sandwich sausage soup spinach strawberry sugar taco tomato turkey waffle watermelon yogurt almond apricot artichoke asparagus bagel baguette barley basil beet biscuit blueberry burrito cabbage caramel cauliflower celery cheddar chestnut chickpea chili chive clam couscous crab cranberry croissant cumin currant custard dill dumpling feta fig flour fudge ginger gnocchi granola grapefruit gravy hazelnut herring hummus icing jam jerky kale ketchup kimchi lasagna leek lentil licorice lychee mackerel maple margarine marmalade meatball meringue mint miso mocha molasses mozzarella muffin mussel mustard nectarine nutmeg oat okra omelette oregano oyster pancake papaya paprika parmesan parsley parsnip pasta pecan penne peppermint persimmon pesto pilaf pistachio polenta pomegranate popcorn pork prawn pretzel prune pudding punch puree quiche quince radicchio radish raisin ramen raspberry relish rhubarb ricotta risotto rutabaga rye saffron sage salami salsa scallion scallop scone seafood shallot sherbet sorbet sorghum spaghetti squash steak stew strudel sumac sushi syrup tahini tamarind tangerine tapioca taro tart tempeh thyme tiramisu tofu tortilla truffle tuna turmeric turnip umami vanilla veal venison vermicelli vinegar vodka walnut wasabi wafer watercress wheat whiskey wonton yam yeast zabaglione zest ziti zucchini',
  drink: 'coffee juice milk tea water soda cocoa smoothie lemonade eggnog espresso frappe gin kefir kombucha latte liqueur liquor malbec margarita martini matcha milkshake mimosa mojito nectar punch rum sangria schnapps shake shandy sparkling stout tequila toddy tonic vermouth whiskey',
  plants: 'bamboo bark blossom branch cactus daisy fern flower forest garden grass ivy leaf moss oak palm petal pine rose seed shrub tulip vine wood acorn alfalfa algae aloe anemone aster azalea begonia bluebell buttercup calendula camellia carnation cattail chrysanthemum cilantro clover columbine comfrey coneflower cotton crocus daffodil dahlia dandelion delphinium foxglove freesia gardenia geranium ginkgo gladiolus goldenrod hawthorn hazel heather hibiscus holly hollyhock hyacinth hydrangea iris jasmine lavender lilac lily linden lotus lupine magnolia marigold mistletoe mullein myrtle narcissus nasturtium nettle oleander orchid pansy peony periwinkle petunia phlox plantain poppy primrose purslane sorrel thistle verbena violet wallflower wisteria yarrow zinnia',
  weather: 'blizzard breeze cloud cyclone fog frost hail lightning mist rain rainbow snow storm sunshine thunder tornado wind chill climate cloudburst deluge downpour drizzle drought gust heatwave humidity hurricane icicle jetstream monsoon overcast precipitation rainfall rime sleet smog snowfall squall temperature thaw typhoon updraft visibility whirlwind windstorm',
  space: 'asteroid astronaut comet galaxy moon orbit planet rocket satellite space star sun venus mars jupiter meteor eclipse albedo aurora blackhole constellation corona cosmos crater equinox flare horizon lunar mercury meteorite milkyway nebula nova observatory orbiter perigee plasma polaris probe pulsar quasar rover saturn solar solstice sunspot telescope universe uranus zenith zodiac neptune pluto',
  ocean: 'anchor beach boat coral current island lake ocean reef river sail ship submarine tide wave harbor abyss anchorage atoll bayou breakwater buoy canal cape cascade channel cove creek delta dock dune eddy fjord gulf headland inlet lagoon levee lighthouse mangrove marina marsh mooring offshore peninsula pier plankton reservoir ripple sandbar seaway shoal shoreline sonar strait surf swell tidepool trench tsunami undertow wake waterfall wharf whirlpool',
  transport: 'airplane ambulance bicycle bus cab car carriage helicopter motorcycle scooter subway taxi train truck van wheel airship barge biplane blimp bobsled buggy caravan carrier cart chariot coach convertible coupe dinghy dogsled elevator ferry forklift gondola hovercraft jeep jet kayak lifeboat limousine liner lorry monorail motorbike narrowboat omnibus pickup plane pontoon raft rickshaw roadster rowboat sampan schooner sedan seaplane sidecar sledge sleigh snowmobile speedboat stagecoach steamboat submarine surfboard tanker tram tractor tricycle tugboat unicycle wagon wheelbarrow yacht zeppelin',
  home: 'attic balcony basement bathroom bed bedroom blanket cabinet carpet ceiling chair chimney closet couch curtain desk door drawer fence fireplace floor garage gate glass hammock kitchen lamp mirror oven pillow porch refrigerator room roof shelf shower sink sofa staircase table tile toilet window alcove annex apartment atrium awning banister barn bathtub baywindow bedframe bench berth blinds bookcase brazier breezeway bunk bungalow cabin canopy chandelier chesterfield conservatory console cottage countertop cradle credenza crib cubby cupboard cushion daybed decor den divan doily doorbell dormer doorway drapes dresser duvet easel entryway estate foyer footstool futon gallery gazebo grate hall hallway hatch hearth hutch inglenook inlay inset interior island jamb jetty joinery jute',
  tools: 'anvil axe blade bolt brick brush bucket chain hammer needle paint rope saw screw shovel shovel spade tape tool wrench adze auger awl bandsaw bevel bit blowtorch brace bradawl bucksaw caliper chainsaw chisel chuck clamp clawhammer cleaver clipper cog collet corkscrew countersink crowbar crucible cutter dibber digger dividers dowel drill float forge fork fretsaw fuller funnel gouge grapple grinder grip hacksaw handsaw hatchet hexkey hinge hoe honing mallet mandrel mattock maul miter mortise nailer picket plane pliers plumb plunger pry punch rasp reamer ripper rivet roller sandblock sawbuck scaler scraper seam setter shaper shear shim sieve sledge snips socket solder spanner spike spline spokeshave square stamp staple tapper tenon tester thimble tongs torches trowel trysquare tweezer vise wedge whetstone whipsaw woodchisel yardstick level lever',
  technology: 'android app battery cable camera chip computer cursor data drone email keyboard laptop magnet microphone monitor mouse phone printer robot screen software tablet telephone television web wifi adapter algorithm amplifier analogue antenna antivirus aperture applet archive array attachment avatar backbone backup bandwidth barcode binary biometric bluetooth browser buffer bundle bytecode cache calibration capacitor caption cartridge cassette cathode cellphone chipset circuit cipher codec compiler component compression connector converter cookie cordless database dataset debugger decoder desktop detector diode directory disc disk display dock driver dropdown duplex dynamic ethernet executable export extension firmware firewall formatter framework gateway generator gesture gigabyte glyph gpu hologram hotspot hub hyperlink icon joystick modem pixel platform portal processor projector protocol proxy pulse radar receiver recorder router scanner script sensor server simulator socket solver spectrum terminal toolkit touchscreen tracker transistor transmitter tuner ultrasound upload username vector verification version video virtual virus webcam wireless workstation zoomlens telemetry robotics wearable',
  body: 'ankle arm back beard bone brain cheek chest chin ear elbow eye face finger foot hair hand head heart knee leg lip mouth muscle neck nose shoulder skin smile stomach tooth tongue wrist abdomen appendix arch armpit backbone biceps brow buttock calf cartilage clavicle collarbone cranium cuticle diaphragm digit dimple eardrum eyebrow eyelash eyelid femur fibula flank forehead forearm gallbladder gluteus groin gum hamstring hip instep jaw joint jugular kidney larynx ligament loin lumbar lung lymph mandible marrow molar navel nerve nostril occiput palate palm pancreas patella pelvis pupil quadriceps radius retina ribcage sacrum saliva scalp scapula shin sideburn sinus skeleton skull spine spleen sternum synapse talus temple tendon thorax throat thumb thymus thyroid tibia tissue toenail tonsil torso trachea trapezium triceps trunk tympanum ulna umbilicus uvula vertebra waist',
  clothing: 'apron belt boot button cap coat crown dress glove hat jacket jeans mitten pocket scarf shirt shoe skirt sock suit sweater tie uniform vest zipper anorak ascot beret blazer blouse bowtie breeches camisole cape cardigan chaps chemise cloak corduroy corset cravat culottes cummerbund fedora frock gabardine gaiter galoshes gown halter headscarf hosiery housecoat jerkin jersey jumper kilt kimono knickers lapel leotard macintosh moccasin muffler neckerchief nightgown oilskin overalls overcoat pajamas parka pashmina peacoat petticoat pinafore poncho pullover pumps raincoat robe sarong sash shawl shorts smock sneaker stole sunhat sweatshirt swimwear tailcoat tankini tights toga topcoat tracksuit trousers tunic turban turtleneck tuxedo underwear veil waistcoat windbreaker',
  music: 'album band bass beat cello concert drum flute guitar harmony jazz melody microphone music piano record rhythm song speaker trumpet violin voice accordion alto anthem aria autoharp bagpipe ballad banjo baritone bassoon bongo brass bugle cajon calliope cantata castanet chant chime choir chord clarinet clave clavichord clef coda composer concerto conductor contrabass contralto cornet counterpoint crescendo croon cymbal dulcimer duet echo elegy encore ensemble etude euphonium fiddle flugelhorn forte fugue gamelan gamba gong gospel gramophone gregorian groove ground groupie guajira harmonica harpsichord hautboy hymn hymnal impromptu incantation interlude intermezzo intonation intro lute lyricist madrigal maestro mandolin maraca marimba mazurka megaphone melodeon melodica mellophone metronome microtone minuet modal moderato modulation monody monotone mordent musette musician noise oboe octave ode opera opus oratorio organist ornament overture panpipe partita passage pastorale pavane pedalboard percussion piccolo pitch pizzicato playback prelude prima promenade psalm psalter psalmody quartertone nocturne cadenza cantor carol chorus fanfare',
  sports: 'archery ball baseball basketball boxing coach court cricket cycling football golf hockey race soccer stadium swimming tennis trophy volleyball wrestling athlete badminton bobsled bowling championship climbing contest curling decathlon derby diving dodgeball endurance equestrian fencing gymnastics handball hurdles javelin judo karate kayaking lacrosse marathon medal motocross netball olympics orienteering pentathlon podium polo quarterback rafting rally referee relay rink rowing rugby sailing shooting skateboarding skeleton skiing sledding sprint steeplechase surfing tabletennis taekwondo tenpin tournament trampoline triathlon tugofwar umpire vaulting waterskiing weightlifting winner sprinter swimmer gymnast',
  geography: 'africa america asia atlantic bank canyon capital cave city continent country desert europe field hill jungle mountain nation park path road route valley village archipelago basin border caldera catchment causeway colony confluence county divide drainage elevation equator escarpment estuary farmland fault floodplain frontier glacier glen grassland gulch gully hamlet headwaters heath hemisphere highland hinterland isthmus junction karst latitude littoral loch longitude lowland meridian mesa moorland plateau prairie precipice promontory province quarry region relief rift rural saddle savanna scarp seaboard sediment steppe summit terrain tundra wetland wilderness',
  money: 'bank bill business cash coin credit diamond dollar gold investment market money nickel penny pound price profit quarter silver stock treasure wallet account advance allowance annuity appraisal asset auction balance barter bid billing billion bonus bookkeeping borrow brokerage budget bullion buyer capital cashback certificate charge charity claim client collateral commission commodity company compensation consortium contract cost currency customer debit debt deduction deed deficit deposit depreciation derivative discount dividend donation draft duty earnings economy endowment endorsement enterprise entrepreneur equity escrow estimate exchange excise expense fee finance fiscal fortune fund funding grant gratuity gross income installment insurance interest invoice ledger liability loan margin merchandise merchant million mortgage mutual outlay payout pension percent purchase rebate receipt recession refund rent repayment revenue reward royalty salary sales salvage savings securities settlement shipment subsidy surplus tariff tax tender thousand trade transaction transfer treasury turnover valuation vendor venture wage wealth wholesale withdraw yield',
  school: 'alphabet book campus chalk class classroom college dictionary exam grade lesson library notebook paper pen pencil professor question school student subject teacher test academy addition algebra anthology apparatus assignment atlas attendance audition audience auditorium biography bulletin cafeteria chalkboard chapter column comma curriculum cylinder degree delegate demonstration denominator department diagram dialogue dimension diploma discipline discourse distance division document dormitory edition editor education educator elementary enrollment episode equation essay etymology evaluation excursion exercise expedition experiment explanation exponent expression extension extracurricular faculty figure flashcard folio footnote formula fraction function fundamental gallery genius glossary grammar graph graphic greek guidance guild gymnasium handbook handwriting headline headquarters history homework homeroom hygiene hypothesis idiom index inquiry insect institute integer integrity intellect interior internet inventor inventory iodine itinerary jacket junior kernel kindergarten laboratory language lantern latitude laugh layout lecture legend leisure manual manuscript mathematics matrix multiplication observation orchestra orientation outline paragraph parenthesis passage percentile permutation phenomenon philosophy phrase planetarium plural polygon practice premise preparation presentation primary principal principle probability problem procedure project pronoun proof proportion punctuation pupil qualification quantity queue quiz quotation ratio reading reasoning reference rehearsal relation relative relief remark reminder report research resolution resource subtraction thesaurus vocabulary',
  time: 'afternoon calendar century dawn day decade evening midnight minute month morning night noon second spring summer sunrise sunset time today tomorrow week winter year yesterday agenda alarm alert anniversary annual antique april august autumn barometer birthday centenary countdown deadline daylight dusk epoch era february fortnight future generation harvest heyday instant interim interval january july june lifetime lunchtime meantime millennium november october period phase present quarter recent remainder remember remind reunion routine schedule semester sequence series session seventy showtime sometime span steady sunday sundown timeline timetable tonight twilight weekday weekend yesteryear youth',
  art: 'actor ballet canvas cartoon cinema comedy dance film frame gallery mask movie novel painting photograph picture play poem portrait stage story theater ticket aquarelle arabesque artwork autograph azure ballroom baroque basrelief batik ceramics chiaroscuro collage composition diorama diptych drama etching figurine gouache graffiti grotesque homage hue idyll illusion impression ink inscription installation instrument invention ironwork isolation jewelry journal kaleidoscope kiln landscape lapidary layout legend leisure lens letter level libretto lighting limelight linocut lithograph masque masterpiece medium mezzotint miniature mosaic motif mural muse museum mystery narrative negative neon nocturne notation novelty ochre ombre onyx optical painter palette panorama pantomime papiermache parchment parody pastel patchwork patron pattern perspective photography pigment picturesque piece pilgrim pillar plaster pottery premiere prism procession profile prologue prose prototype puppet quilt quill',
  communication: 'address answer argument call chat clue code conversation message news password letter whisper word announcement banter bulletin chatter chitchat communique correspondence courier debate decree dialogue dispatch discussion email epitaph gossip mail memo messenger missive monologue negotiation notification oration pamphlet parley plea podcast postage press proclamation rumor salutation sermon slogan speech statement telegram telegraph tidings transcript translation treaty ultimatum utterance',
  fantasy: 'angel castle elf ghost giant king magic mermaid monster queen spell wizard witch alchemy amulet banshee basilisk behemoth changeling chimera cyclops demon dryad dwarf enchantress fairy genie goblin golem griffin harpy hydra imp kelpie kraken leprechaun leviathan lich lycanthrope manticore minotaur mythic necromancer nixie nymph ogre oracle pegasus phoenix pixie prophecy quest rune satyr selkie siren sorcerer sphinx sprite sylph talisman titan troll unicorn valkyrie vampire warlock werewolf wraith wyvern yeti zephyr',
  work: 'artist astronaut chef doctor farmer judge lawyer mechanic nurse pilot plumber police scientist singer soldier spy surgeon waiter accountant baker barber bartender carpenter clerk composer conductor cowboy dancer dentist designer detective electrician engineer firefighter fisherman florist gardener glazier historian inspector inventor jeweler librarian logger mason miner musician painter pharmacist philosopher photographer poet postman priest professor programmer psychologist publisher rancher ranger reporter researcher sailor sculptor seamstress shepherd tailor teacher technician therapist translator troubadour tutor veterinarian writer zoologist',
  travel: 'airport passport luggage map hotel journey luggage suitcase ticket vacation voyage backpack baggage boarding brochure campsite cruise departure destination diary excursion ferry flight globe guidebook hostel itinerary kayak landmark lodging motel navigation odyssey passage pilgrim postcard raft railway resort rucksack safari sailboat sightseeing station stopover subway tourism trail transit travelogue trek trolley visa wander waypoint',
  emotion: 'anger brave calm fear joy love peace surprise trust worry dream hope affection amusement annoyance anxiety apathy awe bliss boredom cheerfulness compassion contentment courage curiosity despair disappointment disgust distress doubt dread euphoria excitement exhaustion frustration gratitude grief guilt happiness hatred homesickness horror irritation jealousy loneliness longing melancholy nostalgia nervousness panic passion patience pity pleasure pride rage regret relief remorse resentment sadness satisfaction shame shyness sorrow stress sympathy tension terror thrill unease upset urgency vanity vulnerability yearning zeal zest',
  shapes: 'circle cross cube diamond line oval point square triangle arc annulus chevron cone crescent cusp cylinder disc ellipse facet figure helix hexagon heptagon infinity knot lattice lens loop lozenge octagon orb outline pentagon perimeter polyhedron prism pyramid quadrant quadrilateral ray rectangle rhombus sector segment semicircle sphere spiral star stripe torus trapezoid wedge zigzag',
  materials: 'brick bronze copper glass iron leather marble metal paper plastic steel stone wood wool alloy aluminium amber basalt brass canvas carbon cardboard cashmere cedar ceramic chalk clay coal composite concrete cork cotton crystal denim ebony enamel fabric felt fiberglass flax gemstone granite graphite gravel hemp ivory jade latex linen magnet mahogany mica nylon obsidian opal platinum porcelain resin rubber sandstone sapphire satin shale silk slate suede teak terracotta textile timber tin titanium topaz velvet vinyl wax zinc',
  action: 'dance drive jump kick run swim walk climb catch throw hide chase applaud bake balance bang bounce bow braid build carry chop cook crawl cut dig dive dodge drag draw drop dust eat escape exercise fetch fight float fold gather grab grip hang harvest hunt hurry juggle kneel knock laugh leap learn lift march mend mix mow nod observe open pack paddle paint pass pause peek peel perform pick pinch plant play plead plow plunge point polish ponder pour practice praise predict pretend print probe pull pump punch push race ramble react read reap reason rebel recall receive recharge recline recognize recoil recommend record recover recycle redeem reduce reel refer reflect refresh refuse regain regard register regret rehearse reign rejoice relate relax relay release relieve rely remain remark remedy remember remind remove render renew rent repair repeat repel repent replace report represent request require rescue resemble reserve reside resign resist resolve respect respond rest restore result resume retail retain retire retreat retrieve return reunite reveal revel review revise revive revolt reward rewind rhyme ride ring rinse riot ripple risk roam roar roast rob roll rotate rouse rub rush',
  object: 'box card key lock package pin ring string toy umbrella watch anchor balloon basket bell candle charm clock compass crate dice doll envelope fan feather flag frame gadget gizmo handle harp helmet jewel kettle ladder lantern magnet mask mop parachute parcel pawn pencil photo pipe plate pouch scale seal shield sign sponge statue stick strap token whistle',
  science: 'acid alkali analysis antibody anatomy atom bacteria battery biology calorie carbon cell chemical chemistry chromosome climate clone compound current data density diagnosis disease dna ecology ecosystem electron element embryo energy enzyme evidence evolution experiment factor fertilizer fossil formula fungus gene genetics genome geology gravity habitat helium hormone hydrogen hypothesis isotope laboratory laser lithium mass matter measurement medicine metabolism microscope mineral molecule nitrogen nutrient observation orbit oxygen particle periodic photosynthesis physics physiology plasma pollen protein proton psychology quantum radiation radioactivity reaction reactor respiration science sensor species spectrum symptom telescope temperature theory therapy toxin turbine vaccine variable velocity vitamin voltage weight zone',
  city: 'avenue bakery bank bar bridge building cafe canal capitol casino cathedral chapel cinema circus civic clinic club college colony commuter concert condo congress construction consulate corner corridor council county court courthouse crossing crowd culture curb district downtown embassy entrance escalator estate exhibit exit factory festival firehouse gallery garage governor gym harbor highway hospital intersection junction landmark library lighthouse lobby lodge mall market mayor metro monument mosque museum neighborhood newspaper office park parking parliament patrol pavement pharmacy pipeline plaza precinct prison promenade protest pub public quarantine queue quota rapid ration realm',
  adventure: 'ambush bandit banner barren battle beacon bivouac blaze bonfire bounty canyon cave challenge champion chasm checkpoint cliff cocoon compass conquer crater creek crest crew crocodile crypt dare dawn deep defeat defend delay delight delta demand democracy dense depth deputy descend desert destination detour devil dinosaur diplomacy discover disguise distant ditch dome doom dose drown duel dungeon eager earth east echo edge effort elk embark ember emblem embrace emerge emergency emperor enigma enjoy enormous enrage enroll escort exile explore explosion express extreme exult fang feast fierce fissure flame flank flap flash flask flee fleet fling flint flock flutter',
  kitchen: 'apron bake baker baking baster whisk spatula ladle colander strainer grater peeler masher juicer zester opener canister casserole cauldron chafingdish cheeseboard choppingboard cloche cocotte compost conserve cookiecutter cooktop crisper crockpot crouton cruet crumb crust cuisine cutlery decanter delicacy demitasse dessert detergent dicer diet dinner dishwasher dispenser dough dressing dutchoven eggcup eggbeater falafel fennel ferment fettuccine fillet financier fondant fondue foodprocessor freezer frenchfries fricassee frittata fromage frosting fry fusilli galley gallon gammon ganache garbanzo garnish ghee gherkin giblet goblet gorgonzola goulash gourd gourmet gout grain grape grease green greet grill grocer grocery ground grout grove grow grub grudge guacamole guava guest gulp gum gurgle gust gusto gut gutter gym gyro',
};
const TAG_ALIASES = {
  wildlife: ['animal','creature','fauna','pet'], food: ['food','fruit','meal','dish','cuisine','snack'], drink: ['drink','beverage'], plants: ['plant','flower','tree','botany','garden'], weather: ['weather','climate','storm'], space: ['space','cosmos','planet','astronomy'], ocean: ['ocean','sea','water','sailing'], transport: ['vehicle','transport','travel','automobile'], home: ['home','house','room','furniture'], tools: ['tool','hardware','workshop'], technology: ['technology','computer','digital','device'], body: ['body','anatomy','health'], clothing: ['clothes','clothing','fashion','wear'], music: ['music','song','instrument','sound'], sports: ['sport','athletics','game','competition'], geography: ['geography','place','land','country','terrain'], money: ['money','finance','wealth','commerce','business'], school: ['school','education','study','learning'], time: ['time','calendar','season','clock'], art: ['art','performance','culture','entertainment'], communication: ['communication','language','talk','speech'], fantasy: ['fantasy','myth','magic','fairy'], work: ['profession','career','job','occupation'], travel: ['travel','journey','trip'], emotion: ['emotion','feeling','mood'], shapes: ['shape','geometry','form'], materials: ['material','substance','fabric'], action: ['action','movement','motion'], object: ['object','thing','item'], science: ['science','biology','chemistry','physics','experiment'], city: ['city','town','urban','street','metropolis'], adventure: ['adventure','journey','quest','expedition','explore'], kitchen: ['kitchen','cooking','culinary','recipe','chef'],
};
const WORDS = [...new Set(Object.values(WORD_GROUPS).flatMap(s => s.split(' ')))];
const WORD_TAGS = Object.create(null);
for (const [tag, words] of Object.entries(WORD_GROUPS)) for (const word of words.split(' ')) (WORD_TAGS[word] ||= []).push(tag);
const norm = s => String(s || '').trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'');
const tagsFor = word => WORD_TAGS[norm(word)] || ['object'];
const categoryForClue = clue => Object.entries(TAG_ALIASES).find(([,aliases]) => aliases.includes(norm(clue)))?.[0] || WORD_TAGS[norm(clue)]?.[0] || null;
const BUILTIN_WORD_LEVELS = {
  easy: { label: 'Easy' },
  easyplus: { label: 'Easy +' },
  normal: { label: 'Normal' },
  average: { label: 'Average' },
  pro: { label: 'Pro' },
  advanced: { label: 'Advanced' },
  mixed: { label: 'Mixed' },
};
// The built-in groups run from everyday core words to specialised vocabulary.
// A word's level comes from its earliest position in any group, with a small
// length guard so the Easy pool stays genuinely simple and beginner-friendly.
const WORD_BEST_RANKS = Object.create(null);
for (const words of Object.values(WORD_GROUPS)) {
  const list = words.split(/\s+/).filter(Boolean);
  list.forEach((word, index) => {
    const rank = index / Math.max(1, list.length - 1);
    if (WORD_BEST_RANKS[word] == null || rank < WORD_BEST_RANKS[word]) WORD_BEST_RANKS[word] = rank;
  });
}
function normalizeBuiltinWordLevel(level) {
  const key = norm(level);
  return BUILTIN_WORD_LEVELS[key] ? key : 'mixed';
}
function builtinWordLevel(word) {
  const clean = norm(word), rank = WORD_BEST_RANKS[clean];
  if (rank == null) return 'mixed';
  if ((rank < .16 && clean.length <= 8) || rank < .05) return 'easy';
  if (rank < .34 && clean.length <= 10) return 'easyplus';
  if (rank < .54) return 'normal';
  if (rank < .74) return 'average';
  if (rank < .90) return 'pro';
  return 'advanced';
}
function wordsForBuiltinLevel(level, words = WORDS) {
  const key = normalizeBuiltinWordLevel(level);
  const pool = [...new Set((words || []).map(w => norm(w)).filter(Boolean))];
  return key === 'mixed' ? pool : pool.filter(word => builtinWordLevel(word) === key);
}
const shuffle = a => { for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]} return a };
const sample = (a,n) => shuffle(a.slice()).slice(0,n);

const WORD_LIST_PRESETS = {
  full: { label: 'Full pool', categories: null },
  balanced: { label: 'Balanced mix', categories: ['wildlife','food','home','transport','geography','music','sports','object'] },
  nature: { label: 'Nature & outdoors', categories: ['wildlife','plants','ocean','weather','geography','space'] },
  foodie: { label: 'Food & drink', categories: ['food','drink','kitchen'] },
  things: { label: 'Things & everyday objects', categories: ['home','tools','clothing','technology','shapes','materials','object','kitchen'] },
  playful: { label: 'Fun & fantasy', categories: ['fantasy','adventure','music','art','sports','emotion','action'] },
};
const prettyCategory = cat => cat ? cat[0].toUpperCase() + cat.slice(1) : cat;
function validCategories(input) {
  const list = Array.isArray(input) ? input : String(input || '').split(',');
  const seen = new Set(), out = [];
  for (const raw of list) { const cat = norm(raw); if (WORD_GROUPS[cat] && !seen.has(cat)) { seen.add(cat); out.push(cat); } }
  return out;
}
function wordsForCategories(categories) {
  const set = new Set();
  for (const cat of categories || []) { const words = WORD_GROUPS[cat]; if (words) words.split(/\s+/).forEach(w => { if (w) set.add(w); }); }
  return [...set];
}
function parseCustomWords(input) {
  const raw = Array.isArray(input) ? input.join('\n') : String(input || '');
  const seen = new Set(), out = [];
  for (const part of raw.split(/[\r\n,;]+/)) {
    let w = norm(part).replace(/^\s*(?:[-*•]\s*)?(?:\d{1,3}[.)]\s*)?/, '').replace(/\s+/g, ' ').trim().replace(/^['"]|['"]$/g, '');
    if (!w || w.length > 32 || !/^[a-z][a-z' -]*$/.test(w) || w.split(' ').length > 4 || seen.has(w)) continue;
    seen.add(w); out.push(w);
  }
  return out;
}
function resolveWordPack(opts = {}) {
  const mode = ['preset', 'categories', 'manual'].includes(opts.wordPackMode) ? opts.wordPackMode : 'preset';
  const fallback = { list: WORDS, label: 'Full pool', categoriesUsed: [], source: 'full', poolSize: WORDS.length, builtinWordLevel: 'mixed' };
  if (mode === 'manual') {
    const custom = parseCustomWords(opts.customWords);
    if (custom.length >= 25) return { list: custom, label: 'Custom words', categoriesUsed: [], source: 'manual', poolSize: custom.length, builtinWordLevel: 'mixed' };
    return { ...fallback, source: 'fallback' };
  }
  if (mode === 'categories') {
    let cats = validCategories(opts.wordCategories), source = 'categories';
    if (opts.autoCategories) { cats = sample(Object.keys(WORD_GROUPS), 4); source = 'auto'; }
    const list = wordsForCategories(cats);
    if (cats.length && list.length >= 25) return { list, label: `${source === 'auto' ? 'Auto categories' : 'Categories'}: ${cats.map(prettyCategory).join(', ')}`, categoriesUsed: cats, source, poolSize: list.length, builtinWordLevel: 'mixed' };
    return { ...fallback, source: 'fallback' };
  }
  const presetKey = WORD_LIST_PRESETS[opts.wordListPreset] ? opts.wordListPreset : 'full';
  const preset = WORD_LIST_PRESETS[presetKey];
  const level = normalizeBuiltinWordLevel(opts.builtinWordLevel);
  let baseList = null, baseLabel = 'Full pool', categoriesUsed = [], baseSource = 'preset';
  if (preset.categories) {
    baseList = wordsForCategories(preset.categories);
    baseLabel = preset.label;
    categoriesUsed = preset.categories.slice();
  } else if (Array.isArray(opts.wordList)) {
    const list = [...new Set(opts.wordList.map(w => norm(w)).filter(Boolean))];
    if (list.length >= 25) { baseList = list; baseLabel = 'Custom list'; baseSource = 'wordList'; }
  }
  if (!baseList) baseList = WORDS;
  const list = wordsForBuiltinLevel(level, baseList);
  if (list.length >= 25) {
    const label = level === 'mixed' ? baseLabel : (preset.categories ? `${baseLabel} \u00b7 ${BUILTIN_WORD_LEVELS[level].label}` : `${BUILTIN_WORD_LEVELS[level].label} words`);
    return { list, label, categoriesUsed: level === 'mixed' ? categoriesUsed : [], source: level === 'mixed' ? baseSource : 'builtin-level', poolSize: list.length, builtinWordLevel: level };
  }
  if (level !== 'mixed') {
    const levelList = wordsForBuiltinLevel(level);
    return { list: levelList, label: `${BUILTIN_WORD_LEVELS[level].label} words`, categoriesUsed: [], source: 'builtin-level', poolSize: levelList.length, builtinWordLevel: level };
  }
  return fallback;
}

const cardWord = c => typeof c === 'string' ? c : String(c?.word || '');
// How many categories a word shares with a set of reference words. Lower = more category-irrelevant.
function wordCategoryOverlap(word, referenceWords) {
  const tags = new Set(tagsFor(cardWord(word)));
  let score = 0;
  for (const ref of referenceWords || []) {
    const refTags = tagsFor(cardWord(ref));
    for (const t of tags) if (refTags.includes(t)) score++;
  }
  return score;
}
function pickMostIrrelevant(cards, candidateIndices, referenceWords, take = 1) {
  const words = cards.map(cardWord);
  const pool = shuffle((candidateIndices || []).slice());
  pool.sort((x, y) => wordCategoryOverlap(words[x], referenceWords) - wordCategoryOverlap(words[y], referenceWords));
  return pool.slice(0, take);
}
function classicAssassinIndex(cards) {
  const words = (cards || []).map(cardWord);
  if (!words.length) return 0;
  const scores = words.map((w, i) => wordCategoryOverlap(w, words.filter((_, j) => j !== i)));
  const min = Math.min(...scores);
  return sample(scores.flatMap((s, i) => s === min ? [i] : []), 1)[0];
}
function makeClassicKey(cards, firstTeam='red') {
  const count = cards.length;
  const redCount = firstTeam === 'blue' ? 8 : 9;
  const blueCount = firstTeam === 'blue' ? 9 : 8;
  const rest = shuffle([...Array(redCount).fill('red'), ...Array(blueCount).fill('blue'), ...Array(7).fill('neutral')]);
  const key = new Array(count);
  const assassinIdx = classicAssassinIndex(cards);
  key[assassinIdx] = 'assassin';
  let p = 0;
  for (let i = 0; i < count; i++) if (i !== assassinIdx) key[i] = rest[p++];
  return key;
}
function makeDuetKeys(cardsOrCount=25) {
  const cards = Array.isArray(cardsOrCount) ? cardsOrCount : null;
  const count = cards ? cards.length : cardsOrCount;
  const positions=shuffle(Array.from({length:count},(_,i)=>i));
  const shared=positions.slice(0,3), aOnly=positions.slice(3,9), bOnly=positions.slice(9,15), outside=positions.slice(15);
  const a=new Array(count).fill('bystander'),b=new Array(count).fill('bystander');
  [...shared,...aOnly].forEach(i=>a[i]='agent');[...shared,...bOnly].forEach(i=>b[i]='agent');
  // Each side has three assassins, placed on the words least relevant to that side's agents.
  // Keeping the classic cross-side trap: one of each side's assassins sits on the other side's agent.
  const aRef=[...shared,...aOnly].map(i=>cards?cardWord(cards[i]):'');
  const bRef=[...shared,...bOnly].map(i=>cards?cardWord(cards[i]):'');
  const pick=(pool,ref,take)=>cards?pickMostIrrelevant(cards,pool,ref,take):sample(pool,take);
  const aAss=[pick(bOnly,aRef,1)[0],...pick(outside,aRef,2)],bAss=[pick(aOnly,bRef,1)[0],...pick(outside.filter(i=>!aAss.includes(i)),bRef,2)];
  aAss.forEach(i=>a[i]='assassin');bAss.forEach(i=>b[i]='assassin');
  return [a,b];
}
function seatTeam(s){const t=s.cnTeam||s.codenamesTeam||s.teamName||s.team||null;return t==='red'||t==='blue'?t:null}
function seatRole(s){return s.cnRole||s.codenamesRole||s.role||null}
function seatSide(s){return Number.isInteger(s.cnSide)?s.cnSide:Number.isInteger(s.codenamesSide)?s.codenamesSide:null}

function createGame({seats,variant='classic',soloRole='operative',solo=false,botDifficulty='normal',wordList=null,wordListPreset='full',builtinWordLevel='mixed',wordPackMode='preset',wordCategories=null,autoCategories=false,customWords=null,teamColors=null}={}) {
  if(!Array.isArray(seats)||seats.length<2)throw new Error('Codenames needs at least two players (or one player and a bot).');
  const mode=variant==='duet'?'duet':'classic';
  const wordPack=resolveWordPack({wordList,wordListPreset,builtinWordLevel,wordPackMode,wordCategories,autoCategories,customWords});
  const cards=sample([...new Set(wordPack.list.map(norm).filter(Boolean))],25).map(word=>({word,revealed:null,revealedBy:null}));
  const seatsCopy=seats.map(s=>({...s,id:String(s.id),name:String(s.name||'Player')}));
  const humans=seatsCopy.filter(s=>!s.isBot), soloGame=solo|| (humans.length===1&&seatsCopy.some(s=>s.isBot));
  const g={variant:mode,wordPack:{label:wordPack.label,source:wordPack.source,categoriesUsed:wordPack.categoriesUsed,poolSize:wordPack.poolSize,builtinWordLevel:wordPack.builtinWordLevel||'mixed'},seats:seatsCopy,cards,phase:'clue',turnTeam:'red',clueSide:0,clue:null,guessesMade:0,guessesLeft:0,found:[],keys:null,teams:null,sides:null,solo:soloGame,soloRole:soloRole==='spymaster'?'spymaster':mode==='duet'&&soloRole==='cluegiver'?'cluegiver':'operative',humanId:humans[0]?.id||null,turnsLeft:9,turnNo:0,won:null,lastAction:null,moveNo:0,log:[],firstTeam:'red',sudden:false,passedBySide:null,botDifficulty:['easy','normal','expert'].includes(botDifficulty)?botDifficulty:'normal',guessCap:0,botGuessTarget:0,botExtraAllowance:0,teamColors:teamColors||{red:null,blue:null}};
  if(mode==='classic'){
    let firstTeam=Math.random()<0.5?'red':'blue';g.firstTeam=firstTeam;g.turnTeam=firstTeam;
    if(soloGame){
      const human=humans[0], humanRole=g.soloRole;
      const start=firstTeam;const other=start==='red'?'blue':'red';
      const bots=seatsCopy.filter(s=>s.isBot);
      const redSpy=humanRole==='spymaster'?human:bots.shift();
      const redOp=humanRole==='operative'?human:bots.shift();
      const blueSpy=bots.shift()||seatsCopy.find(s=>s!==redSpy&&s!==redOp)||redSpy;
      const blueOp=bots.shift()||seatsCopy.find(s=>s!==blueSpy&&s!==redSpy&&s!==redOp)||blueSpy;
      // Ensure red roles reflect the human's requested solo role, regardless of the random starting team.
      g.teams={red:{spymaster:redSpy.id,operatives:[redOp.id]},blue:{spymaster:blueSpy.id,operatives:[blueOp.id]}};
      for(const [team,roles] of Object.entries(g.teams)){const spy=seatsCopy.find(s=>s.id===roles.spymaster);if(spy){spy.codenamesTeam=team;spy.codenamesRole='spymaster'}for(const opId of roles.operatives){const op=seatsCopy.find(s=>s.id===opId);if(op){op.codenamesTeam=team;op.codenamesRole='operative'}}}
      g.soloActors={redSpy:redSpy.id,redOp:redOp.id,blueSpy:blueSpy.id,blueOp:blueOp.id};
    }else{
      const redSpy=seatsCopy.find(s=>seatTeam(s)==='red'&&seatRole(s)==='spymaster')||seatsCopy[0];
      const blueSpy=seatsCopy.find(s=>seatTeam(s)==='blue'&&seatRole(s)==='spymaster')||seatsCopy[2];
      const redOps=seatsCopy.filter(s=>seatTeam(s)==='red'&&seatRole(s)!=='spymaster');
      const blueOps=seatsCopy.filter(s=>seatTeam(s)==='blue'&&seatRole(s)!=='spymaster');
      g.teams={red:{spymaster:redSpy?.id,operatives:redOps.map(s=>s.id)},blue:{spymaster:blueSpy?.id,operatives:blueOps.map(s=>s.id)}};
      if(!g.teams.red.operatives.length||!g.teams.blue.operatives.length){
        const assigned=seatsCopy.map((s,i)=>({s,team:i%2?'blue':'red',role:i<2?'spymaster':'operative'}));
        g.teams={red:{spymaster:assigned.find(x=>x.team==='red'&&x.role==='spymaster')?.s.id,operatives:assigned.filter(x=>x.team==='red'&&x.role==='operative').map(x=>x.s.id)},blue:{spymaster:assigned.find(x=>x.team==='blue'&&x.role==='spymaster')?.s.id,operatives:assigned.filter(x=>x.team==='blue'&&x.role==='operative').map(x=>x.s.id)}};
      }
    }
    g.keys=makeClassicKey(cards,firstTeam);
    g.teamSizes={red:g.keys.filter(x=>x==='red').length,blue:g.keys.filter(x=>x==='blue').length};
    g.log.push(`${teamTitle(g,firstTeam)} team starts with ${g.teamSizes[firstTeam]} agents.`);
  }else{
    if(soloGame){const human=humans[0],bot=seatsCopy.find(s=>s.isBot)||seatsCopy.find(s=>s.id!==human.id);g.sides={0:human.id,1:bot.id};g.clueSide=g.soloRole==='operative'?1:0;}
    else {const a=seatsCopy.find(s=>seatSide(s)===0)||seatsCopy[0],b=seatsCopy.find(s=>seatSide(s)===1)||seatsCopy[1];g.sides={0:a.id,1:b.id};g.clueSide=0;}
    g.keys=makeDuetKeys(cards);
    g.log.push('Duet mission: find all 15 agents in nine turns.');
  }
  return g;
}

function eligibleIds(g){
  if(g.phase==='over')return [];
  if(g.variant==='classic'){
    const team=g.teams[g.turnTeam];
    if(g.phase==='clue')return team?.spymaster?[team.spymaster]:[];
    if(g.phase==='guess')return team?.operatives||[];
    return [];
  }
  if(g.phase==='clue')return [g.sides[g.clueSide]].filter(Boolean);
  if(g.phase==='guess')return [g.sides[1-g.clueSide]].filter(Boolean);
  if(g.phase==='sudden')return g.solo?[g.humanId].filter(Boolean):g.seats.map(s=>s.id);
  return [];
}
function currentActor(g){return eligibleIds(g)[0]||null}
function actorValid(g,seatId){return eligibleIds(g).includes(String(seatId))}
const TEAM_COLOR_NAMES={'#f04a4b':'Red','#ff8a3d':'Orange','#f7c65c':'Gold','#7bd88f':'Green','#36a9e8':'Blue','#7c6cf0':'Purple','#e05fd8':'Pink','#ff5f8f':'Rose'};
function teamTitle(g,team){const c=g&&g.teamColors?g.teamColors[team]:null;return(c&&TEAM_COLOR_NAMES[String(c).toLowerCase()])||(team==='blue'?'Blue':'Red')}
function addLog(g,text){g.log.push(text);if(g.log.length>45)g.log.shift()}
function botExtraGuess(difficulty='normal'){const r=Math.random();if(difficulty==='easy')return r<.12?1:0;if(difficulty==='expert')return r<.18?2:r<.52?1:0;return r<.06?2:r<.30?1:0}
function nextClassic(g){g.turnTeam=g.turnTeam==='red'?'blue':'red';g.phase='clue';g.clue=null;g.guessesMade=0;g.guessesLeft=0;}
function finishClassic(g,winner,reason){g.phase='over';g.won=winner;addLog(g,reason)}
function apply(g,seatId,action={}){
  if(!g||g.phase==='over')return{ok:false,error:'The game is over.'};
  if(!actorValid(g,seatId))return{ok:false,error:'It is not your role or turn.'};
  const seat=g.seats.find(s=>s.id===String(seatId));
  if(g.variant==='classic'){
    if(action.t==='clue'){
      if(g.phase!=='clue')return{ok:false,error:'The team is already guessing.'};
      const clue=String(action.word||'').trim(),clueNorm=norm(clue),number=Number(action.number);
      if(!clue||!/^[\p{L}\p{N}'-]+$/u.test(clue))return{ok:false,error:'Give a single-word clue.'};
      if(g.cards.some(c=>norm(c.word)===clueNorm))return{ok:false,error:'Your clue cannot be a word showing on the board.'};
      if(!Number.isInteger(number)||number<0||number>25)return{ok:false,error:'Choose a number from 0 to 25.'};
      g.clue={word:clue,number,by:String(seatId),team:g.turnTeam};g.phase='guess';g.guessesMade=0;const guesser=g.seats.find(s=>s.id===g.teams[g.turnTeam].operatives[0]);const botGuesser=!!guesser?.isBot;g.botExtraAllowance=botGuesser?botExtraGuess(g.botDifficulty):0;g.guessCap=number===0?(botGuesser?(g.botDifficulty==='easy'?2:g.botDifficulty==='expert'?4:3)+g.botExtraAllowance:Infinity):number+(botGuesser?g.botExtraAllowance:1);g.botGuessTarget=g.guessCap;g.guessesLeft=g.guessCap;
      addLog(g,`${seat.name} gives ${clue.toUpperCase()} · ${number}.`);g.lastAction={type:'clue',by:String(seatId),word:clue,number};g.moveNo++;return{ok:true};
    }
    if(action.t==='guess'){
      if(g.phase!=='guess')return{ok:false,error:'Wait for the team clue.'};const i=Number(action.index),card=g.cards[i];if(!Number.isInteger(i)||!card||card.revealed)return{ok:false,error:'That codename is not available.'};
      const role=g.keys[i];card.revealed=role;card.revealedBy=String(seatId);g.guessesMade++;if(Number.isFinite(g.guessesLeft))g.guessesLeft--;
      addLog(g,`${seat.name} reveals ${card.word}: ${role==='neutral'?'bystander':(role==='red'||role==='blue')?teamTitle(g,role).toLowerCase():role}.`);g.lastAction={type:'guess',by:String(seatId),index:i,role};g.moveNo++;
      if(role==='assassin'){const w=g.turnTeam==='red'?'blue':'red';finishClassic(g,w,`${seat.name} found the assassin. ${teamTitle(g,w)} wins.`);return{ok:true}}
      if(role===g.turnTeam){
        const left=g.keys.reduce((n,r,j)=>n+(r===g.turnTeam&&!g.cards[j].revealed?1:0),0);
        if(!left){finishClassic(g,g.turnTeam,`${teamTitle(g,g.turnTeam)} team found all its agents!`);return{ok:true}}
        if(g.guessesLeft<=0)nextClassic(g);
      }else{
        if(role==='red'||role==='blue'){
          const left=g.keys.reduce((n,r,j)=>n+(r===role&&!g.cards[j].revealed?1:0),0);if(!left){finishClassic(g,role,`${teamTitle(g,role)} team found all its agents!`);return{ok:true}}
        }
        nextClassic(g);
      }
      return{ok:true};
    }
    if(action.t==='endTurn'){
      if(g.phase!=='guess'||g.guessesMade<1)return{ok:false,error:'Make at least one guess before ending your turn.'};addLog(g,`${teamTitle(g,g.turnTeam)} team ends its turn.`);nextClassic(g);g.lastAction={type:'endTurn',by:String(seatId)};g.moveNo++;return{ok:true};
    }
    return{ok:false,error:'Unknown Codenames action.'};
  }
  if(action.t==='clue'){
    if(g.phase!=='clue')return{ok:false,error:'Wait for the next clue turn.'};const clue=String(action.word||'').trim(),clueNorm=norm(clue),number=Number(action.number);
    if(!clue||!/^[\p{L}\p{N}'-]+$/u.test(clue))return{ok:false,error:'Give a single-word clue.'};
    if(g.cards.some(c=>norm(c.word)===clueNorm))return{ok:false,error:'Your clue cannot be a word showing on the board.'};
    if(!Number.isInteger(number)||number<0||number>25)return{ok:false,error:'Choose a number from 0 to 25.'};
    g.clue={word:clue,number,by:String(seatId),side:g.clueSide};g.phase='guess';g.guessesMade=0;addLog(g,`${seat.name} gives ${clue.toUpperCase()} · ${number}.`);g.lastAction={type:'clue',by:String(seatId),word:clue,number};g.moveNo++;return{ok:true};
  }
  if(action.t==='guess'){
    if(!['guess','sudden'].includes(g.phase))return{ok:false,error:'Wait for a clue.'};const i=Number(action.index),card=g.cards[i];if(!Number.isInteger(i)||!card||g.found.includes(i))return{ok:false,error:'That codename is not available.'};
    const sudden=g.phase==='sudden';let role=sudden?(g.keys[0][i]==='agent'||g.keys[1][i]==='agent'?'agent':'bystander'):g.keys[g.clueSide][i];g.guessesMade++;g.lastAction={type:'guess',by:String(seatId),index:i,role};g.moveNo++;
    if(role==='agent'){
      g.found.push(i);card.revealed='agent';card.revealedBy=String(seatId);addLog(g,`${seat.name} finds an agent: ${card.word}.`);
      if(g.found.length===15){g.phase='over';g.won='team';addLog(g,'All 15 agents are found. The team wins!');return{ok:true}}
      if(sudden)return{ok:true};
      return{ok:true};
    }
    card.revealed=role;card.revealedBy=String(seatId);addLog(g,`${seat.name} finds ${role==='assassin'?'an assassin':'a bystander'}: ${card.word}.`);
    if(role==='assassin'||sudden){g.phase='over';g.won='assassin';addLog(g,role==='assassin'?'The team found an assassin and loses.':'Sudden death: a wrong guess ends the mission.');return{ok:true}}
    consumeDuetTurn(g);return{ok:true};
  }
  if(action.t==='endTurn'){
    if(g.phase!=='guess'||g.guessesMade<1)return{ok:false,error:'Make at least one guess before ending the turn.'};consumeDuetTurn(g);g.lastAction={type:'endTurn',by:String(seatId)};g.moveNo++;return{ok:true};
  }
  if(action.t==='pass'){
    if(g.phase!=='clue')return{ok:false,error:'Only the clue-giver can pass.'};g.passedBySide=g.clueSide;g.clueSide=1-g.clueSide;addLog(g,`${seat.name} passes the clue. The other side gives the remaining clues.`);g.lastAction={type:'pass',by:String(seatId)};g.moveNo++;return{ok:true};
  }
  return{ok:false,error:'Unknown Codenames action.'};
}
function remainingForSide(g,side){return g.keys[side].reduce((n,k,i)=>n+(k==='agent'&&!g.found.includes(i)?1:0),0)}
function consumeDuetTurn(g){g.turnsLeft--;g.turnNo++;g.clue=null;g.guessesMade=0;if(g.found.length===15){g.phase='over';g.won='team';return}if(g.turnsLeft<=0){g.phase='sudden';g.sudden=true;addLog(g,'All timer tokens are used. One sudden-death round remains—no more clues.');return}if(g.passedBySide!=null)g.clueSide=1-g.passedBySide;else{const other=1-g.clueSide;if(remainingForSide(g,other)>0)g.clueSide=other;else g.clueSide=remainingForSide(g,g.clueSide)>0?g.clueSide:other}g.phase='clue';}

function bestBotClue(g,teamOrSide){
  const duet=g.variant==='duet',target=duet?'agent':teamOrSide,side=duet?teamOrSide:null;
  const key=duet?g.keys[side]:g.keys;const used=new Set(g.cards.map(c=>norm(c.word)));let best=null;
  for(const [tag,aliases] of Object.entries(TAG_ALIASES))for(const alias of aliases){const clue=alias[0].toUpperCase()+alias.slice(1);if(used.has(norm(clue)))continue;let good=0,risk=0;for(let i=0;i<g.cards.length;i++){if(g.cards[i].revealed||g.found.includes(i))continue;const match=tagsFor(g.cards[i].word).includes(tag);if(!match)continue;if(key[i]===target)good++;else risk++}if(!good)continue;const score=good*3-risk*2+Math.random()*.2;if(!best||score>best.score)best={word:clue,number:good,score}}
  if(!best){const i=duet?g.keys[side].findIndex((x,j)=>x==='agent'&&!g.found.includes(j)):g.keys.findIndex((x,j)=>x===teamOrSide&&!g.cards[j].revealed);const word=g.cards[Math.max(0,i)]?.word||'Object';const tag=tagsFor(word)[0],alias=(TAG_ALIASES[tag]||['thing']).find(x=>!used.has(norm(x)))||'Thing';best={word:alias[0].toUpperCase()+alias.slice(1),number:1}}
  return best;
}
function botGuessIndex(g,clue){
  const tag=categoryForClue(clue?.word);const pool=[];for(let i=0;i<g.cards.length;i++){const c=g.cards[i];if(c.revealed||g.found.includes(i))continue;let score=tag&&tagsFor(c.word).includes(tag)?5:0;if(!tag&&norm(c.word).startsWith(norm(clue?.word)))score=2;if(score)pool.push({i,score:score+Math.random()*.8})}pool.sort((a,b)=>b.score-a.score);return pool[0]?.i??shuffle(g.cards.map((c,i)=>({c,i})).filter(x=>!x.c.revealed&&!g.found.includes(x.i)).map(x=>x.i))[0]??null;
}
function botMove(g,seatId){if(!actorValid(g,seatId))return null;const seat=g.seats.find(s=>s.id===String(seatId));if(!seat?.isBot)return null;if(g.phase==='clue'){const side=g.variant==='duet'?g.clueSide:g.turnTeam;const clue=bestBotClue(g,side);return{t:'clue',...clue}}
  if(g.phase==='guess'){
    if(g.variant==='classic'&&g.guessesMade>0&&g.guessesMade>=g.botGuessTarget)return{t:'endTurn'};
    const index=botGuessIndex(g,g.clue);if(index==null)return g.guessesMade?{t:'endTurn'}:null;
    return{t:'guess',index};
  }
  if(g.phase==='sudden'&&g.solo&&String(seatId)===g.humanId)return null;
  return null;
}
function publicState(g,viewerId){
  const id=String(viewerId||''),seat=g.seats.find(s=>s.id===id);let team=null,role=null,side=null,key=null;
  if(g.variant==='classic'){for(const t of ['red','blue']){if(g.teams[t].spymaster===id){team=t;role='spymaster'}else if(g.teams[t].operatives.includes(id)){team=t;role='operative'}}if(role==='spymaster'||g.phase==='over')key=g.keys.slice()}
  else {side=Object.keys(g.sides).map(Number).find(s=>g.sides[s]===id)??null;role=side===g.clueSide?'cluegiver':'operative';if(side!=null)key=g.keys[side].slice()}
  return{variant:g.variant,phase:g.phase,board:g.cards.map(c=>({word:c.word,revealed:c.revealed,revealedBy:c.revealedBy})),turnTeam:g.turnTeam,activeSeat:currentActor(g),activeName:g.seats.find(s=>s.id===currentActor(g))?.name||'',clue:g.clue?{...g.clue}:null,guessesMade:g.guessesMade,guessesLeft:Number.isFinite(g.guessesLeft)?g.guessesLeft:null,team:team||null,role,side,key,allKeys:(g.variant==='duet'&&g.phase==='over')?g.keys.map(k=>k.slice()):null,keysRemaining:g.variant==='classic'?{red:g.keys.filter((r,i)=>r==='red'&&!g.cards[i].revealed).length,blue:g.keys.filter((r,i)=>r==='blue'&&!g.cards[i].revealed).length}:null,teamSizes:g.teamSizes||null,teams:g.variant==='classic'?Object.fromEntries(['red','blue'].map(t=>[t,{spymaster:g.seats.find(s=>s.id===g.teams[t].spymaster)?.name||'',operatives:g.teams[t].operatives.map(x=>g.seats.find(s=>s.id===x)?.name||'')}])):null,turnsLeft:g.variant==='duet'?g.turnsLeft:null,clueSide:g.variant==='duet'?g.clueSide:null,sideRemaining:g.variant==='duet'?{0:remainingForSide(g,0),1:remainingForSide(g,1)}:null,foundCount:g.variant==='duet'?g.found.length:null,found:g.variant==='duet'?g.found.slice():null,won:g.won,solo:g.solo,soloRole:g.soloRole,botDifficulty:g.botDifficulty,wordPackLabel:g.wordPack?.label||'Full pool',wordPoolSize:g.wordPack?.poolSize||WORDS.length,wordCategoriesUsed:g.wordPack?.categoriesUsed||[],builtinWordLevel:g.wordPack?.builtinWordLevel||'mixed',humanId:g.humanId,firstTeam:g.firstTeam,moveNo:g.moveNo,lastAction:g.lastAction,log:g.log.slice(-30),codenamesSeats:g.seats.map(s=>({id:s.id,name:s.name,isBot:!!s.isBot,team:seatTeam(s)||null,role:seatRole(s)||null,side:seatSide(s)})),isYouSolo:!!(g.solo&&id===g.humanId),};
}
module.exports={WORDS,WORD_GROUPS,TAG_ALIASES,WORD_LIST_PRESETS,BUILTIN_WORD_LEVELS,normalizeBuiltinWordLevel,builtinWordLevel,wordsForBuiltinLevel,createGame,apply,publicState,botMove,currentActor,eligibleIds,makeDuetKeys,makeClassicKey,classicAssassinIndex,wordCategoryOverlap,pickMostIrrelevant,bestBotClue,botGuessIndex,parseCustomWords,resolveWordPack,validCategories,wordsForCategories};
