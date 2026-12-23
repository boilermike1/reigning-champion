// Emoji stand-ins for a challenger while it is being typed, before Claude picks better ones.
// Words come from the emoji's Unicode names, plus extras.
const WORDS = {
  abacus:'🧮', accordion:'🪗', aerial:'🚡', africa:'🌍', aid:'🦻', airplane:'🛬', alarm:'⏰', alien:'👽', ambulance:'🚑', amphora:'🏺', amulet:'🧿',
  anchor:'⚓', angry:'😠', anguished:'😧', ant:'🐜', antenna:'📶', ants:'🐜', apple:'🍎', arm:'🦾', articulated:'🚛', artist:'🎨', arts:'🎭', asia:'🌏',
  astonished:'😲', aubergine:'🍆', audit:'🧾', australia:'🌏', auto:'🛺', automated:'🏧', automobile:'🚗', avocado:'🥑', axe:'🪓', bacon:'🥓',
  bactrian:'🐫', badge:'📛', badger:'🦡', badminton:'🏸', bag:'💰', bagel:'🥯', baggage:'🛄', baguette:'🥖', ball:'⚽', ballet:'🩰', balloon:'🎈',
  banana:'🍌', bandage:'🩹', banjo:'🪕', barber:'💈', baseball:'⚾', basket:'🧺', basketball:'🏀', bat:'🦇', bathtub:'🛁', battery:'🔋', bear:'🐻',
  beaver:'🦫', bee:'🐝', beer:'🍺', beetle:'🪲', bell:'🔔', bento:'🍱', beverage:'☕', biceps:'💪', bicycle:'🚲', bicycles:'🚳', bicyclist:'🚴',
  billiards:'🎱', bird:'🐦', birthday:'🎂', bison:'🦬', blowfish:'🐡', blueberries:'🫐', boar:'🐗', bolt:'🔩', bomb:'💣', bone:'🦴', book:'📕',
  bookmark:'🔖', books:'📚', boomerang:'🪃', boot:'🥾', bottle:'🧴', bouquet:'💐', bowl:'🍜', bowling:'🎳', bowtie:'🎀', box:'📦', boxing:'🥊',
  brain:'🧠', bread:'🍞', brick:'🧱', bridge:'🌉', briefcase:'💼', broccoli:'🥦', bubble:'🧋', bucket:'🪣', buffalo:'🐃', bug:'🐛', bulb:'💡',
  bullet:'🚅', burger:'🍔', burrito:'🌯', bus:'🚌', but:'😥', butter:'🧈', butterfly:'🦋', cableway:'🚠', cactus:'🌵', cake:'🎂', calendar:'📅',
  camel:'🐪', camera:'📷', cancellation:'🔇', cancer:'♋', candy:'🍬', cane:'🦯', canned:'🥫', canoe:'🛶', cap:'🧢', capricorn:'♑', car:'🚗', card:'💳',
  cards:'🎴', carousel:'🎠', carp:'🎏', carpentry:'🪚', carrot:'🥕', cars:'🚨', cart:'🛒', castle:'🏯', cat:'🐈', ceremony:'🎑', chair:'🪑', chart:'📊',
  check:'✅', cheering:'📣', cheese:'🧀', cherries:'🍒', chestnut:'🌰', chick:'🐣', chicken:'🐔', chime:'🎐', chocolate:'🍫', chopsticks:'🥢',
  christmas:'🎅', cinema:'🎦', circus:'🎪', cityscape:'🌆', claim:'🛄', clapper:'🎬', clinking:'🥂', clipboard:'📋', clock:'⏰', closet:'🚾', cloud:'☁️',
  clover:'🍀', clown:'🤡', coaster:'🎢', coat:'🧥', cockroach:'🪳', cocktail:'🍸', coconut:'🥥', coffee:'☕', coin:'🪙', compass:'🧭', component:'🦲',
  computer:'💻', confetti:'🎊', confounded:'😖', confused:'😕', construction:'👷', control:'🛂', convenience:'🏪', cooked:'🍚', cookie:'🍪', cooking:'🍳',
  cork:'🍾', cover:'📔', cow:'🐄', crab:'🦀', cracker:'🍘', cream:'🍦', credit:'💳', crescent:'🌙', cricket:'🦗', crocodile:'🐊', croissant:'🥐',
  cross:'❌', crown:'👑', crying:'😢', crystal:'🔮', cube:'🧊', cucumber:'🥒', cup:'🥤', cupcake:'🧁', curl:'📃', curling:'🥌', curly:'➰', currency:'💱',
  curry:'🍛', custard:'🍮', customs:'🛃', cut:'🥩', cyclone:'🌀', dancer:'💃', dango:'🍡', deciduous:'🌳', decoration:'🎍', decorative:'📔', deer:'🦌',
  delicious:'😋', delivery:'🚚', department:'🏬', departure:'🛫', design:'🍥', die:'🎲', dino:'🦕', dinosaur:'🦖', direct:'🎯', disappointed:'😞',
  disc:'💿', disguised:'🥸', dish:'🧫', disk:'💾', diving:'🤿', diya:'🪔', dizzy:'😵', dna:'🧬', dodo:'🦤', dog:'🐕', dolls:'🎎', dolphin:'🐬',
  donkey:'🫏', donut:'🍩', door:'🚪', dot:'🔯', doughnut:'🍩', dragon:'🐉', dress:'👗', drink:'🍹', dromedary:'🐪', drooling:'🤤', droplet:'💧',
  drops:'☔', drum:'🪘', drumsticks:'🥁', duck:'🦆', dumpling:'🥟', dusk:'🌆', dvd:'📀', eagle:'🦅', ear:'👂', earth:'🌎', egg:'🥚', electric:'💡',
  elephant:'🐘', elevator:'🛗', elf:'🧝', email:'📧', emblem:'🔱', emoji:'🦲', engine:'🚒', entry:'⛔', envelope:'📨', europe:'🌍', european:'🏤',
  evergreen:'🌲', evil:'🙈', exchange:'💱', exclamation:'❕', exploding:'🤯', expressionless:'😑', extinguisher:'🧯', extraterrestrial:'👽', eye:'🤪',
  eyebrow:'🤨', eyeglasses:'👓', eyes:'👀', factory:'🏭', fairy:'🧚', falafel:'🧆', fallen:'🍂', father:'🎅', fax:'📠', fear:'😱', fearful:'😨',
  feather:'🪶', fencer:'🤺', ferris:'🎡', field:'🏑', file:'📁', fire:'🔥', firecracker:'🧨', firework:'🎇', fireworks:'🎆', fish:'🐟', fishing:'🎣',
  fist:'✊', flamingo:'🦩', flash:'📸', flat:'🥿', flatbread:'🫓', flexed:'💪', flood:'🌊', floor:'🤣', floppy:'💾', flower:'💮', flowing:'⏳',
  flushed:'😳', fluttering:'🍃', fly:'🪰', flying:'🛸', foggy:'🌁', folder:'📁', fondue:'🫕', food:'🍲', foot:'🦶', football:'🏈', footprints:'👣',
  fork:'🍴', fortune:'🥠', fountain:'⛲', four:'🍀', fox:'🦊', freezing:'🥶', french:'🍟', fridge:'🧊', fried:'🍤', fries:'🍟', frog:'🐸', frowning:'🙁',
  fuel:'⛽', fuji:'🗻', full:'🌝', game:'🎮', garden:'🏡', garlic:'🧄', geese:'🪿', gem:'💎', gemini:'♊', genie:'🧞', gesture:'🙆', ghost:'👻', gift:'🧧',
  giraffe:'🦒', glass:'🍷', glasses:'👓', globe:'🌎', glove:'🥊', gloves:'🥊', glowing:'🌟', goal:'🥅', goat:'🐐', goblin:'👺', goggles:'🥽', good:'🙅',
  goose:'🪿', gorilla:'🦍', graduation:'🎓', grandma:'👵', grapes:'🍇', green:'🥬', grimacing:'😬', grinning:'😀', guide:'🦮', guitar:'🎸', hair:'🦳',
  haircut:'💇', halo:'😇', hamburger:'🍔', hammer:'🔨', hamster:'🐹', hat:'🎩', hatching:'🐣', haunted:'👻', head:'🤕', headphone:'🎧', headstone:'🪦',
  hear:'🙉', hearing:'🦻', hedgehog:'🦔', heeled:'👠', helicopter:'🚁', helix:'🧬', helmet:'⛑️', herb:'🌿', hibiscus:'🌺', hiking:'🥾', hindu:'🛕',
  hippopotamus:'🦛', hit:'🎯', hocho:'🔪', hockey:'🏑', honey:'🍯', honeybee:'🐝', hook:'🪝', hoop:'🏀', horizontal:'🚥', horn:'📯', horns:'😈',
  horse:'🐎', hospital:'🏥', hotel:'🏨', hourglass:'⌛', house:'🏠', hugging:'🫂', hurricane:'🌀', hushed:'😯', hut:'🛖', ice:'🧊', imp:'👿', inbox:'📥',
  incoming:'📨', index:'📇', ink:'🔏', izakaya:'🏮', jack:'🎃', japanese:'🎎', jeans:'👖', jellyfish:'🪼', jetpack:'🚀', jigsaw:'🧩', joy:'😂',
  juggling:'🤹', kangaroo:'🦘', key:'🔑', keyboard:'🎹', kimono:'👘', king:'🤴', kite:'🪁', kitten:'🐈', kiwifruit:'🥝', knife:'🔪', knight:'🛡️',
  knot:'🪢', koala:'🐨', lab:'🥼', lacrosse:'🥍', ladder:'🪜', lady:'🐞', lamp:'🪔', lantern:'🎃', laser:'🔦', last:'🌜', laughing:'🤣', lava:'🌋',
  leaf:'🍁', leafy:'🥬', ledger:'📒', leg:'🦵', lemon:'🍋', leo:'♌', leopard:'🐆', liberty:'🗽', libra:'♎', lightning:'⚡', lion:'🦁', lizard:'🦎',
  llama:'🦙', lobster:'🦞', lock:'🔒', locomotive:'🚂', lollipop:'🍭', long:'🪘', look:'😤', loop:'➰', lorry:'🚛', lotion:'🧴', loudly:'😭',
  loudspeaker:'📢', luggage:'🛅', lungs:'🫁', lying:'🤥', machine:'🎰', mage:'🧙', magic:'🪄', magnet:'🧲', magnifying:'🔍', maize:'🌽', mammoth:'🦣',
  mango:'🥭', mans:'👞', manual:'🦽', maple:'🍁', martial:'🥋', mask:'🤿', massage:'💆', mate:'🧉', meat:'🥩', mechanical:'🦾', medal:'🥇', medical:'😷',
  meeting:'📅', megaphone:'📣', melon:'🍈', memo:'📝', meridians:'🌐', mermaid:'🧜', metro:'🚇', microbe:'🦠', microphone:'🎤', microscope:'🔬',
  middle:'🔯', military:'🪖', milk:'🥛', milky:'🌌', minibus:'🚐', minidisc:'💽', mirror:'🪞', mobile:'📱', mode:'📳', monday:'📅', mondays:'📅',
  money:'💰', monkey:'🐒', monocle:'🧐', monorail:'🚝', monster:'👾', moon:'🌕', moose:'🫎', mop:'🧹', mosquito:'🦟', mother:'🤶', motor:'🛵',
  motorized:'🦼', mount:'🗻', mountain:'🚞', mountains:'🌄', mouse:'🐁', mouth:'👄', movie:'🎥', moyai:'🗿', mug:'🍺', mugs:'🍻', multiple:'🎶',
  musical:'🎵', name:'📛', nauseated:'🤢', nazar:'🧿', necktie:'👔', needle:'🪡', nerd:'🤓', nesting:'🪆', net:'🥅', neutral:'😐', newspaper:'📰',
  night:'🌉', ninja:'🥷', nose:'👃', note:'🎵', notebook:'📓', notes:'🎶', nut:'🔩', ocean:'🌊', octopus:'🐙', oden:'🍢', off:'📴', office:'🏢',
  officer:'👮', ogre:'👹', older:'🧓', olive:'🫒', oncoming:'🚍', onion:'🧅', ophiuchus:'⛎', optical:'💿', orange:'📙', orangutan:'🦧', ornament:'❓',
  ostrich:'🐦', otter:'🦦', out:'😛', outbox:'📤', overheated:'🥵', owl:'🦉', oyster:'🦪', package:'📦', paddle:'🏓', page:'📄', pager:'📟', palette:'🎨',
  palm:'🌴', palms:'🤲', pan:'🥘', pancakes:'🥞', panda:'🐼', paper:'🧻', paperclip:'📎', parachute:'🪂', parrot:'🦜', party:'🎉', passport:'🛂',
  paw:'🐾', peach:'🍑', peacock:'🦚', peanuts:'🥜', pear:'🍐', pedestrian:'🚶', pedestrians:'🚷', pen:'🔏', penguin:'🐧', pensive:'😔', people:'🫂',
  pepper:'🫑', performing:'🎭', persevering:'😣', petri:'🧫', phone:'📱', phones:'📵', piano:'🎹', pickup:'🛻', piece:'🩱', pig:'🐖', pigeon:'🐦',
  pile:'💩', pin:'🧷', pinata:'🪅', pine:'🎍', pineapple:'🍍', pirate:'🏴‍☠️', pisces:'♓', pizza:'🍕', placard:'🪧', plane:'✈️', planet:'🪐', plant:'🪴',
  playing:'🎴', pleading:'🥺', plug:'🔌', plunger:'🪠', pointed:'🔯', pole:'💈', police:'👮', polo:'🤽', poo:'💩', poodle:'🐩', popcorn:'🍿', popper:'🎉',
  popping:'🍾', postal:'📯', postbox:'📮', pot:'🍯', potato:'🥔', potted:'🪴', pouch:'👝', poultry:'🍗', pouting:'😡', present:'🎁', pretzel:'🥨',
  prince:'🤴', princess:'👸', printer:'🖨️', prints:'🐾', probing:'🦯', puck:'🏒', pump:'⛽', puppy:'🐕', purse:'👛', pushpin:'📌', puzzle:'🧩',
  quarter:'🌛', queen:'👸', question:'❓', rabbit:'🐇', raccoon:'🦝', racing:'🏇', racquet:'🎾', radio:'📻', rail:'🚈', railway:'🚞', rain:'☔',
  rainbow:'🌈', ram:'🐏', rat:'🐀', razor:'🪒', receipt:'🧾', receiver:'📞', recreational:'🚙', red:'🍎', relieved:'😌', revolving:'🚨', rex:'🦖',
  rhinoceros:'🦏', ribbon:'🎀', rice:'🍙', rickshaw:'🛺', ring:'💍', ringed:'🪐', roasted:'🍠', robot:'🤖', robotic:'🤖', rock:'🪨', rocket:'🚀',
  roll:'🧻', rollerskates:'🛼', rolling:'🤣', rooster:'🐓', rose:'🌹', round:'📍', rowboat:'🚣', rugby:'🏉', ruler:'📏', runner:'🏃', running:'🎽',
  safety:'🦺', sagittarius:'♐', sailboat:'⛵', sake:'🍶', salad:'🥗', salt:'🧂', sand:'⏳', sandal:'🩴', sandwich:'🥪', santa:'🎅', sari:'🥻', sash:'🎽',
  satchel:'🎒', satellite:'📡', saucer:'🛸', sauropod:'🦕', savouring:'😋', saw:'🪚', saxophone:'🎷', scarf:'🧣', school:'🏫', scooter:'🛴', score:'🎼',
  scorpion:'🦂', scorpius:'♏', screaming:'😱', screwdriver:'🪛', scroll:'📜', sea:'🌊', seagull:'🐦', seal:'🦭', seat:'💺', see:'🙈', seedling:'🌱',
  selfie:'🤳', sewing:'🪡', shaker:'🧂', shallow:'🥘', shark:'🦈', shaved:'🍧', sheep:'🐑', shell:'🐚', ship:'🚢', shirt:'👕', shocked:'🤯', shoe:'👟',
  shoes:'🩰', shooting:'🌠', shopping:'🛒', shortcake:'🍰', shorts:'🩳', shower:'🚿', shrimp:'🦐', shrug:'🤷', shuttlecock:'🏸', six:'🔯', skate:'🛼',
  skateboard:'🛹', skates:'🛼', ski:'🎿', skull:'💀', skunk:'🦨', sled:'🛷', sleeping:'🛌', sleepy:'😪', slice:'🍕', slightly:'🙁', slot:'🎰', sloth:'🦥',
  smile:'😼', smiling:'🙂', smirking:'😏', snail:'🐌', snake:'🐍', sneezing:'🤧', snow:'❄️', snowboarder:'🏂', snowman:'⛄', soap:'🧼', soccer:'⚽',
  sock:'🧦', socks:'🧦', softball:'🥎', sound:'🔉', spaghetti:'🍝', sparkler:'🎇', sparkles:'✨', speak:'🙊', speaker:'🔈', speech:'💬', speedboat:'🚤',
  spider:'🕷️', spiral:'🐚', sponge:'🧽', spool:'🧵', spoon:'🥄', sports:'🏅', spouting:'🐳', spreadsheet:'📊', squid:'🦑', squirrel:'🐿️', star:'⭐',
  stars:'🌃', station:'🚉', statue:'🗽', steam:'🚂', steaming:'🍜', stethoscope:'🩺', stick:'🥍', stone:'💎', stop:'🚏', store:'🏪', storm:'⛈️',
  straight:'📏', straw:'🥤', strawberry:'🍓', streamer:'🎏', stroke:'🔇', stuck:'😛', stuffed:'🥙', sun:'☀️', sunflower:'🌻', sunglasses:'🕶️',
  sunrise:'🌅', sunset:'🌇', superhero:'🦸', supervillain:'🦹', surfer:'🏄', sushi:'🍣', suspension:'🚟', swan:'🦢', sweat:'😓', sweet:'🍠', swimmer:'🏊',
  swimsuit:'🩱', swirl:'🍥', sword:'🗡️', swords:'🗡️', table:'🏓', tabs:'📑', taco:'🌮', takeout:'🥡', tamale:'🫔', tanabata:'🎋', tangerine:'🍊',
  tank:'🚜', taurus:'♉', tax:'🧾', taxi:'🚕', tea:'🧋', teapot:'🫖', tear:'📆', tears:'😂', teddy:'🧸', telephone:'📞', telescope:'🔭', television:'📺',
  teller:'🏧', temple:'🛕', tennis:'🎾', tent:'⛺', test:'🧪', thermometer:'🤒', thinking:'🤔', thong:'🩴', thought:'💭', thread:'🧵', thunder:'⛈️',
  thundercloud:'⛈️', ticket:'🎫', tie:'👔', tiger:'🐅', tightly:'😆', tired:'😫', toaster:'🍞', together:'🤲', tokyo:'🗼', tomato:'🍅', tongue:'👅',
  toolbox:'🧰', tooth:'🦷', toothbrush:'🪥', torch:'🔦', tornado:'🌪️', tower:'🗼', tractor:'🚜', traffic:'🚥', train:'🚂', tram:'🚊', tramway:'🚡',
  trap:'🪤', tray:'📤', tree:'🌲', trend:'📈', trex:'🦖', triangular:'📐', trident:'🔱', triumph:'😤', trolley:'🛒', trolleybus:'🚎', trophy:'🏆',
  tropical:'🍹', truck:'🚚', trumpet:'🎺', tsunami:'🌊', tube:'🧪', tulip:'🌷', tumbler:'🥃', turkey:'🦃', turtle:'🐢', ufo:'🛸', umbrella:'🌂',
  unamused:'😒', uneven:'🥴', unicorn:'🦄', uniform:'🥋', upside:'🙃', vampire:'🧛', vehicle:'🚙', veil:'👰', vending:'🏧', vertical:'🚦', vest:'🦺',
  vibration:'📳', video:'🎮', videocassette:'📼', viewing:'🎑', violin:'🎻', virgo:'♍', volcano:'🌋', volleyball:'🏐', vomiting:'🤮', waffle:'🧇',
  wand:'🪄', wasp:'🐝', wasps:'🐝', watch:'⌚', water:'💧', watermelon:'🍉', wave:'🌊', waves:'🔊', wavy:'🥴', way:'🌌', weary:'😩', wedding:'💒',
  wedge:'🧀', whale:'🐋', wheel:'🎡', wheelchair:'🦼', wilted:'🥀', wind:'🎐', window:'🪟', wine:'🍷', wings:'💸', winking:'😉', without:'😶',
  wizard:'🧙', wolf:'🐺', wood:'🪵', worm:'🪱', worried:'😟', wrapped:'🎁', wrench:'🔧', wrestlers:'🤼', wry:'😼', yarn:'🧶', yawning:'🥱', zebra:'🦓',
  zipper:'🤐', zombie:'🧟',
};

