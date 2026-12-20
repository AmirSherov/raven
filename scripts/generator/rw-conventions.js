// Standard English Conventions: Boundaries and Form, Structure, and Sense.
// Each entry is a hand-written sentence; the rule type decides how the four choices are built, so exactly
// one choice is grammatical. Entries are selected by index (not at random) to avoid repeats within a skill.
const L = (k) => String.fromCharCode(65 + k);
function arrange(rng, correct, ds) {
  const items = [correct, ...ds].map((t, slot) => ({ t, slot }));
  const order = rng.shuffle(items);
  return { choices: order.map((o) => o.t), answer: order.findIndex((o) => o.slot === 0), letterOf: (s) => L(order.findIndex((o) => o.slot === s)) };
}
function check(correct, ds) {
  const all = [correct, ...ds];
  if (new Set(all).size !== 4) throw new Error(`conventions: duplicate choices ${JSON.stringify(all)}`);
}
const PROMPT = 'Which choice completes the text so that it conforms to the conventions of Standard English?';

// ============================================================ BOUNDARIES
// Two independent clauses: [first clause ending with word w | second clause starting with word f, rest]
const IC = [
  ['Some desert frogs survive droughts by burrowing underground and sealing themselves in a cocoon of shed', 'skin', 'they', 'can remain buried this way for more than a year.'],
  ['The architect Zaha Hadid was known for buildings with sweeping, fluid', 'curves', 'her', 'designs often seemed to defy the rigid geometry of traditional architecture.'],
  ['In the 1960s, researchers began drilling cores from the ice sheets of Greenland and', 'Antarctica', 'these', 'cores preserve a record of Earth\'s climate stretching back hundreds of thousands of years.'],
  ['The Japanese art of kintsugi repairs broken pottery with lacquer mixed with powdered', 'gold', 'the', 'repaired cracks are highlighted rather than hidden.'],
  ['Leafcutter ants do not eat the leaves they carry back to their', 'nests', 'instead,', 'they use the leaves to grow a fungus that serves as their food.'],
  ['The first public library in the United States to lend books to children opened in 1803 in Salisbury,', 'Connecticut', 'its', 'founder, Caleb Bingham, donated 150 books to start the collection.'],
  ['Saturn\'s moon Enceladus sprays jets of water vapor from cracks near its south', 'pole', 'scientists', 'believe the water comes from an ocean beneath the moon\'s icy crust.'],
  ['Composer Florence Price wrote more than 300 works during her', 'career', 'her', 'Symphony in E Minor was the first symphony by a Black woman to be performed by a major American orchestra.'],
  ['Lichens are not single organisms but partnerships between fungi and algae or', 'bacteria', 'the', 'fungus provides structure, while its partner produces food through photosynthesis.'],
  ['The ancient city of Great Zimbabwe was built without', 'mortar', 'its', 'massive granite walls are held together by the precise fitting of the stones alone.'],
  ['Many migrating birds fly at night, when the air is cooler and calmer and predators are less', 'active', 'some', 'species navigate partly by the patterns of the stars.'],
  ['The novelist Chinua Achebe wrote in English rather than in his first language,', 'Igbo', 'he', 'argued that English could be reshaped to carry African experience.'],
  ['Engineers in the Netherlands have built floating homes that rise and fall with the', 'water', 'these', 'homes are designed to remain safe even during major floods.'],
  ['Sea otters wrap themselves in strands of kelp before they', 'sleep', 'the', 'kelp anchors them so that they do not drift away.'],
  ['The Rosetta Stone, discovered in 1799, carries the same decree written in three', 'scripts', 'its', 'Greek text allowed scholars to decipher Egyptian hieroglyphs.'],
  ['Mount Everest grows a few millimeters taller each', 'year', 'the', 'collision of the Indian and Eurasian tectonic plates continues to push the mountain upward.'],
];
// Colon before a list or explanation: [clause ending with w, first word after, rest]
const COLON = [
  ['The traditional Mongolian ger is built from just a few', 'materials', 'a', 'wooden frame, layers of felt, and a canvas cover.'],
  ['Marie Curie received Nobel Prizes in two different', 'fields', 'physics', 'in 1903 and chemistry in 1911.'],
  ['The recipe calls for only three', 'ingredients', 'flour,', 'water, and salt.'],
  ['The researchers identified the main threat to the island\'s nesting', 'seabirds', 'invasive', 'rats that eat their eggs.'],
  ['The museum\'s new wing will house works from three', 'continents', 'Africa,', 'Asia, and South America.'],
  ['The ancient Olympic Games featured events still familiar', 'today', 'running,', 'wrestling, and the long jump.'],
  ['The expedition\'s success depended on one crucial piece of', 'equipment', 'a', 'radio that could reach the base camp through the storm.'],
  ['Honeybee colonies contain three types of', 'bees', 'a', 'queen, thousands of female workers, and a smaller number of male drones.'],
  ['The architect\'s design followed a single guiding', 'principle', 'every', 'room should receive natural light.'],
  ['Tide pools host a remarkable range of', 'creatures', 'sea', 'stars, anemones, crabs, and small fish.'],
  ['The poet\'s final collection explores two of her lifelong', 'concerns', 'memory', 'and the natural world.'],
  ['The committee reached a surprising', 'conclusion', 'the', 'old bridge was stronger than the proposed replacement would be.'],
  ['Early spacecraft relied on an unusual power', 'source', 'the', 'heat released by decaying plutonium.'],
  ['The students measured three properties of each water', 'sample', 'temperature,', 'acidity, and dissolved oxygen.'],
];
// Nonessential appositive opened with a comma (or dash) and needing a matching mark: [subject, opener, appositive ending with w, rest]
const APPOS = [
  ['Dorothy Hodgkin', ',', 'a British chemist who used X-rays to reveal the structure of molecules', 'won the Nobel Prize in Chemistry in 1964.'],
  ['The Atacama Desert', ',', 'one of the driest places on Earth', 'is home to several of the world\'s most powerful telescopes.'],
  ['Lin-Manuel Miranda', ',', 'the composer and lyricist of the musical Hamilton', 'spent about six years writing the show.'],
  ['The axolotl', '—', 'a salamander native to lakes near Mexico City', 'can regrow lost limbs and even parts of its heart.'],
  ['Wangari Maathai', ',', 'founder of the Green Belt Movement in Kenya', 'organized the planting of tens of millions of trees.'],
  ['The Voynich manuscript', ',', 'a fifteenth-century book written in an unknown script', 'has puzzled codebreakers for more than a century.'],
  ['Kirigami', '—', 'a variation of origami that involves cutting as well as folding paper', 'has inspired engineers designing flexible solar panels.'],
  ['Mae Jemison', ',', 'the first Black woman to travel into space', 'also trained as a physician and worked in the Peace Corps.'],
  ['The Okavango Delta', ',', 'a vast inland wetland in Botswana', 'floods each year with water from rains that fell months earlier in Angola.'],
  ['Hedy Lamarr', ',', 'a film star of the 1930s and 1940s', 'co-invented a radio technology that later contributed to wireless communication.'],
  ['The tuatara', '—', 'a reptile found only in New Zealand', 'belongs to a lineage that dates back more than 200 million years.'],
  ['Gwendolyn Brooks', ',', 'the first Black writer to win a Pulitzer Prize', 'published her first poetry collection in 1945.'],
  ['The Svalbard Global Seed Vault', ',', 'a storage facility carved into an Arctic mountain', 'holds more than one million samples of crop seeds.'],
  ['Alan Turing', ',', 'a mathematician whose work helped break wartime codes', 'proposed a famous test of machine intelligence in 1950.'],
];
// Essential appositive (title + name, no commas): [before, name, after]
const ESSENTIAL = [
  ['In 2021, Nigerian artist', 'Toyin Ojih Odutola', 'unveiled a series of large drawings exploring an imagined ancient civilization.'],
  ['The 2016 album by Colombian singer', 'Carlos Vives', 'blended traditional vallenato with pop rhythms.'],
  ['Award-winning marine biologist', 'Ayana Elizabeth Johnson', 'co-edited a collection of essays about climate solutions.'],
  ['Physicist', 'Chien-Shiung Wu', 'conducted a 1956 experiment that overturned a widely accepted law of physics.'],
  ['Japanese architect', 'Shigeru Ban', 'is known for building emergency shelters out of cardboard tubes.'],
  ['British primatologist', 'Jane Goodall', 'observed chimpanzees using twigs as tools in Tanzania in 1960.'],
  ['Brazilian photographer', 'Sebastião Salgado', 'spent eight years photographing remote landscapes for his project Genesis.'],
  ['Indian mathematician', 'Srinivasa Ramanujan', 'filled notebooks with thousands of results, many of which were proven only after his death.'],
  ['American astronaut', 'Sally Ride', 'became the first American woman in space in 1983.'],
  ['The novel by Turkish author', 'Orhan Pamuk', 'describes the city of Istanbul through the memories of its narrator.'],
  ['Mexican painter', 'Frida Kahlo', 'created many self-portraits during her long recovery from a bus accident.'],
  ['Kenyan runner', 'Faith Kipyegon', 'set world records in both the 1,500-meter and 5,000-meter races in 2023.'],
  ['Korean American artist', 'Nam June Paik', 'is often called the founder of video art.'],
  ['Ghanaian engineer', 'Thomas Mensah', 'developed techniques that helped make fiber-optic cables practical to manufacture.'],
];
// Subject and verb separated by nothing: [subject ending with w, verb, rest]
const SUBJV = [
  ['The results of the ten-year study of urban', 'coyotes', 'suggest', 'that the animals have learned to avoid busy roads at rush hour.'],
  ['Each of the handwritten letters in the', 'archive', 'reveals', 'details about daily life in the nineteenth century.'],
  ['The tallest of the ancient sequoias in the', 'grove', 'measures', 'more than 80 meters from base to crown.'],
  ['The decision to restore the city\'s historic', 'tramline', 'was', 'made after years of public debate.'],
  ['A recent survey of public libraries across the', 'country', 'found', 'that many now lend tools, seeds, and musical instruments.'],
  ['The scientists who first described the deep-sea', 'fish', 'named', 'it after a character in a children\'s book.'],
  ['The oldest known musical instruments, flutes carved from bird', 'bones', 'date', 'back more than 40,000 years.'],
  ['Visitors to the botanical garden\'s new desert', 'greenhouse', 'can', 'see more than 300 species of cacti.'],
  ['The painting\'s unusual use of deep blue', 'pigment', 'suggests', 'that the artist had access to expensive materials.'],
  ['The town council\'s plan to convert the abandoned rail', 'line', 'calls', 'for a twelve-kilometer walking and cycling path.'],
  ['The method that the engineers developed for recycling solar', 'panels', 'recovers', 'nearly all of the silver they contain.'],
  ['The narrator of the novel\'s opening', 'chapter', 'turns', 'out to be a minor character who disappears halfway through the book.'],
  ['Several of the coral species studied by the research', 'team', 'showed', 'signs of recovery within two years of a bleaching event.'],
  ['The ability of octopuses to change the color and texture of their', 'skin', 'allows', 'them to blend almost perfectly into their surroundings.'],
];
// Introductory dependent clause or phrase: [intro ending with w, first word of main clause, rest]
const INTRO = [
  ['Although the trail was steep and covered in loose', 'rock', 'the', 'hikers reached the summit before noon.'],
  ['Because the river had flooded the main road for the third time that', 'spring', 'the', 'town council voted to build a new bridge on higher ground.'],
  ['When the first photographs of Earth taken from the Moon were', 'published', 'many', 'people were struck by how small and fragile the planet looked.'],
  ['After studying the ruins for more than a', 'decade', 'the', 'archaeologists concluded that the city had been abandoned gradually.'],
  ['To protect the fragile murals from', 'humidity', 'the', 'museum limits the number of visitors allowed in the tomb each day.'],
  ['Unlike most of her contemporaries, who wrote long and elaborate', 'novels', 'the', 'author published only short, spare stories.'],
  ['If the new vaccine performs as well in larger trials as it did in early', 'tests', 'it', 'could be approved for public use within two years.'],
  ['While searching for a new species of beetle in the', 'canopy', 'the', 'entomologist discovered an unknown orchid.'],
  ['Since the factory switched to solar', 'power', 'its', 'energy costs have fallen by nearly half.'],
  ['Once considered too dangerous for climbers, the north', 'face', 'the', 'mountain\'s steepest side, was first scaled in 1938.'],
  ['Though she trained as a', 'chemist', 'Rosalind Franklin', 'is best remembered for her X-ray images of DNA.'],
  ['As the glacier retreated over the past', 'century', 'it', 'exposed a forest that had been buried under ice for thousands of years.'],
  ['Even though the composer was nearly deaf by', '1818', 'he', 'continued to write some of his most celebrated music.'],
  ['By analyzing the chemical makeup of ancient tooth', 'enamel', 'researchers', 'can determine where a person grew up.'],
];
// Series with internal commas -> semicolons: [before, item1 ending with w, item2 start word, rest]
const SERIES = [
  ['The orchestra\'s spring tour includes stops in Lyon,', 'France', 'Turin,', 'Italy; and Geneva, Switzerland.'],
  ['The conference featured speakers from Nairobi,', 'Kenya', 'Lima,', 'Peru; and Hanoi, Vietnam.'],
  ['The museum\'s new exhibit displays a helmet from Sutton Hoo,', 'England', 'a', 'vase from Athens, Greece; and a mask from Teotihuacan, Mexico.'],
  ['The award committee included Ana Torres, a novelist from', 'Chile', 'Kenji Mori,', 'a poet from Japan; and Lena Berg, a critic from Sweden.'],
  ['The study compared three sites: Lake Malawi, in', 'Africa', 'Lake', 'Baikal, in Asia; and Lake Titicaca, in South America.'],
  ['The recipe was tested by three chefs: Omar Haddad, who runs a bakery in', 'Beirut', 'Grace', 'Kim, who teaches in Seoul; and Paolo Ricci, who cooks in Naples.'],
  ['The festival will screen films from Dakar,', 'Senegal', 'Manila,', 'the Philippines; and Montreal, Canada.'],
  ['The team\'s fieldwork took place in the Atacama Desert,', 'Chile', 'the', 'Namib Desert, Namibia; and the Gobi Desert, Mongolia.'],
  ['The panel included Maya Patel, an engineer at a solar', 'company', 'David', 'Osei, a city planner; and Ruth Klein, an economist.'],
  ['The archive holds letters dated March 3,', '1861', 'April', '12, 1861; and July 4, 1863.'],
  ['The expedition visited Ushuaia,', 'Argentina', 'Punta', 'Arenas, Chile; and Port Stanley, in the Falkland Islands.'],
  ['The new trains will connect Seville,', 'Spain', 'Porto,', 'Portugal; and Bordeaux, France.'],
  ['Finalists for the prize were Leila Aboulela, for her novel about', 'Sudan', 'Ian', 'McEwan, for a book set in London; and Jhumpa Lahiri, for a collection of essays.'],
  ['The researchers sampled soil from a vineyard in', 'Oregon', 'a', 'rice paddy in Thailand; and a wheat field in Kansas.'],
];
// Conjunctive adverb between independent clauses: [clause1 ending with w, adverb, clause2]
const CONJ = [
  ['The new battery design performed well in laboratory', 'tests', 'however', 'it failed after only a few weeks of use in electric buses.'],
  ['The novel was largely ignored when it was first published in', '1937', 'however', 'it is now considered a classic of American literature.'],
  ['Hummingbirds have the highest metabolic rate of any warm-blooded', 'animal', 'therefore', 'they must feed every few minutes during the day.'],
  ['The city expanded its network of bike lanes by 40', 'percent', 'consequently', 'the number of daily bicycle commuters nearly doubled.'],
  ['Some researchers believe the ancient wall was built for', 'defense', 'others', 'argue it marked a boundary for trade and taxation.'],
  ['The telescope\'s mirror was ground to the wrong', 'shape', 'as a result', 'its first images were blurry.'],
  ['The candidate\'s speech was well', 'received', 'nevertheless', 'her poll numbers did not improve in the following weeks.'],
  ['Many mushrooms are safe to eat and highly', 'nutritious', 'however', 'some closely resemble species that are deadly.'],
  ['The first steam engines were enormous and', 'inefficient', 'nonetheless', 'they transformed mining by pumping water out of deep shafts.'],
  ['The museum received a grant to digitize its photograph', 'collection', 'thus', 'researchers around the world can now study the images online.'],
  ['Sharks do not have bones', 'instead', 'instead', 'their skeletons are made of flexible cartilage.'],
  ['The region receives very little', 'rain', 'nevertheless', 'farmers there grow grapes, olives, and almonds.'],
  ['Early maps of the coastline were remarkably', 'accurate', 'in fact', 'some match modern satellite images to within a few hundred meters.'],
  ['The bridge was designed to sway slightly in strong', 'winds', 'otherwise', 'its steel cables could snap under the strain.'],
];
// Dash-enclosed interruption: [before, interruption ending with w, rest]
const DASH = [
  ['The comet—visible to the naked eye for only a few', 'weeks', 'will not return for another 6,000 years.'],
  ['The poet\'s notebooks—filled with drafts, sketches, and grocery', 'lists', 'reveal how carefully she revised each line.'],
  ['The new subway line—the first to open in the city in nearly fifty', 'years', 'carries more than 200,000 riders a day.'],
  ['The fossilized footprints—discovered by a hiker after a winter', 'storm', 'were made by a small dinosaur about 150 million years ago.'],
  ['Her first novel—written over seven years while she worked as a', 'nurse', 'won three major literary prizes.'],
  ['The festival\'s main stage—built entirely from recycled shipping', 'containers', 'can hold an audience of 5,000.'],
  ['The ancient recipe—found on a clay tablet from', 'Mesopotamia', 'describes a stew made with lamb, leeks, and garlic.'],
  ['The research vessel—equipped with sonar that can map the seafloor in fine', 'detail', 'set sail for the Southern Ocean in January.'],
  ['The violin—crafted in 1714 by Antonio', 'Stradivari', 'sold at auction for more than $15 million.'],
  ['The town\'s oldest building—a stone mill constructed in', '1702', 'now houses a small museum of local history.'],
  ['The experiment—repeated more than a hundred times over three', 'years', 'produced the same result every time.'],
  ['The island\'s only road—a narrow track carved into the', 'cliffs', 'is closed whenever high winds are forecast.'],
  ['The mural—painted by students over two', 'summers', 'covers the entire south wall of the library.'],
  ['The treaty—signed by twelve nations after months of', 'negotiation', 'established the world\'s largest marine protected area.'],
];

