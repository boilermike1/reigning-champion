// The suggested challengers. Everyone sees the same ones on a given day, and they change at midnight in Chicago.
const POOL = ['Ten thousand bees', 'A revolving door', 'T. rex on roller skates', 'The concept of Mondays',
  'A shark in a bow tie', 'A very patient snail', 'The Moon', 'A haunted vending machine',
  'Octopus with eight swords', 'A slightly damp sock', 'An angry thundercloud', 'A tax audit',
  'A raccoon with a plan', 'A runaway shopping cart', 'A knight made of cheese', 'A cactus that wants a hug',
  'A walrus on a unicycle', 'The last slice of pizza', 'A grumpy volcano', 'A very long escalator',
  'A llama with a megaphone', 'A bowling ball with ambition', 'Quicksand', 'A wizard with no batteries',
  'A flock of umbrellas', 'A moose in a canoe', 'Static electricity', 'A suspicious sandwich',
  'A penguin with a briefcase', 'A bouncy castle', 'The smell of fresh bread', 'A robot afraid of stairs',
  'A hedgehog in a tank', 'A leaky garden hose', 'A sleepy dragon', 'Déjà vu',
  'A crab with a crown', 'An overconfident ladder', 'A giant magnet', 'The world\'s loudest yawn',
  'A goat on a trampoline', 'A tornado of socks', 'A polite ghost', 'A wheel of cheese going downhill',
  'A sloth with a jetpack', 'A folding chair', 'Gravity', 'A pancake the size of a car',
  'A squirrel in chain mail', 'A stubborn jar lid', 'A black hole on vacation', 'An unread instruction manual',
  'A flamingo in rain boots', 'A piano with wheels', 'Low tide', 'A gnome with a leaf blower',
  'A platypus detective', 'A tangled ball of string lights', 'A nervous iceberg', 'A group project',
  'A swarm of rubber ducks', 'A mop with a grudge', 'The northern lights', 'A cowboy riding a tortoise',
  'A chameleon in a plaid suit', 'A rogue lawn sprinkler', 'A snowman in July', 'A 40-minute hold song',
  'A beaver with power tools', 'A trapdoor', 'A drawbridge with opinions', 'A viking in a bathtub',
  'An owl with a stopwatch', 'A tub of wet cement', 'A comet with a sense of humor', 'Stage fright',
  'A kangaroo with boxing gloves', 'A runaway hot air balloon', 'A very sticky honey jar', 'A knight on a rocking horse',
  'A pigeon with a map', 'An office chair on a hill', 'Fog', 'A samurai made of origami',
  'A hippo in a tutu', 'A grandfather clock', 'A meteor shower', 'A broken umbrella',
  'An electric eel in a teapot', 'A marching band', 'The concept of Fridays', 'A bear with a leaf umbrella',
  'A turtle with a turbo engine', 'A wall of bubble wrap', 'A sandstorm', 'A chess piece out for revenge',
  'An ostrich in high-tops', 'A disco ball', 'A long line at the post office', 'A genie with one wish left',
  'Two raccoons in a trench coat', 'A garden gnome army', 'A tidal wave of soup', 'A spare key',
  'A yeti with a hair dryer', 'A stack of pancakes', 'Silence', 'A lighthouse on legs',
  'A lobster with oven mitts', 'A pothole', 'A solar eclipse', 'A mime behind a real wall',
  'A narwhal with a fencing coach', 'A blanket fort', 'An avalanche of marshmallows', 'A plumber from space',
  'A beekeeper with no bees', 'A spinning top', 'Jet lag', 'A phoenix with a cold'];

// One of these is offered each day too. Empty means no one in particular.
const FEATURED = [];

const PER_DAY = 4;
const DAY_ONE = Date.UTC(2026, 11, 23) / 864e5;
const chicago = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });

// Four from the pool plus a featured one. Any that can't enter right now are swapped for others further down the list.
export function ideas(taken, now = Date.now()) {
  const day = Math.max(0, Date.parse(chicago.format(now)) / 864e5 - DAY_ONE), out = new Set(taken.map((n) => n.toLowerCase()));
  const from = (list, start, count) => {
    const picks = [], used = new Set();
    for (let i = 0; i < list.length && picks.length < count; i++) {
      // Swaps come from halfway around the list, so tomorrow's picks stay fresh.
      const k = (start + i + (i < count ? 0 : list.length >> 1)) % list.length;
      if (!used.has(k) && !out.has(list[k].toLowerCase())) picks.push(list[k]);
      used.add(k);
    }
    return picks;
  };
  return [...from(FEATURED, day, 1), ...from(POOL, day * PER_DAY, PER_DAY)];
}