const find = (w) => Object.hasOwn(WORDS, w) ? WORDS[w] : w.endsWith('s') && Object.hasOwn(WORDS, w.slice(0, -1)) ? WORDS[w.slice(0, -1)] : w.endsWith('es') && Object.hasOwn(WORDS, w.slice(0, -2)) ? WORDS[w.slice(0, -2)] : null;
const COUNT = /^(\d+|two|three|four|five|six|seven|eight|nine|ten|many|several)$/;
const PLACES = { with: 'held', holding: 'held', carrying: 'held', using: 'held', wearing: 'head', in: 'head', on: 'feet', riding: 'feet', and: 'around' };

// "Octopus with eight swords" -> { main: octopus, amount: 'one', extras: [sword, held] }. Null when no word fits.
export function guessArt(name) {
  const words = name.toLowerCase().normalize('NFD').replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  let main = null, place = null, group = false; const extras = [], head = [];
  for (const w of words) {
    if (Object.hasOwn(PLACES, w)) { if (main) { place = PLACES[w]; group = false; } continue; }
    if (COUNT.test(w)) group = true;
    if (!place) head.push(w);
    const e = find(w);
    if (!e) continue;
    if (!place) main = e;
    else if (e !== main && extras.length < 3 && !extras.some((x) => x.emoji === e)) extras.push({ emoji: e, place: group ? 'around' : place });
  }
  if (!main) return null;
  const count = head.join(' ');
  const amount = /\b(\d{2,}|dozens?|hundreds?|thousands?|millions?|swarm|army|flock|horde|infinite)\b/.test(count) ? 'many' : /\b([2-9]|two|three|four|five|six|seven|eight|nine|ten|few|several|pack|gang|team|pair)\b/.test(count) ? 'few' : 'one';
  return { main, amount, extras };
}