const B_TYPES = {
  ic: (e) => {
    const [c1, w, f, rest] = e;
    const correct = `${w}; ${f}`;
    const ds = [`${w}, ${f}`, `${w} ${f}`, `${w} and, ${f}`];
    return { passage: `${c1} ______ ${rest}`, correct, ds, why: `Both "${c1.split(' ').slice(0, 4).join(' ')} … ${w}" and "${f} ${rest.split(' ').slice(0, 4).join(' ')} …" are independent clauses. A semicolon is a standard way to join two independent clauses.`, no: ['it creates a comma splice: two independent clauses joined only by a comma.', 'it creates a run-on sentence: two independent clauses with no punctuation or conjunction between them.', 'a comma should come before, not after, a coordinating conjunction such as "and."'] };
  },
  colon: (e) => {
    const [c1, w, f, rest] = e;
    return { passage: `${c1} ______ ${rest}`, correct: `${w}: ${f}`, ds: [`${w}; ${f}`, `${w} ${f}`, `${w}, which ${f === f.toLowerCase() ? f : f.toLowerCase()}`].map((x) => x), why: `The first part is a complete clause, and what follows specifies or explains it. A colon is used to introduce such an elaboration or list.`, no: ['a semicolon must join two independent clauses, and what follows is not an independent clause.', 'without punctuation the sentence runs the clause directly into the elaboration, which is not standard.', 'adding "which" produces an ungrammatical sentence.'] };
  },
  appos: (e) => {
    const [subj, op, app, rest] = e;
    const words = app.split(' '); const w = words.pop(); const pre = words.join(' ');
    const close = op === ',' ? ',' : '—';
    const correct = `${w}${close}`;
    const ds = op === ',' ? [`${w}`, `${w};`, `${w}—`] : [`${w}`, `${w};`, `${w},`];
    return { passage: `${subj}${op === ',' ? ', ' : '—'}${pre} ${'______'} ${rest}`, correct, ds, why: `The phrase "${app}" is nonessential information inserted between the subject and the verb. Because it opens with ${op === ',' ? 'a comma' : 'a dash'}, it must close with ${op === ',' ? 'a comma' : 'a dash'}.`, no: ['the nonessential phrase must be closed with a matching punctuation mark.', 'a semicolon cannot separate a subject from its verb.', `the phrase opens with ${op === ',' ? 'a comma' : 'a dash'}, so closing it with ${op === ',' ? 'a dash' : 'a comma'} is inconsistent.`] };
  },
  essential: (e) => {
    const [b, name, after] = e;
    return { passage: `${b} ______ ${after}`, correct: name, ds: [`${name},`, `, ${name}`, `, ${name},`], why: `The name is essential: it identifies which ${b.split(' ').pop()} the sentence is about, so it should not be set off by commas.`, no: ['a single comma cannot separate the subject from its verb.', 'a comma should not separate the title from the name it identifies.', 'enclosing the name in commas treats essential information as if it were nonessential.'] };
  },
  subjv: (e) => {
    const [s, w, v, rest] = e;
    return { passage: `${s} ______ ${rest}`, correct: `${w} ${v}`, ds: [`${w}, ${v}`, `${w}; ${v}`, `${w}: ${v}`], why: `"${s} ${w}" is the subject and "${v}" is its verb. No punctuation should separate a subject from its verb.`, no: ['a comma should not separate a subject from its verb.', 'a semicolon is used between independent clauses, not between a subject and its verb.', 'a colon should not separate a subject from its verb.'] };
  },
  intro: (e) => {
    const [c1, w, f, rest] = e;
    const F = f.charAt(0).toUpperCase() + f.slice(1);
    return { passage: `${c1} ______ ${rest}`, correct: `${w}, ${f}`, ds: [`${w}; ${f}`, `${w}. ${F}`, `${w}: ${f}`], why: `"${c1} ${w}" is an introductory element, not an independent clause. A comma separates it from the main clause that follows.`, no: ['a semicolon must join two independent clauses, but the introductory element is not one.', 'a period would leave the introductory element as a sentence fragment.', 'a colon must follow an independent clause.'] };
  },
  series: (e) => {
    const [b, w, f, rest] = e;
    return { passage: `${b} ______ ${rest}`, correct: `${w}; ${f}`, ds: [`${w}, ${f}`, `${w} ${f}`, `${w}: ${f}`], why: 'The items in this list already contain commas, so semicolons are needed to separate the items, as the semicolon later in the sentence shows.', no: ['a comma here would make it unclear where one list item ends and the next begins.', 'without punctuation, the list items run together.', 'a colon does not separate items in a list.'] };
  },
  conj: (e) => {
    const [c1, w, adv, rest] = e;
    const A = adv;
    if (A === 'others') return { passage: `${c1} ______ ${rest}`, correct: `${w}; others`, ds: [`${w}, others`, `${w} others`, `${w}, and, others`], why: 'Both parts of the sentence are independent clauses, so they must be joined with a semicolon (or separated into two sentences).', no: ['it creates a comma splice.', 'it creates a run-on sentence.', 'the comma should precede "and," not follow it.'] };
    if (w === 'instead') {
      return { passage: `Sharks do not have ______ ${rest}`, correct: 'bones; instead,', ds: ['bones, instead,', 'bones; instead', 'bones instead,'], why: '"Instead" begins the second independent clause. A semicolon separates the clauses, and a comma follows the introductory adverb "instead."', no: ['it creates a comma splice.', 'a comma is needed after "instead" when it introduces the clause.', 'it creates a run-on sentence.'] };
    }
    return { passage: `${c1} ______ ${rest}`, correct: `${w}; ${A},`, ds: [`${w}, ${A},`, `${w}; ${A}`, `${w} ${A},`], why: `"${A}" introduces a second independent clause. A semicolon must separate the two clauses, and a comma follows "${A}."`, no: [`it creates a comma splice; "${A}" is not a conjunction and cannot join clauses with only a comma.`, `a comma is needed after the introductory "${A}."`, 'it creates a run-on sentence.'] };
  },
  dash: (e) => {
    const [b, w, rest] = e;
    return { passage: `${b.replace(/ \S+$/, '')} ______ ${rest}`, correct: `${b.split(' ').pop()} ${w}—`, ds: [`${b.split(' ').pop()} ${w},`, `${b.split(' ').pop()} ${w};`, `${b.split(' ').pop()} ${w}`], why: 'The interruption opens with a dash, so it must close with a matching dash before the sentence continues with its verb.', no: ['an interruption opened with a dash must close with a dash, not a comma.', 'a semicolon cannot separate a subject from its verb.', 'the interruption must be closed with a dash.'] };
  },
};

const B_LEVELS = [
  [['subjv', SUBJV], ['intro', INTRO], ['essential', ESSENTIAL]],
  [['ic', IC], ['appos', APPOS], ['colon', COLON]],
  [['conj', CONJ], ['series', SERIES], ['dash', DASH]],
];

function fromRule(rng, r) {
  check(r.correct, r.ds);
  const { choices, answer, letterOf } = arrange(rng, r.correct, r.ds);
  return {
    passage: r.passage, prompt: PROMPT, choices, answer,
    explanation: `Choice ${letterOf(0)} is the best answer. ${r.why} ${r.no.map((n, k) => `Choice ${letterOf(k + 1)} is incorrect because ${n}`).join(' ')}`,
  };
}

export function boundaries(rng, i, region, lvl) {
  const idx = Math.floor(i / 3);
  const [type, pool] = B_LEVELS[lvl][idx % 3];
  const e = pool[Math.floor(idx / 3) % pool.length];
  return fromRule(rng, B_TYPES[type](e));
}

// ============================================================ FORM, STRUCTURE, AND SENSE
// Subject–verb agreement: [sentence with ______, correct, [3 wrong], head noun, number]
const SV = [
  ['The collection of rare maps donated to the university ______ kept in a climate-controlled vault.', 'is', ['are', 'were', 'have been'], 'collection', 'singular'],
  ['The bones of the ancient whale, found in a desert far from any ocean, ______ that the region was once underwater.', 'show', ['shows', 'has shown', 'is showing'], 'bones', 'plural'],
  ['A team of engineers from three universities ______ designed a bridge that can be assembled in a single day.', 'has', ['have', 'were', 'are'], 'team', 'singular'],
  ['The paintings in the museum\'s newest gallery ______ the work of artists who lived along the Silk Road.', 'represent', ['represents', 'has represented', 'was representing'], 'paintings', 'plural'],
  ['The number of bird species recorded in the park ______ doubled since the wetlands were restored.', 'has', ['have', 'are', 'were'], 'number', 'singular'],
  ['Each of the poems in the collection ______ a different season.', 'describes', ['describe', 'have described', 'are describing'], 'Each', 'singular'],
  ['The migration patterns of the monarch butterfly ______ scientists for more than a century.', 'have fascinated', ['has fascinated', 'fascinates', 'was fascinating'], 'patterns', 'plural'],
  ['The flock of geese that nests on the island each spring ______ more than 4,000 birds.', 'includes', ['include', 'have included', 'are including'], 'flock', 'singular'],
  ['The results of the survey, which included responses from more than 10,000 households, ______ surprising.', 'were', ['was', 'is', 'has been'], 'results', 'plural'],
  ['The ability of certain frogs to survive being frozen ______ researchers who study organ preservation.', 'interests', ['interest', 'have interested', 'are interesting'], 'ability', 'singular'],
  ['The ruins of the city, buried for centuries under volcanic ash, ______ an extraordinary picture of daily life in ancient Rome.', 'provide', ['provides', 'has provided', 'is providing'], 'ruins', 'plural'],
  ['One of the oldest trees in the world, a bristlecone pine in California, ______ estimated to be nearly 5,000 years old.', 'is', ['are', 'were', 'have been'], 'One', 'singular'],
  ['The instructions for assembling the telescope ______ written in four languages.', 'are', ['is', 'was', 'has been'], 'instructions', 'plural'],
  ['The committee\'s list of recommendations for improving the city\'s parks ______ more trees, new benches, and better lighting.', 'includes', ['include', 'have included', 'are including'], 'list', 'singular'],
];
// Pronoun / possessive determiner: [sentence, correct, wrong[3], why]
const PRON = [
  ['The city council announced that ______ new budget would include funding for three additional libraries.', 'its', ['their', 'it\'s', 'they\'re'], 'The antecedent "city council" is a singular noun, so the singular possessive "its" is required.'],
  ['When the sea turtles reach the beach, ______ dig nests in the sand above the high-tide line.', 'they', ['it', 'she', 'one'], 'The antecedent "sea turtles" is plural, so the plural pronoun "they" is required.'],
  ['The museum reopened after renovations that doubled the size of ______ main gallery.', 'its', ['their', 'it\'s', 'its\''], 'The antecedent "museum" is singular, and the possessive form of "it" is "its" (no apostrophe).'],
  ['The researchers published ______ findings in a leading journal last spring.', 'their', ['its', 'there', 'they\'re'], 'The antecedent "researchers" is plural, so the plural possessive "their" is required.'],
  ['Each of the violinists brought ______ own instrument to the audition.', 'her', ['their', 'its', 'one\'s'], 'In this context, "each" refers to individual violinists; the sentence must use a singular personal pronoun such as "her."'],
  ['The company recalled thousands of bicycles after discovering a flaw in ______ brakes.', 'their', ['its', 'it\'s', 'there'], 'The pronoun refers to the plural noun "bicycles," whose brakes are flawed, so "their" is required.'],
  ['The octopus can change the color of ______ skin in less than a second.', 'its', ['their', 'it\'s', 'his'], 'The antecedent "octopus" is singular and not a person, so "its" is required.'],
  ['Many early astronomers believed that the planets moved in perfect circles around ______ star.', 'their', ['its', 'it\'s', 'they\'re'], 'The antecedent "planets" is plural, so the plural possessive "their" is required.'],
  ['The orchestra performed ______ final concert of the season to a sold-out audience.', 'its', ['their', 'it\'s', 'its\''], '"Orchestra" is a singular collective noun here, so the singular possessive "its" is required.'],
  ['Honeybees communicate with one another through dances that indicate where ______ can find food.', 'they', ['it', 'one', 'he'], 'The antecedent "honeybees" is plural, so "they" is required.'],
  ['The novel follows two sisters as ______ travel across the country in search of their father.', 'they', ['she', 'it', 'one'], 'The antecedent "two sisters" is plural, so "they" is required.'],
  ['The glacier has lost nearly half of ______ volume since 1950.', 'its', ['their', 'it\'s', 'its\''], 'The antecedent "glacier" is singular, so the possessive "its" is required.'],
  ['The students presented ______ research on local water quality at the regional science fair.', 'their', ['its', 'there', 'they\'re'], 'The antecedent "students" is plural, so "their" is required.'],
  ['The ancient city was abandoned when ______ water supply failed during a long drought.', 'its', ['their', 'it\'s', 'they\'re'], 'The antecedent "city" is singular, so "its" is required.'],
];
// Possessive / plural nouns: [sentence, correct, wrong[3], why]
const POSS = [
  ['The ______ discovery of a new species of frog was announced at a press conference in Lima.', 'biologist\'s', ['biologists', 'biologists\'s', 'biologist'], 'The discovery belongs to one biologist, so the singular possessive "biologist\'s" is required.'],
  ['All of the ______ uniforms were redesigned for the new season.', 'players\'', ['player\'s', 'players', 'players\'s'], 'The uniforms belong to many players, so the plural possessive "players\'" is required.'],
  ['The ______ roots can extend more than 30 meters from the trunk.', 'tree\'s', ['trees', 'trees\'s', 'tree'], 'The roots belong to one tree, so the singular possessive "tree\'s" is required.'],
  ['Several ______ have proposed new explanations for the cave paintings.', 'archaeologists', ['archaeologist\'s', 'archaeologists\'', 'archaeologist\'s\''], 'The sentence needs a simple plural noun as the subject; nothing is possessed, so no apostrophe is used.'],
  ['The two ______ findings contradicted each other, prompting a third study.', 'studies\'', ['study\'s', 'studies', 'studys\''], 'The findings belong to two studies, so the plural possessive "studies\'" is required.'],
  ['The ______ most famous painting was stolen in 1911 and recovered two years later.', 'museum\'s', ['museums', 'museums\'', 'museum'], 'The painting belongs to one museum, so the singular possessive "museum\'s" is required.'],
  ['Many ______ songs were passed down orally for generations before being written down.', 'sailors\'', ['sailor\'s', 'sailors', 'sailors\'s'], 'The songs belong to many sailors, so the plural possessive "sailors\'" is required.'],
  ['The ______ for the new bridge were displayed at the public library.', 'designs', ['design\'s', 'designs\'', 'designs\'s'], 'The sentence needs a simple plural noun; the designs do not possess anything, so no apostrophe is used.'],
  ['The ______ annual report showed that profits had risen for the fifth year in a row.', 'company\'s', ['companies', 'companys\'', 'companies\''], 'The report belongs to one company, so the singular possessive "company\'s" is required.'],
  ['The ______ nests were built high in the cliffs, safe from foxes.', 'seabirds\'', ['seabird\'s', 'seabirds', 'seabirds\'s'], 'The nests belong to many seabirds, so the plural possessive "seabirds\'" is required.'],
  ['The ______ decision surprised many observers, since it reversed an earlier ruling.', 'court\'s', ['courts', 'courts\'', 'court'], 'The decision belongs to one court, so the singular possessive "court\'s" is required.'],
  ['Dozens of ______ gathered outside the theater to see the actors arrive.', 'fans', ['fan\'s', 'fans\'', 'fans\'s'], 'The sentence needs a simple plural noun; the fans do not possess anything, so no apostrophe is used.'],
  ['The ______ wings beat up to 80 times per second.', 'hummingbird\'s', ['hummingbirds', 'hummingbirds\'s', 'hummingbird'], 'The wings belong to one hummingbird, so the singular possessive is required.'],
  ['The ______ shared goal was to reduce the city\'s energy use by a third.', 'volunteers\'', ['volunteer\'s', 'volunteers', 'volunteers\'s'], 'The goal is shared by many volunteers, so the plural possessive "volunteers\'" is required.'],
];
// Verb tense: [sentence, correct, wrong[3], why]
const TENSE = [
  ['In 1928, Alexander Fleming noticed that mold had killed the bacteria in one of his dishes, and he soon ______ that the mold produced a powerful antibacterial substance.', 'realized', ['realizes', 'will realize', 'has realized'], 'The sentence describes events completed in 1928 using past-tense verbs ("noticed"), so the simple past "realized" is required.'],
  ['Every autumn, millions of monarch butterflies ______ from Canada to central Mexico.', 'migrate', ['migrated', 'had migrated', 'will have migrated'], '"Every autumn" describes a recurring action, so the simple present "migrate" is required.'],
  ['By the time the rescue team arrived, the climbers ______ for nearly two days.', 'had been waiting', ['are waiting', 'will wait', 'wait'], 'The waiting happened before another past event ("arrived"), so the past perfect progressive "had been waiting" is required.'],
  ['Since 2010, the number of electric cars on the road ______ dramatically.', 'has increased', ['increased', 'had increased', 'will increase'], '"Since 2010" describes a change continuing up to the present, so the present perfect "has increased" is required.'],
  ['Next year, the observatory ______ a new telescope that will let astronomers study distant galaxies in unprecedented detail.', 'will install', ['installed', 'had installed', 'has installed'], '"Next year" indicates a future action, so "will install" is required.'],
  ['When the first transcontinental railroad was completed in 1869, it ______ the journey across the United States from months to about a week.', 'reduced', ['reduces', 'will reduce', 'has reduced'], 'The sentence describes a completed past event (1869), so the simple past "reduced" is required.'],
  ['In her novel, the narrator returns to her childhood home and ______ that everything seems smaller than she remembers.', 'discovers', ['discovered', 'had discovered', 'will have discovered'], 'The sentence describes the novel\'s events in the present tense ("returns"), so "discovers" keeps the tense consistent.'],
  ['Before the invention of the printing press, scribes ______ books by hand, a process that could take years.', 'copied', ['copy', 'will copy', 'have copied'], 'The sentence describes a past period, so the simple past "copied" is required.'],
  ['The ancient Egyptians ______ papyrus to make paper more than 4,000 years ago.', 'used', ['use', 'will use', 'have used'], '"More than 4,000 years ago" places the action in the past, so "used" is required.'],
  ['Scientists predict that by 2050, sea levels ______ by as much as 30 centimeters.', 'will have risen', ['rose', 'had risen', 'are rising'], '"By 2050" describes an action completed before a future time, so the future perfect "will have risen" is required.'],
  ['The composer wrote her first symphony in 1932; three years later, she ______ her second.', 'completed', ['completes', 'will complete', 'has completed'], 'Both clauses describe completed past events, so the simple past "completed" is required.'],
  ['Each spring, the river ______ its banks, depositing rich soil on the surrounding fields.', 'floods', ['flooded', 'had flooded', 'will have flooded'], '"Each spring" describes a recurring action, so the simple present "floods" is required.'],
  ['Last summer, volunteers ______ more than 2,000 kilograms of trash from the beach.', 'removed', ['remove', 'will remove', 'are removing'], '"Last summer" indicates a completed past action, so "removed" is required.'],
  ['By the end of the twentieth century, scientists ______ the structure of DNA for nearly fifty years.', 'had known', ['know', 'will know', 'have known'], 'The knowing extended up to a past point in time ("by the end of the twentieth century"), so the past perfect "had known" is required.'],
];
// Finite verb needed (avoid fragments): [sentence, correct, wrong[3], subject]
const FINITE = [
  ['The tallest tree in the park, a coast redwood planted more than a century ago, ______ more than 90 meters high.', 'stands', ['standing', 'to stand', 'having stood'], 'redwood'],
  ['The researchers, who had spent three summers mapping the glacier\'s surface, ______ that it had thinned by nearly 20 meters.', 'reported', ['reporting', 'to report', 'having reported'], 'researchers'],
  ['The library\'s rarest book, a hand-copied atlas from the fifteenth century, ______ under glass in a darkened room.', 'is displayed', ['being displayed', 'to be displayed', 'having been displayed'], 'book'],
  ['The novelist, whose first book was rejected by twenty publishers, eventually ______ more than thirty novels.', 'published', ['publishing', 'to publish', 'having published'], 'novelist'],
  ['A small fish found in the rivers of Southeast Asia, the archerfish ______ insects off overhanging leaves by shooting jets of water.', 'knocks', ['knocking', 'to knock', 'having knocked'], 'archerfish'],
  ['The festival, held each August in the mountain town since 1952, ______ musicians from around the world.', 'attracts', ['attracting', 'to attract', 'having attracted'], 'festival'],
  ['The engineers who designed the new seawall ______ it to withstand storm surges twice as high as any on record.', 'built', ['building', 'to build', 'having built'], 'engineers'],
  ['Discovered in 1922 by Howard Carter, the tomb of Tutankhamun ______ more than 5,000 artifacts.', 'contained', ['containing', 'to contain', 'having contained'], 'tomb'],
  ['The city\'s oldest bridge, completed in 1883 after fourteen years of construction, still ______ thousands of vehicles each day.', 'carries', ['carrying', 'to carry', 'having carried'], 'bridge'],
  ['The poet Pablo Neruda, who served as a diplomat in several countries, ______ the Nobel Prize in Literature in 1971.', 'received', ['receiving', 'to receive', 'having received'], 'Neruda'],
  ['A mineral formed deep within Earth\'s mantle, diamond ______ the hardest natural substance known.', 'is', ['being', 'to be', 'having been'], 'diamond'],
  ['The volunteers, armed with notebooks and binoculars, ______ every bird they saw during the annual count.', 'recorded', ['recording', 'to record', 'having recorded'], 'volunteers'],
  ['The ancient road network of the Inca, stretching more than 30,000 kilometers across the Andes, ______ distant parts of the empire.', 'connected', ['connecting', 'to connect', 'having connected'], 'network'],
  ['The new museum wing, designed to let natural light fill every gallery, ______ to the public next spring.', 'will open', ['opening', 'to open', 'having opened'], 'wing'],
];
// Dangling modifiers: [opening modifier, correct main clause, wrong[3], who]
const MODIF = [
  ['Having studied the ice cores for more than a decade,', 'the climatologist identified a pattern of sudden warming events.', ['a pattern of sudden warming events was identified by the climatologist.', 'the identification of a pattern of sudden warming events was made by the climatologist.', 'there was a pattern of sudden warming events that the climatologist identified.'], 'the climatologist'],
  ['Known for her vivid descriptions of the Mississippi Delta,', 'the novelist drew on her childhood memories in nearly every book.', ['nearly every book drew on the novelist\'s childhood memories.', 'her childhood memories appear in nearly every one of the novelist\'s books.', 'nearly every book by the novelist drew on her childhood memories.'], 'the novelist'],
  ['After testing hundreds of materials,', 'the engineers chose a lightweight ceramic for the heat shield.', ['a lightweight ceramic was chosen by the engineers for the heat shield.', 'the heat shield was made of a lightweight ceramic chosen by the engineers.', 'the choice of the engineers was a lightweight ceramic for the heat shield.'], 'the engineers'],
  ['Hoping to attract more visitors,', 'the museum\'s directors extended its hours on weekends.', ['the museum extended the hours of its directors on weekends.', 'weekend hours at the museum were extended by its directors.', 'the extension of weekend hours was decided by the museum\'s directors.'], 'the directors'],
  ['Trained as a physician before turning to writing,', 'Anton Chekhov often portrayed doctors in his stories.', ['doctors often appear in the stories of Anton Chekhov.', 'Anton Chekhov\'s stories often portrayed doctors.', 'the stories of Anton Chekhov often portrayed doctors.'], 'Anton Chekhov'],
  ['While excavating a site near the river,', 'the archaeologists uncovered the remains of a Bronze Age boat.', ['the remains of a Bronze Age boat were uncovered by the archaeologists.', 'a Bronze Age boat\'s remains were uncovered by the archaeologists.', 'the uncovering of a Bronze Age boat was achieved by the archaeologists.'], 'the archaeologists'],
  ['Using only a pencil and a ruler,', 'the young mathematician constructed a nearly perfect regular heptagon.', ['a nearly perfect regular heptagon was constructed by the young mathematician.', 'the construction of a nearly perfect regular heptagon was completed by the young mathematician.', 'a nearly perfect regular heptagon resulted from the young mathematician\'s work.'], 'the mathematician'],
  ['Born in a small village in the Andes,', 'the composer blended traditional melodies with orchestral music.', ['traditional melodies were blended with orchestral music by the composer.', 'the composer\'s music blended traditional melodies with orchestral sounds.', 'the music of the composer blended traditional melodies with orchestral sounds.'], 'the composer'],
  ['Determined to reduce the city\'s carbon emissions,', 'the mayor announced a plan to replace all diesel buses with electric ones.', ['a plan to replace all diesel buses with electric ones was announced by the mayor.', 'all diesel buses will be replaced with electric ones under the mayor\'s plan.', 'the mayor\'s plan to replace all diesel buses with electric ones was announced.'], 'the mayor'],
  ['Comparing satellite images taken twenty years apart,', 'researchers measured how much the coastline had eroded.', ['the coastline\'s erosion was measured by researchers.', 'the amount of coastline erosion was measured by researchers.', 'it was possible for researchers to measure how much the coastline had eroded.'], 'researchers'],
  ['Inspired by the shapes of seashells,', 'the architect designed a concert hall with a spiraling roof.', ['a concert hall with a spiraling roof was designed by the architect.', 'the concert hall\'s spiraling roof was designed by the architect.', 'the design of the concert hall featured a spiraling roof by the architect.'], 'the architect'],
  ['Working late into the night,', 'the students finished building their solar-powered car just before the competition.', ['the solar-powered car was finished by the students just before the competition.', 'the students\' solar-powered car was finished just before the competition.', 'the building of the students\' solar-powered car was finished just before the competition.'], 'the students'],
  ['Having lived in Paris for nearly two decades,', 'the painter considered the city her true home.', ['Paris was considered by the painter to be her true home.', 'the city was the painter\'s true home.', 'the painter\'s true home was considered to be the city.'], 'the painter'],
  ['Unable to find food during the long winter,', 'the deer wandered into the village in search of something to eat.', ['the village was visited by deer searching for something to eat.', 'searching for something to eat brought the deer into the village.', 'the village saw deer wander in to search for something to eat.'], 'the deer'],
];

const F_TYPES = {
  sv: (e) => {
    const [s, c, w, head, num] = e;
    return { passage: s, correct: c, ds: w, why: `The subject of the verb is the ${num} noun "${head}," not a noun in an intervening phrase, so the ${num} verb "${c}" is required.`, no: w.map(() => `it does not agree in number with the ${num} subject "${head}," or it shifts tense inappropriately.`) };
  },
  pron: (e) => ({ passage: e[0], correct: e[1], ds: e[2], why: e[3], no: e[2].map((x) => (x.includes('\'') ? `"${x}" is a contraction or an incorrect possessive form, not the form the sentence requires.` : x === 'there' ? '"there" indicates a place, not possession.' : `"${x}" does not agree with its antecedent.`)) }),
  poss: (e) => ({ passage: e[0], correct: e[1], ds: e[2], why: e[3], no: e[2].map((x) => (/s's$|'s'$|ys'$/.test(x) ? `"${x}" is not a standard English form.` : `"${x}" does not show the right number or possession for this context.`)) }),
  tense: (e) => ({ passage: e[0], correct: e[1], ds: e[2], why: e[3], no: e[2].map((x) => `"${x}" does not fit the time frame established in the sentence.`) }),
  finite: (e) => ({ passage: e[0], correct: e[1], ds: e[2], why: `The sentence needs a main verb for its subject ("${e[3]}"). "${e[1]}" provides one; the other choices are nonfinite forms that leave the sentence without a main verb.`, no: e[2].map((x) => `"${x}" is a nonfinite form, which results in a sentence fragment.`) }),
  modif: (e) => {
    const [mod, c, w, who] = e;
    return { passage: `${mod} ______`, correct: c, ds: w, why: `The introductory phrase "${mod.replace(/,$/, '')}" describes ${who}, so ${who} must come immediately after the comma as the subject of the main clause.`, no: w.map(() => `it places something other than ${who} immediately after the introductory phrase, creating a dangling modifier.`) };
  },
};

// Harder agreement items for the hard level (long or misleading intervening material).
const SV2 = [
  ['The discovery of thousands of clay tablets inscribed with records of grain sales, tax payments, and loans ______ historians a detailed view of the ancient economy.', 'gives', ['give', 'have given', 'are giving'], 'discovery', 'singular'],
  ['Neither the lead author nor her two coauthors ______ able to explain the unexpected result.', 'were', ['was', 'is', 'has been'], 'coauthors', 'plural'],
  ['The extent to which the city\'s ancient walls protected residents from invaders ______ still debated by historians.', 'is', ['are', 'were', 'have been'], 'extent', 'singular'],
  ['Among the most valuable items in the collection ______ a pair of gloves once worn by Queen Elizabeth I.', 'is', ['are', 'were', 'have been'], 'pair', 'singular'],
  ['The patterns of light and shadow that the artist painted on the cathedral\'s facade at different times of day ______ her fascination with change.', 'reveal', ['reveals', 'has revealed', 'is revealing'], 'patterns', 'plural'],
  ['The committee\'s analysis of the costs and benefits of the three proposed bridge designs ______ that the cheapest option would also be the safest.', 'concludes', ['conclude', 'have concluded', 'are concluding'], 'analysis', 'singular'],
  ['Each of the twelve paintings in the series, completed over a period of fifteen years, ______ the same mountain from a different angle.', 'depicts', ['depict', 'have depicted', 'are depicting'], 'Each', 'singular'],
  ['The populations of several species of frog that biologists had feared were extinct ______ recently rediscovered in remote mountain streams.', 'were', ['was', 'is', 'has been'], 'populations', 'plural'],
  ['The success of the reintroduction programs, which brought wolves back to several national parks, ______ encouraged conservationists elsewhere.', 'has', ['have', 'were', 'are'], 'success', 'singular'],
  ['Hidden beneath the layers of paint ______ several earlier sketches that the artist had abandoned.', 'are', ['is', 'was', 'has been'], 'sketches', 'plural'],
  ['The rate at which glaciers in the region have been melting over the past two decades ______ alarmed climate scientists.', 'has', ['have', 'were', 'are'], 'rate', 'singular'],
  ['The essays in the anthology, written by authors from more than twenty countries, ______ the theme of home.', 'explore', ['explores', 'has explored', 'is exploring'], 'essays', 'plural'],
  ['A series of small earthquakes, none strong enough to be felt by residents, ______ preceded the volcano\'s eruption.', 'had', ['have', 'were', 'are'], 'series', 'singular'],
  ['The skills that the apprentices learned during their years in the workshop ______ them to open studios of their own.', 'allowed', ['allows', 'has allowed', 'was allowing'], 'skills', 'plural'],
];
// Pronoun items with more distant or tricky antecedents (medium).
const PRON2 = [
  ['The team of biologists studying the reef returned to ______ research vessel when the storm approached.', 'its', ['their', 'it\'s', 'they\'re'], 'The antecedent is the singular collective noun "team" (not "biologists"), so "its" is required.'],
  ['Unlike most snakes, which lay eggs, boa constrictors give birth to ______ young.', 'their', ['its', 'it\'s', 'there'], 'The antecedent "boa constrictors" is plural, so "their" is required.'],
  ['The novel\'s main character, along with her two brothers, spends ______ summers on a remote island.', 'her', ['their', 'its', 'they\'re'], 'The subject is "character"; the phrase "along with her two brothers" does not make it plural, so "her" is required.'],
  ['Each of the paintings was cleaned before ______ return to the gallery walls.', 'its', ['their', 'it\'s', 'they\'re'], '"Each" is singular, so the singular possessive "its" is required.'],
  ['The museum\'s board voted to expand ______ collection of contemporary African art.', 'its', ['their', 'it\'s', 'its\''], '"Board" is a singular collective noun here, so "its" is required.'],
  ['Scientists who study the deep ocean say that ______ is still largely unexplored.', 'it', ['they', 'those', 'these'], 'The pronoun refers to the singular noun "the deep ocean," so "it" is required.'],
  ['The bakery and the bookstore next to it have both extended ______ hours for the holidays.', 'their', ['its', 'it\'s', 'there'], 'The compound antecedent "the bakery and the bookstore" is plural, so "their" is required.'],
  ['Neither of the two companies had released ______ annual report by the deadline.', 'its', ['their', 'it\'s', 'they\'re'], '"Neither" is singular, so the singular possessive "its" is required.'],
  ['When the city installed new streetlights, residents noticed that ______ glow was softer than that of the old lamps.', 'their', ['its', 'it\'s', 'there'], 'The pronoun refers to the plural noun "streetlights," so "their" is required.'],
  ['The flock of starlings changed ______ direction suddenly, forming a swirling cloud over the field.', 'its', ['their', 'it\'s', 'they\'re'], '"Flock" acts as a single unit here, so "its" is required.'],
  ['Many of the words in English that come from Arabic, such as "algebra," entered the language through ______ use in medieval science.', 'their', ['its', 'it\'s', 'there'], 'The antecedent "many of the words" is plural, so "their" is required.'],
  ['The company, which was founded in 1920, celebrated ______ hundredth anniversary with a free concert.', 'its', ['their', 'it\'s', 'its\''], 'The antecedent "company" is singular, so "its" is required.'],
  ['Wind turbines have become more efficient as engineers have lengthened ______ blades.', 'their', ['its', 'it\'s', 'there'], 'The pronoun refers to the plural noun "wind turbines," so "their" is required.'],
];
// Plural and possessive nouns (medium), with irregular plurals and compound contexts.
const POSS2 = [
  ['The ______ section of the library includes picture books in more than forty languages.', 'children\'s', ['childrens\'', 'childrens', 'children\'s\''], '"Children" is already plural, so its possessive is formed by adding \'s: "children\'s."'],
  ['Both ______ proposals for the new park were displayed at city hall.', 'architects\'', ['architect\'s', 'architects', 'architects\'s'], '"Both" indicates two architects, so the plural possessive "architects\'" is required.'],
  ['The ______ migration route stretches from Alaska to New Zealand.', 'godwits\'', ['godwit\'s\'', 'godwits', 'godwits\'s'], 'The route is used by many godwits (a kind of bird), so the plural possessive is required.'],
  ['The ______ recommendations were adopted by the school board without changes.', 'committee\'s', ['committees', 'committees\'s', 'committee'], 'The recommendations belong to one committee, so the singular possessive is required.'],
  ['The ______ union negotiated a new contract that raised wages by 6 percent.', 'workers\'', ['worker\'s', 'workers', 'workers\'s'], 'The union belongs to many workers, so the plural possessive "workers\'" is required.'],
  ['Several ______ in the region have adopted new rules to protect groundwater.', 'cities', ['city\'s', 'cities\'', 'citys'], 'The sentence needs a simple plural subject; nothing is possessed, so "cities" is correct.'],
  ['The ______ shared laboratory allowed them to compare results quickly.', 'researchers\'', ['researcher\'s', 'researchers', 'researchers\'s'], '"Them" shows there are several researchers, so the plural possessive "researchers\'" is required.'],
  ['The ______ voices could be heard from the back of the concert hall.', 'women\'s', ['womens\'', 'womens', 'woman\'s\''], '"Women" is an irregular plural, so its possessive is "women\'s."'],
  ['The two ______ governments signed an agreement to share water from the river.', 'countries\'', ['country\'s', 'countries', 'countrys\''], '"Two" indicates plural possession, so "countries\'" is required.'],
  ['Most of the ______ in the exhibit were painted during the artist\'s final decade.', 'landscapes', ['landscape\'s', 'landscapes\'', 'landscapes\'s'], 'The sentence needs a simple plural noun; nothing is possessed, so no apostrophe is used.'],
  ['The ______ annual festival attracts visitors from across the region.', 'town\'s', ['towns', 'towns\'s', 'town'], 'The festival belongs to one town, so the singular possessive "town\'s" is required.'],
  ['The ______ nests, built from mud and saliva, cling to the cave ceiling.', 'swiftlets\'', ['swiftlet\'s\'', 'swiftlets', 'swiftlets\'s'], 'The nests belong to many swiftlets, so the plural possessive is required.'],
  ['The ______ theory was rejected by most of her colleagues at first.', 'geologist\'s', ['geologists', 'geologists\'s', 'geologist'], '"Her" shows a single geologist, so the singular possessive "geologist\'s" is required.'],
];

const F_LEVELS = [
  [['tense', TENSE], ['pron', PRON], ['poss', POSS]],
  [['sv', SV], ['pron', PRON2], ['poss', POSS2]],
  [['finite', FINITE], ['modif', MODIF], ['sv', SV2]],
];

export function fss(rng, i, region, lvl) {
  const idx = Math.floor(i / 3);
  const [type, pool] = F_LEVELS[lvl][idx % 3];
  const e = pool[Math.floor(idx / 3) % pool.length];
  return fromRule(rng, F_TYPES[type](e));
}
