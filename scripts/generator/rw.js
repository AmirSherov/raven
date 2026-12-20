import { buildChoices } from '../../src/data/rng';
import { NAMES, PLACES } from './contexts';

// ---------------------------------------------------------------------------
// Research scenarios used by passage-based Information & Ideas / Craft items.
// ---------------------------------------------------------------------------
const SCENARIOS = [
  {
    field: 'entomologist', topic: 'honeybee navigation',
    question: 'honeybees can navigate accurately when the sun is hidden by clouds',
    hypothesis: 'honeybees rely on patterns of polarized light, not direct sunlight, to navigate',
    method: 'fitted foraging bees with tiny radio tags and tracked their return flights on clear and overcast days',
    finding: 'the bees returned to their hives just as accurately under heavy cloud cover as on clear days',
    implication: 'honeybees possess a navigation cue that does not depend on seeing the sun directly',
    overreach: 'honeybees no longer use the sun for navigation at all',
    support: 'bees whose eyes were covered with filters that block polarized light became disoriented even on clear days',
    weaken: 'bees flying under thick clouds took much longer routes and frequently failed to find their hives',
    alt: 'bees may have memorized visual landmarks along familiar routes, which would also explain the results',
  },
  {
    field: 'marine biologist', topic: 'coral bleaching',
    question: 'some corals recover from bleaching faster than others',
    hypothesis: 'corals hosting heat-tolerant algae recover from bleaching more quickly',
    method: 'compared coral colonies hosting different strains of symbiotic algae after a marine heat wave',
    finding: 'colonies hosting a heat-tolerant algal strain regained their color within months, while others remained pale for over a year',
    implication: 'the type of algae a coral hosts can influence how quickly it recovers from heat stress',
    overreach: 'all corals will soon be immune to rising ocean temperatures',
    support: 'corals experimentally given the heat-tolerant algae recovered faster than genetically identical corals that were not',
    weaken: 'corals with heat-tolerant algae and corals without them recovered at nearly identical rates in a second heat wave',
    alt: 'the faster-recovering colonies may simply have been located in deeper, cooler water',
  },
  {
    field: 'urban ecologist', topic: 'birdsong in cities',
    question: 'city noise changes how songbirds sing',
    hypothesis: 'songbirds in noisy cities sing at higher pitches so that their songs can be heard over traffic',
    method: 'recorded the songs of great tits in busy city centers and in quiet forests',
    finding: 'city birds consistently sang at higher minimum frequencies than forest birds',
    implication: 'birds may adjust their songs in response to low-frequency urban noise',
    overreach: 'city birds have lost the ability to sing at low pitches',
    support: 'the same individual birds raised their pitch on weekdays, when traffic was heavy, and lowered it on quiet weekends',
    weaken: 'birds in quiet suburban parks sang at the same high pitches as birds in noisy city centers',
    alt: 'city birds might belong to a genetically distinct population that has always sung at higher pitches',
  },
  {
    field: 'archaeologist', topic: 'ancient trade routes',
    question: 'a small mountain settlement participated in long-distance trade',
    hypothesis: 'residents of the settlement traded with distant coastal communities',
    method: 'analyzed the chemical composition of shell beads excavated at the site',
    finding: 'the beads were made from shells found only along a coastline hundreds of kilometers away',
    implication: 'the settlement was connected, directly or indirectly, to distant coastal communities',
    overreach: 'the settlement was the most important trading center in the region',
    support: 'pottery made from local mountain clay was discovered at several coastal sites from the same period',
    weaken: 'chemical tests showed the beads were actually made from shells collected in a nearby mountain lake',
    alt: 'the beads may have been carried in by a single migrating family rather than through regular trade',
  },
  {
    field: 'plant physiologist', topic: 'drought-resistant wheat',
    question: 'a newly identified wheat variety tolerates drought better than common varieties',
    hypothesis: 'the new variety survives drought because its roots grow unusually deep',
    method: 'grew the new variety and a common variety side by side in fields where irrigation was gradually reduced',
    finding: 'the new variety produced nearly twice as much grain as the common variety under dry conditions',
    implication: 'the new variety may be better suited to regions that experience frequent droughts',
    overreach: 'the new variety will end food shortages in every dry region',
    support: 'soil scans revealed that the roots of the new variety reached water nearly a meter deeper than those of the common variety',
    weaken: 'the roots of the new variety were found to be shorter than those of the common variety',
    alt: 'the new variety may simply use water more efficiently in its leaves, regardless of root depth',
  },
  {
    field: 'psychologist', topic: 'handwriting and memory',
    question: 'taking notes by hand helps students remember lectures better than typing',
    hypothesis: 'writing by hand forces students to summarize, which strengthens memory',
    method: 'asked one group of students to take notes by hand and another to type notes during the same lecture',
    finding: 'students who wrote by hand answered more conceptual questions correctly one week later',
    implication: 'the method of note-taking can affect how well students understand material over time',
    overreach: 'typing notes prevents students from learning anything in lectures',
    support: 'students who typed but were instructed to summarize rather than transcribe performed as well as the handwriting group',
    weaken: 'handwritten notes contained more word-for-word transcription than typed notes did',
    alt: 'the handwriting group may have been less distracted because they did not have laptops in front of them',
  },
  {
    field: 'astronomer', topic: 'exoplanet atmospheres',
    question: 'a distant exoplanet has an atmosphere containing water vapor',
    hypothesis: 'the exoplanet has water vapor in its atmosphere',
    method: 'measured how starlight filtered through the planet\'s atmosphere as it passed in front of its star',
    finding: 'the filtered starlight showed absorption at wavelengths characteristic of water molecules',
    implication: 'the planet\'s atmosphere likely contains water vapor',
    overreach: 'the planet is certainly home to living organisms',
    support: 'observations made with a second, independent telescope detected the same water absorption pattern',
    weaken: 'the absorption pattern was later traced to water vapor in Earth\'s own atmosphere',
    alt: 'starspots on the host star can produce similar patterns and could account for the signal',
  },
  {
    field: 'economist', topic: 'four-day work weeks',
    question: 'shortening the work week reduces employee productivity',
    hypothesis: 'a four-day week does not reduce the total output of office teams',
    method: 'tracked the output of teams at several companies before and after they adopted a four-day week',
    finding: 'total output stayed roughly the same while reported employee burnout fell sharply',
    implication: 'some companies can shorten the work week without losing productivity',
    overreach: 'every company should immediately switch to a four-day week',
    support: 'teams that returned to a five-day week after the trial produced no more than they had during the trial',
    weaken: 'output fell by almost a quarter at most companies during the four-day week trial',
    alt: 'employees may have worked harder temporarily simply because they knew they were being observed',
  },
  {
    field: 'geologist', topic: 'desert varnish',
    question: 'the dark coating on desert rocks is produced by microbes',
    hypothesis: 'bacteria concentrate manganese from dust to create desert varnish',
    method: 'sampled rock coatings and the dust that settles on them',
    finding: 'manganese levels in the coatings were up to fifty times higher than in the surrounding dust',
    implication: 'some process concentrates manganese in the coatings, consistent with microbial activity',
    overreach: 'microbes are responsible for the color of every rock on Earth',
    support: 'bacteria isolated from the coatings were shown in the laboratory to accumulate manganese from dust',
    weaken: 'sterilized rocks placed in the desert developed coatings just as quickly as untreated rocks',
    alt: 'chemical reactions driven by rainwater alone could also concentrate manganese over long periods',
  },
  {
    field: 'linguist', topic: 'whistled languages',
    question: 'whistled languages preserve the structure of spoken languages',
    hypothesis: 'whistled speech encodes the vowel sounds of the spoken language it is based on',
    method: 'recorded fluent whistlers and analyzed the pitch of each whistled syllable',
    finding: 'each spoken vowel was consistently matched by a distinct whistled pitch range',
    implication: 'whistlers transfer key features of speech into pitch rather than inventing a new code',
    overreach: 'whistled languages are more complex than spoken languages',
    support: 'listeners who knew the spoken language but had never heard whistling could identify many whistled vowels',
    weaken: 'the same vowel was whistled at completely different pitches by different speakers',
    alt: 'listeners might rely mostly on context rather than on pitch to understand whistled messages',
  },
  {
    field: 'zoologist', topic: 'elephant communication',
    question: 'elephants call one another by individual names',
    hypothesis: 'elephants use distinct calls to address specific members of their herd',
    method: 'played recorded rumbles back to wild elephants and observed their responses',
    finding: 'elephants responded more strongly to calls originally directed at them than to calls directed at others',
    implication: 'elephant calls may contain information identifying the intended recipient',
    overreach: 'elephants have a vocabulary as large as that of humans',
    support: 'computer analysis could predict which elephant a rumble was directed at from the sound alone',
    weaken: 'elephants responded equally strongly to every recorded rumble regardless of whom it addressed',
    alt: 'elephants may have responded to the familiar voice of the caller rather than to a name',
  },
  {
    field: 'historian', topic: 'nineteenth-century letters',
    question: 'a collection of letters was written by a single merchant',
    hypothesis: 'the anonymous letters were written by the merchant whose seal appears on them',
    method: 'compared the handwriting and paper of the letters with documents known to be the merchant\'s',
    finding: 'the handwriting matched, and the paper came from the same mill the merchant used',
    implication: 'the merchant is likely the author of the anonymous letters',
    overreach: 'the merchant wrote every unsigned letter from that period',
    support: 'one letter mentions a shipment that appears only in the merchant\'s private account book',
    weaken: 'records show the merchant had died several years before the letters were written',
    alt: 'a clerk who copied the merchant\'s correspondence could have produced the matching handwriting',
  },
  {
    field: 'materials scientist', topic: 'self-healing concrete',
    question: 'adding bacteria to concrete allows cracks to seal on their own',
    hypothesis: 'bacteria embedded in concrete produce limestone that fills small cracks',
    method: 'mixed dormant bacteria into concrete samples, cracked them, and then exposed them to water',
    finding: 'cracks narrower than half a millimeter sealed completely within a month',
    implication: 'bacteria can help concrete repair small cracks without human intervention',
    overreach: 'bacterial concrete never needs to be replaced',
    support: 'identical samples without bacteria showed no crack sealing under the same conditions',
    weaken: 'samples without bacteria sealed their cracks just as quickly when exposed to water',
    alt: 'unreacted cement in the samples might have filled the cracks once it came into contact with water',
  },
  {
    field: 'nutrition scientist', topic: 'breakfast and attention',
    question: 'eating breakfast improves students\' attention in morning classes',
    hypothesis: 'students who eat breakfast stay focused longer during morning lessons',
    method: 'measured attention scores of students on days they ate breakfast and days they did not',
    finding: 'attention scores were higher on breakfast days, especially during the last hour before lunch',
    implication: 'eating breakfast may help students sustain attention later in the morning',
    overreach: 'breakfast is the only factor that affects student attention',
    support: 'students given breakfast at school, regardless of their usual habits, showed the same improvement',
    weaken: 'attention scores were identical on breakfast and no-breakfast days',
    alt: 'students who ate breakfast may also have slept longer the night before',
  },
  {
    field: 'climatologist', topic: 'urban heat islands',
    question: 'green roofs reduce temperatures in dense neighborhoods',
    hypothesis: 'neighborhoods with more green roofs have lower summer air temperatures',
    method: 'placed temperature sensors on streets with and without green roofs during a summer',
    finding: 'streets lined with green-roofed buildings were on average two degrees cooler in the afternoon',
    implication: 'green roofs may help lower street-level temperatures in summer',
    overreach: 'green roofs can eliminate the need for air conditioning',
    support: 'temperatures on a street fell after its buildings installed green roofs, while nearby streets did not change',
    weaken: 'streets with green roofs were also the ones with the most shade from tall trees',
    alt: 'the cooler streets may have been closer to a river that cools the surrounding air',
  },
  {
    field: 'musicologist', topic: 'folk melodies',
    question: 'two distant villages share a common musical tradition',
    hypothesis: 'melodies from the two villages descend from a shared older song',
    method: 'transcribed hundreds of melodies from both villages and compared their structures',
    finding: 'many melodies shared an unusual five-note opening phrase found nowhere else in the region',
    implication: 'the villages likely share musical roots despite the distance between them',
    overreach: 'the villages were once a single village',
    support: 'an old manuscript from a town between the villages contains a song with the same five-note opening',
    weaken: 'the five-note opening turned out to be common in recordings from dozens of other villages',
    alt: 'a popular radio program in the twentieth century could have spread the phrase to both villages',
  },
];

const nameOf = (rng, region) => rng.pick(NAMES[region]);
const placeOf = (rng, region) => rng.pick(PLACES[region]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const article = (w) => (/^[aeiou]/i.test(w) ? 'an' : 'a');

function scenario(rng, i) { return SCENARIOS[i % SCENARIOS.length]; }
function others(sc, n, rng) { return rng.sample(SCENARIOS.filter((s) => s !== sc), n); }

function passage(sc, name, place) {
  return `${name}, ${article(sc.field)} ${sc.field}, wanted to know whether ${sc.question}. Working in ${place}, ${name.split(' ')[0]} and colleagues ${sc.method}. They found that ${sc.finding}.`;
}

// --- Central Ideas and Details ---------------------------------------------
export function central(rng, i, region) {
  const sc = scenario(rng, i), name = nameOf(rng, region), place = placeOf(rng, region);
  const [o1] = others(sc, 1, rng);
  const variant = i % 2;
  if (variant === 0) {
    const correct = `${name.split(' ')[0]}'s research suggests that ${sc.implication}.`;
    const { choices, answer } = buildChoices(rng, correct, [
      `${name.split(' ')[0]}'s research proves that ${sc.overreach}.`,
      `${cap(o1.implication)}, according to research conducted in ${place}.`,
      `${name.split(' ')[0]} was unable to determine whether ${sc.question}.`,
    ]);
    return {
      passage: passage(sc, name, place),
      prompt: 'Which choice best states the main idea of the text?',
      choices, answer,
      explanation: `The text describes a study and its result (${sc.finding}). The main idea is the cautious conclusion drawn from that result: ${sc.implication}. Choices that claim proof of something broader ("${sc.overreach}") go beyond the text, and the claim about ${o1.topic} is off-topic.`,
    };
  }
  const correct = `They ${sc.method}.`;
  const { choices, answer } = buildChoices(rng, correct, [
    `They ${o1.method}.`,
    `They surveyed other ${sc.field}s about whether ${sc.question}.`,
    `They reviewed earlier studies showing that ${sc.overreach}.`,
  ]);
  return {
    passage: passage(sc, name, place),
    prompt: `According to the text, what did ${name.split(' ')[0]} and colleagues do to investigate their question?`,
    choices, answer,
    explanation: `The text states directly that the team ${sc.method}. The other choices describe methods or claims that never appear in the passage.`,
  };
}

// --- Command of Evidence: Textual -------------------------------------------
export function coeText(rng, i, region) {
  const sc = scenario(rng, i), name = nameOf(rng, region);
  const [o1, o2] = others(sc, 2, rng);
  const first = name.split(' ')[0];
  const weakenAsk = i % 3 === 2;
  const text = `${name}, ${article(sc.field)} ${sc.field} studying ${sc.topic}, hypothesizes that ${sc.hypothesis}.`;
  const correct = weakenAsk ? cap(sc.weaken) + '.' : cap(sc.support) + '.';
  const { choices, answer } = buildChoices(rng, correct, [
    weakenAsk ? cap(sc.support) + '.' : cap(sc.weaken) + '.',
    cap(o1.support) + '.',
    cap(o2.finding) + '.',
  ]);
  return {
    passage: text,
    prompt: weakenAsk
      ? `Which finding, if true, would most directly weaken ${first}'s hypothesis?`
      : `Which finding, if true, would most directly support ${first}'s hypothesis?`,
    choices, answer,
    explanation: weakenAsk
      ? `The hypothesis is that ${sc.hypothesis}. The correct finding directly contradicts the mechanism the hypothesis proposes. The other findings either support the hypothesis or concern unrelated topics (${o1.topic}, ${o2.topic}).`
      : `The hypothesis is that ${sc.hypothesis}. The correct finding tests that specific mechanism and comes out in its favor. One choice would weaken the hypothesis, and two concern unrelated studies (${o1.topic}, ${o2.topic}).`,
  };
}

// --- Inferences --------------------------------------------------------------
export function inference(rng, i, region) {
  const sc = scenario(rng, i), name = nameOf(rng, region), place = placeOf(rng, region);
  const [o1] = others(sc, 1, rng);
  const correct = `${sc.implication}.`;
  const { choices, answer } = buildChoices(rng, correct, [
    `${sc.overreach}.`,
    `${o1.implication}.`,
    `the original question about ${sc.topic} cannot be studied in ${place}.`,
  ]);
  return {
    passage: `${passage(sc, name, place)} Taken together, these results suggest that ______`,
    prompt: 'Which choice most logically completes the text?',
    choices, answer,
    explanation: `The result (${sc.finding}) logically supports only a measured conclusion: ${sc.implication}. Claiming that ${sc.overreach} overstates the evidence, and the other choices do not follow from the study described.`,
  };
}

// --- Text Structure and Purpose ---------------------------------------------
const FUNCTIONS = {
  question: 'It introduces the question that the researchers set out to answer.',
  method: 'It describes the approach the researchers used to address the question introduced earlier.',
  finding: 'It presents a result that bears on the question introduced earlier.',
  alt: 'It offers a possible alternative explanation for the result described earlier.',
};
export function structure(rng, i, region) {
  const sc = scenario(rng, i), name = nameOf(rng, region), place = placeOf(rng, region);
  const first = name.split(' ')[0];
  const parts = {
    question: `${name}, ${article(sc.field)} ${sc.field}, wanted to know whether ${sc.question}.`,
    method: `Working in ${place}, ${first} and colleagues ${sc.method}.`,
    finding: `They found that ${sc.finding}.`,
    alt: `However, as ${first} acknowledges, ${sc.alt}.`,
  };
  const keys = ['question', 'method', 'finding', 'alt'];
  const target = keys[i % 4];
  const text = keys.map((k) => (k === target ? `<u>${parts[k]}</u>` : parts[k])).join(' ');
  if (i % 5 === 4) {
    const correct = 'It presents a research question, describes a study addressing it, reports a result, and then notes a limitation of that result.';
    const { choices, answer } = buildChoices(rng, correct, [
      'It describes a common belief, then presents evidence that completely disproves that belief.',
      'It compares two competing studies and argues that the second is more reliable.',
      'It explains a scientific method in detail and then recommends that other researchers adopt it.',
    ]);
    return {
      passage: text.replace(/<\/?u>/g, ''), prompt: 'Which choice best describes the overall structure of the text?', choices, answer,
      explanation: 'The text moves from a question, to a method, to a finding, and finally to a caveat introduced by "However." Only the correct choice tracks all four moves without adding claims (like "completely disproves") that the text never makes.',
    };
  }
  const correct = FUNCTIONS[target];
  const { choices, answer } = buildChoices(rng, correct, keys.filter((k) => k !== target).map((k) => FUNCTIONS[k]));
  return {
    passage: text, passageHtml: true,
    prompt: 'Which choice best describes the function of the underlined sentence in the text as a whole?',
    choices, answer,
    explanation: `Read the underlined sentence in relation to its neighbors. Here it ${correct.slice(3, -1).toLowerCase()}. The other choices describe the roles of different sentences in the passage.`,
  };
}

// --- Cross-Text Connections --------------------------------------------------
export function cross(rng, i, region) {
  const sc = scenario(rng, i);
  const [n1, n2] = rng.sample(NAMES[region], 2);
  const place = placeOf(rng, region);
  const t1 = `Text 1\n${n1} studied ${sc.topic} in ${place}. After the team ${sc.method}, they reported that ${sc.finding}. ${n1.split(' ')[0]} concludes that ${sc.hypothesis}.`;
  const agree = i % 4 === 3;
  const t2 = agree
    ? `Text 2\n${n2} has reviewed similar research on ${sc.topic}. In ${n2.split(' ')[0]}'s own follow-up work, ${sc.support}, a result that ${n2.split(' ')[0]} considers strong evidence for the explanation favored by most researchers.`
    : `Text 2\n${n2} has reviewed similar research on ${sc.topic}. ${n2.split(' ')[0]} cautions that ${sc.alt}. Until that possibility is ruled out, ${n2.split(' ')[0]} argues, conclusions about the cause should remain tentative.`;
  const correct = agree
    ? `${n2.split(' ')[0]} would likely regard the conclusion as well supported, since the follow-up evidence points the same way.`
    : `${n2.split(' ')[0]} would likely argue that the finding could have another explanation that ${n1.split(' ')[0]} has not ruled out.`;
  const { choices, answer } = buildChoices(rng, correct, [
    agree
      ? `${n2.split(' ')[0]} would likely argue that the finding could have another explanation that ${n1.split(' ')[0]} has not ruled out.`
      : `${n2.split(' ')[0]} would likely regard the conclusion as well supported, since the follow-up evidence points the same way.`,
    `${n2.split(' ')[0]} would likely claim that the data in Text 1 were recorded incorrectly.`,
    `${n2.split(' ')[0]} would likely insist that ${sc.topic} is not worth studying.`,
  ]);
  return {
    passage: `${t1}\n\n${t2}`,
    prompt: `Based on the texts, how would ${n2} (Text 2) most likely respond to ${n1.split(' ')[0]}'s conclusion in Text 1?`,
    choices, answer,
    explanation: agree
      ? `Text 2 reports independent evidence (${sc.support}) consistent with Text 1's conclusion, so ${n2.split(' ')[0]} would likely agree. Nothing in Text 2 questions the accuracy of Text 1's data.`
      : `Text 2 raises an alternative explanation (${sc.alt}) and urges caution. That is a qualification, not an accusation that the data are wrong or that the topic is unimportant.`,
  };
}

// --- Command of Evidence: Quantitative --------------------------------------
const QUANT_SETS = [
  { what: 'average daily visitors', unit: 'visitors', items: { US: ['Science Museum', 'Art Gallery', 'History Center', 'Aquarium'], Asia: ['Silk Road Museum', 'Modern Art Gallery', 'History Hall', 'Ocean Park'] } },
  { what: 'crop yield (tons per hectare)', unit: 'tons per hectare', items: { US: ['corn', 'soybeans', 'wheat', 'oats'], Asia: ['rice', 'cotton', 'wheat', 'barley'] } },
  { what: 'number of students joining each club', unit: 'students', items: { US: ['robotics', 'debate', 'chess', 'drama'], Asia: ['robotics', 'debate', 'chess', 'calligraphy'] } },
  { what: 'number of nests observed', unit: 'nests', items: { US: ['site A', 'site B', 'site C', 'site D'], Asia: ['site A', 'site B', 'site C', 'site D'] } },
];
export function coeQuant(rng, i, region) {
  const set = QUANT_SETS[i % QUANT_SETS.length];
  const items = set.items[region];
  const y1 = 2018 + rng.int(0, 3), y2 = y1 + rng.int(2, 4);
  const base = rng.int(20, 60);
  const rows = items.map(() => [base + rng.int(0, 40), base + rng.int(0, 40)]);
  // make one item clearly the largest increase
  const star = rng.int(0, 3);
  rows[star][1] = rows[star][0] + rng.int(25, 40);
  rows.forEach((r, k) => { if (k !== star && r[1] - r[0] > 15) r[1] = r[0] + rng.int(-5, 10); });
  const name = nameOf(rng, region);
  const table = { headers: ['Category', String(y1), String(y2)], rows: items.map((it, k) => [it, rows[k][0], rows[k][1]]) };
  const correct = `${cap(items[star])} increased from ${rows[star][0]} in ${y1} to ${rows[star][1]} in ${y2}, the largest increase of any category.`;
  const other = (star + 1) % 4, other2 = (star + 2) % 4;
  const { choices, answer } = buildChoices(rng, correct, [
    `${cap(items[other])} had ${rows[other][0]} in ${y1} and ${rows[other][1]} in ${y2}.`,
    `In ${y1}, ${items[other2]} had ${rows[other2][0]}, compared with ${rows[star][0]} for ${items[star]}.`,
    `Every category increased by the same amount between ${y1} and ${y2}.`,
  ]);
  return {
    passage: `${name} examined the ${set.what} for four categories in ${y1} and ${y2}. ${name.split(' ')[0]} claims that ${items[star]} showed the greatest growth over this period.`,
    table,
    prompt: `Which choice most effectively uses data from the table to support ${name.split(' ')[0]}'s claim?`,
    choices, answer,
    explanation: `The claim is about growth, so the evidence must compare change over time. ${cap(items[star])} rose by ${rows[star][1] - rows[star][0]} ${set.unit}, more than any other category. The other choices either describe a different category or only one year, and the "same amount" choice is false according to the table.`,
  };
}

// --- Words in Context ---------------------------------------------------------
const WIC = [
  ['tentative', 'Because the sample size was small, {N} described the conclusions as ______ and called for further study.', ['definitive', 'irrelevant', 'celebrated'], 'not certain or fixed'],
  ['corroborate', 'Data from a second laboratory helped ______ {N}\'s claim, confirming the original results.', ['undermine', 'conceal', 'simplify'], 'confirm or support'],
  ['ambivalent', 'Critics were ______ about the novel, praising its language while finding its plot confusing.', ['enthusiastic', 'indifferent', 'hostile'], 'having mixed feelings'],
  ['meticulous', '{N} was so ______ in recording observations that even tiny changes in temperature were noted.', ['careless', 'hasty', 'reluctant'], 'extremely careful and precise'],
  ['mitigate', 'Planting trees along the highway helped ______ the noise that reached nearby homes.', ['amplify', 'celebrate', 'measure'], 'make less severe'],
  ['ubiquitous', 'Once rare, smartphones have become ______, found in nearly every household in the city.', ['obsolete', 'expensive', 'fragile'], 'found everywhere'],
  ['resilient', 'The coastal grass proved remarkably ______, regrowing within weeks of the storm.', ['fragile', 'dormant', 'invasive'], 'able to recover quickly'],
  ['scrutinize', 'Before publishing, editors ______ every figure in {N}\'s report to catch possible errors.', ['ignore', 'decorate', 'abbreviate'], 'examine closely'],
  ['novel', '{N} proposed a ______ approach that no previous researcher had considered.', ['familiar', 'outdated', 'cautious'], 'new and original'],
  ['undermine', 'Unexpected results from the field tests threatened to ______ the theory that {N} had defended for years.', ['strengthen', 'publish', 'explain'], 'weaken'],
  ['pragmatic', 'Rather than pursuing an ideal design, the engineers took a ______ approach that could be built quickly and cheaply.', ['theoretical', 'reckless', 'ornamental'], 'practical'],
  ['scarce', 'During the drought, fresh water became so ______ that villages rationed it carefully.', ['abundant', 'polluted', 'expensive'], 'in short supply'],
  ['candid', 'In the interview, {N} was unusually ______, openly admitting the mistakes made early in the project.', ['evasive', 'formal', 'boastful'], 'honest and direct'],
  ['diminish', 'As the river was diverted for farming, the size of the lake began to ______.', ['expand', 'stabilize', 'flourish'], 'become smaller'],
  ['comprehensive', 'The survey was ______, covering every school district in the region.', ['partial', 'biased', 'brief'], 'complete; including everything'],
  ['innate', 'Some researchers argue that the ability to recognize faces is ______ rather than learned.', ['acquired', 'temporary', 'artificial'], 'present from birth'],
  ['convey', 'The painter used dark blues and grays to ______ a feeling of loneliness.', ['conceal', 'replace', 'measure'], 'communicate'],
  ['arbitrary', 'Because the boundaries were drawn without regard to geography, historians describe them as ______.', ['logical', 'ancient', 'permanent'], 'based on random choice rather than reason'],
  ['substantiate', 'Without more evidence, {N} could not ______ the claim that the manuscript was centuries old.', ['dismiss', 'invent', 'translate'], 'provide evidence for'],
  ['prolific', '{N} was a ______ writer, publishing more than forty books over a long career.', ['reluctant', 'forgotten', 'careless'], 'producing a great deal'],
  ['nuanced', 'The essay offers a ______ view of the debate, acknowledging strengths and weaknesses on both sides.', ['simplistic', 'hostile', 'brief'], 'showing subtle distinctions'],
  ['obscure', 'The poem refers to an ______ legend that few modern readers would recognize.', ['famous', 'recent', 'humorous'], 'not well known'],
  ['viable', 'After successful trials, solar-powered irrigation became a ______ option for small farms.', ['useless', 'forbidden', 'temporary'], 'capable of working successfully'],
  ['anomalous', 'One ______ reading, far higher than all the others, led {N} to recheck the equipment.', ['typical', 'accurate', 'predicted'], 'deviating from what is normal'],
  ['emulate', 'Young architects often try to ______ the style of the designers they admire most.', ['criticize', 'ignore', 'restore'], 'imitate'],
  ['reconcile', '{N} struggled to ______ the new observations with the long-accepted model.', ['separate', 'publish', 'exaggerate'], 'make consistent'],
  ['facilitate', 'The new bridge will ______ trade between the two towns by cutting travel time in half.', ['prevent', 'complicate', 'tax'], 'make easier'],
  ['ephemeral', 'The desert flowers are ______, blooming for only a few days after rare rains.', ['permanent', 'poisonous', 'enormous'], 'lasting a very short time'],
  ['advocate', '{N} has long been an ______ for public libraries, campaigning for their funding.', ['opponent', 'observer', 'architect'], 'a public supporter'],
  ['dubious', 'Historians regard the story as ______, since no records from the period mention it.', ['certain', 'famous', 'recent'], 'doubtful'],
];
export function wic(rng, i, region) {
  const [word, frame, distractors, meaning] = WIC[i % WIC.length];
  const name = nameOf(rng, region);
  const { choices, answer } = buildChoices(rng, word, distractors);
  return {
    passage: frame.replace(/\{N\}/g, name),
    prompt: 'Which choice completes the text with the most logical and precise word or phrase?',
    choices, answer,
    explanation: `"${cap(word)}" means ${meaning}, which fits the context clues in the sentence. The other choices either contradict those clues or do not make sense in context.`,
  };
}

// --- Transitions ---------------------------------------------------------------
const TRANS = {
  contrast: { words: ['However,', 'Nevertheless,', 'By contrast,', 'Still,'], label: 'contrast' },
  addition: { words: ['Moreover,', 'Furthermore,', 'Additionally,', 'In addition,'], label: 'addition' },
  cause: { words: ['Therefore,', 'As a result,', 'Consequently,', 'Thus,'], label: 'cause and effect' },
  example: { words: ['For example,', 'For instance,', 'Specifically,', 'To illustrate,'], label: 'example' },
};
const TRANS_PAIRS = [
  ['contrast', 'Early critics dismissed {N}\'s first novel as too experimental.', 'it is now taught in literature courses around the world.'],
  ['contrast', 'Most desert plants store water in thick leaves.', 'the plant {N} studied stores water almost entirely in its roots.'],
  ['contrast', 'The bridge was designed to last a century.', 'serious cracks appeared after only twenty years.'],
  ['contrast', 'Many expected the new subway line to reduce traffic.', 'traffic on nearby roads actually increased in its first year.'],
  ['contrast', 'Wolves are often portrayed as solitary hunters.', 'most wolves live and hunt in tightly organized packs.'],
  ['addition', '{N}\'s solar lamps are cheaper than kerosene lamps.', 'they produce no harmful smoke.'],
  ['addition', 'The museum\'s new wing doubles its exhibition space.', 'it includes classrooms for visiting school groups.'],
  ['addition', 'Bamboo grows quickly, making it a renewable building material.', 'it is stronger by weight than many types of steel.'],
  ['addition', 'The festival attracts thousands of tourists each year.', 'it provides income for local artisans.'],
  ['addition', 'Regular exercise improves heart health.', 'it has been linked to better sleep.'],
  ['cause', 'The river flooded the valley every spring.', 'early settlers built their homes on the surrounding hills.'],
  ['cause', '{N} found that the samples had been contaminated.', 'the entire experiment had to be repeated.'],
  ['cause', 'Demand for electric cars rose sharply.', 'several manufacturers expanded their battery factories.'],
  ['cause', 'The library extended its evening hours.', 'student visits after 6 p.m. tripled.'],
  ['cause', 'The region received almost no rain that summer.', 'farmers harvested far less wheat than usual.'],
  ['example', 'Many animals use tools to obtain food.', 'some crows bend twigs into hooks to pull insects from tree bark.'],
  ['example', '{N}\'s paintings often draw on traditional crafts.', 'one series reproduces the patterns of old embroidered textiles.'],
  ['example', 'Ancient builders achieved remarkable precision.', 'the stones of some temple walls fit so tightly that a blade cannot slip between them.'],
  ['example', 'Some plants defend themselves chemically.', 'tomato plants release compounds that make their leaves taste bitter to insects.'],
  ['example', 'Cities are finding new uses for old infrastructure.', 'an abandoned rail line in one city has become a popular elevated park.'],
];
export function transitions(rng, i, region) {
  const [rel, s1, s2] = TRANS_PAIRS[i % TRANS_PAIRS.length];
  const name = nameOf(rng, region);
  const correct = rng.pick(TRANS[rel].words);
  const otherRels = Object.keys(TRANS).filter((r) => r !== rel);
  const distract = otherRels.map((r) => rng.pick(TRANS[r].words));
  const { choices, answer } = buildChoices(rng, correct, distract);
  return {
    passage: `${s1.replace(/\{N\}/g, name)} ______ ${s2.replace(/\{N\}/g, name)}`,
    prompt: 'Which choice completes the text with the most logical transition?',
    choices, answer,
    explanation: `The second sentence expresses ${TRANS[rel].label} in relation to the first, so "${correct.replace(',', '')}" is the logical transition. The other choices signal a different relationship (${otherRels.map((r) => TRANS[r].label).join(', ')}).`,
  };
}

// --- Rhetorical Synthesis ------------------------------------------------------
const ENTITIES = [
  { kind: 'bridge', name: 'the Ivory Span', made: 'designed', by: 'engineer', year: 1931, feature: 'uses a single curved steel arch', place: true },
  { kind: 'novel', name: 'The Salt Orchard', made: 'written', by: 'novelist', year: 1987, feature: 'is told entirely through letters', place: false },
  { kind: 'species of frog', name: 'the glass-bellied tree frog', made: 'first described', by: 'biologist', year: 2009, feature: 'has transparent skin on its underside', place: true },
  { kind: 'painting', name: 'Harvest at Dusk', made: 'painted', by: 'painter', year: 1904, feature: 'uses only three colors', place: false },
  { kind: 'observatory', name: 'the Highridge Observatory', made: 'founded', by: 'astronomer', year: 1958, feature: 'sits above 4,000 meters', place: true },
  { kind: 'symphony', name: 'Rivers of Light', made: 'composed', by: 'composer', year: 1962, feature: 'includes recorded birdsong', place: false },
  { kind: 'library', name: 'the Lantern Library', made: 'designed', by: 'architect', year: 2015, feature: 'is powered entirely by solar panels', place: true },
  { kind: 'film', name: 'Paper Moons', made: 'directed', by: 'filmmaker', year: 1999, feature: 'was shot in a single continuous take', place: false },
  { kind: 'irrigation system', name: 'the terrace canals', made: 'engineered', by: 'engineer', year: 1874, feature: 'relies only on gravity to move water', place: true },
  { kind: 'poetry collection', name: 'Night Inventory', made: 'written', by: 'poet', year: 2011, feature: 'arranges its poems alphabetically by title', place: false },
];
export function synthesis(rng, i, region) {
  const e = ENTITIES[i % ENTITIES.length];
  const person = nameOf(rng, region), place = placeOf(rng, region);
  const goal = Math.floor(i / ENTITIES.length) % 4;
  const notes = [
    `${cap(e.name)} is ${article(e.kind)} ${e.kind}.`,
    `It was ${e.made} by ${e.by} ${person}.`,
    `It was completed in ${e.year}.`,
    e.place ? `It is located in ${place}.` : `It was first presented in ${rng.pick(['a small gallery', 'a regional festival', 'a university hall', 'a local theater'])}.`,
    `It ${e.feature}.`,
  ];
  const sYear = `${cap(e.name)} was completed in ${e.year}.`;
  const sIntro = `${cap(e.name)}, ${article(e.kind)} ${e.kind} ${e.made} by ${e.by} ${person}, ${e.feature}.`;
  const sFeature = `What makes ${e.name} distinctive is that it ${e.feature}.`;
  const sPerson = `${e.by.charAt(0).toUpperCase() + e.by.slice(1)} ${person} ${e.made} ${e.name}.`;
  const sVague = `${cap(e.name)} is a well-known ${e.kind}.`;
  const goals = [
    { goal: `emphasize when ${e.name} was completed`, correct: `${cap(e.name)}, ${e.made} by ${person}, was completed in ${e.year}.`, d: [sFeature, sPerson, sVague] },
    { goal: `introduce ${e.name} to an audience unfamiliar with it`, correct: sIntro, d: [sYear, `It ${e.feature}, and it was completed in ${e.year}.`, sVague] },
    { goal: `emphasize a distinctive feature of ${e.name}`, correct: sFeature, d: [sYear, sPerson, sVague] },
    { goal: `identify who created ${e.name}`, correct: `${cap(e.name)} was ${e.made} by ${e.by} ${person}.`, d: [sYear, sFeature, sVague] },
  ][goal];
  const { choices, answer } = buildChoices(rng, goals.correct, goals.d);
  return {
    passage: 'While researching a topic, a student has taken the following notes:\n' + notes.map((n) => '• ' + n).join('\n'),
    prompt: `The student wants to ${goals.goal}. Which choice most effectively uses relevant information from the notes to accomplish this goal?`,
    choices, answer,
    explanation: `Match the sentence to the stated goal: ${goals.goal}. Only the correct choice does that directly. The others are accurate according to the notes but focus on a different detail (or, in the case of the vague choice, give no specific information at all).`,
  };
}

// --- Boundaries -----------------------------------------------------------------
const CLAUSES = [
  ['The expedition reached the summit before noon', 'the descent took the rest of the day'],
  ['{N} spent a decade cataloging the island\'s mosses', 'the resulting guide is still used today'],
  ['The old lighthouse no longer guides ships', 'it now houses a small maritime museum'],
  ['Saffron is harvested entirely by hand', 'it is one of the most expensive spices in the world'],
  ['The orchestra rehearsed in an empty warehouse', 'the acoustics there were surprisingly rich'],
  ['{N} tested the new alloy at extreme temperatures', 'it remained stable even at 900 degrees Celsius'],
  ['Most of the ancient city lies underwater', 'divers continue to map its streets'],
  ['The poet rarely gave public readings', 'recordings of her voice are extremely rare'],
  ['Monarch butterflies migrate thousands of kilometers', 'no single butterfly completes the full round trip'],
  ['The village relies on a single mountain spring', 'residents carefully monitor its flow each summer'],
  ['{N} rewrote the opening chapter eleven times', 'the final version is only two pages long'],
  ['The glacier has retreated nearly a kilometer', 'a new lake has formed in the valley it once filled'],
];
const ROLES = ['a marine biologist', 'an award-winning architect', 'a historian of medieval trade', 'a celebrated violinist', 'a professor of linguistics', 'a pioneering software engineer'];
export function boundaries(rng, i, region) {
  const name = nameOf(rng, region);
  const [a, b] = CLAUSES[i % CLAUSES.length].map((s) => s.replace(/\{N\}/g, name));
  const words = a.split(' ');
  const last = words.pop();
  const head = words.join(' ');
  const kind = Math.floor(i / CLAUSES.length) % 4;
  if (kind === 0) {
    const correct = `${last};`;
    const { choices, answer } = buildChoices(rng, correct, [`${last},`, `${last}`, `${last}, and,`]);
    return {
      passage: `${head} ______ ${b}.`,
      prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?',
      choices, answer,
      explanation: 'Both parts of the sentence are independent clauses. A semicolon can join two independent clauses. A comma alone creates a comma splice, no punctuation creates a run-on, and ", and," misplaces punctuation around the conjunction.',
    };
  }
  if (kind === 1) {
    const adv = rng.pick(['however', 'as a result', 'in fact', 'consequently', 'nevertheless']);
    const correct = `${last}; ${adv},`;
    const { choices, answer } = buildChoices(rng, correct, [`${last}, ${adv},`, `${last}; ${adv}`, `${last} ${adv};`]);
    return {
      passage: `${head} ______ ${b}.`,
      prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?',
      choices, answer,
      explanation: `"${cap(adv)}" is a conjunctive adverb, not a conjunction, so it cannot join two independent clauses with only commas. Use a semicolon before it and a comma after it.`,
    };
  }
  if (kind === 2) {
    const correct = `${last}. ${cap(b.split(' ')[0])}`;
    const rest = b.split(' ').slice(1).join(' ');
    const { choices, answer } = buildChoices(rng, correct, [`${last}, ${b.split(' ')[0]}`, `${last} ${b.split(' ')[0]}`, `${last}: and ${b.split(' ')[0]}`]);
    return {
      passage: `${head} ______ ${rest}.`,
      prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?',
      choices, answer,
      explanation: 'The text contains two complete thoughts. Separating them with a period creates two grammatical sentences. A comma alone is a comma splice, no punctuation is a run-on, and a colon followed by "and" is not standard.',
    };
  }
  const role = ROLES[i % ROLES.length];
  const correct = `${name}, ${role},`;
  const { choices, answer } = buildChoices(rng, correct, [`${name} ${role},`, `${name}, ${role}`, `${name}; ${role},`]);
  return {
    passage: `______ has published a new study showing that ${b}.`,
    prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?',
    choices, answer,
    explanation: `"${role}" is a nonessential appositive that renames ${name}. Nonessential elements must be set off with a matching pair of commas, one before and one after.`,
  };
}

// --- Form, Structure, and Sense ---------------------------------------------------
const SV = [
  ['The collection of rare manuscripts', true, 'housed in a climate-controlled vault'],
  ['The sequence of events leading to the discovery', true, 'described in detail in the report'],
  ['Each of the participating schools', true, 'required to submit a budget'],
  ['The results of the survey', false, 'surprising to many economists'],
  ['The paintings in the east gallery', false, 'scheduled for restoration next year'],
  ['Neither the captain nor the sailors', false, 'aware of the approaching storm'],
  ['The team of engineers', true, 'confident that the design will hold'],
  ['The fossils discovered near the riverbank', false, 'older than scientists first estimated'],
  ['A series of lectures on ancient astronomy', true, 'planned for the spring semester'],
  ['The bees in the observation hive', false, 'remarkably calm despite the crowd'],
];
export function fss(rng, i, region) {
  const name = nameOf(rng, region);
  const kind = Math.floor(i / SV.length) % 3;
  if (kind < 2) {
    const [subj, singular, pred] = SV[i % SV.length];
    const correct = singular ? 'is' : 'are';
    const { choices, answer } = buildChoices(rng, correct, singular ? ['are', 'have been', 'were being'] : ['is', 'has been', 'was being']);
    return {
      passage: `According to ${name}, ${subj.charAt(0).toLowerCase() + subj.slice(1)} ______ ${pred}.`,
      prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?',
      choices, answer,
      explanation: singular
        ? `The grammatical subject is singular (${subj.split(' ').slice(0, 2).join(' ')}...), even though a plural noun appears in the phrase that follows it. A singular subject takes the singular verb "is."`
        : `The subject (${subj}) is plural${subj.startsWith('Neither') ? ', and with "neither...nor" the verb agrees with the nearer noun, "sailors"' : ''}, so it requires the plural verb "are."`,
    };
  }
  const nouns = [['the committee', 'its'], ['the researchers', 'their'], ['the city council', 'its'], ['the students', 'their'], ['the company', 'its']];
  const [noun, pron] = nouns[i % nouns.length];
  const { choices, answer } = buildChoices(rng, pron, pron === 'its' ? ['their', "it's", 'they\'re'] : ['its', "they're", 'there']);
  return {
    passage: `After months of debate, ${noun} announced ______ decision to fund ${name}'s proposal.`,
    prompt: 'Which choice completes the text so that it conforms to the conventions of Standard English?',
    choices, answer,
    explanation: `The pronoun refers to "${noun}", which is ${pron === 'its' ? 'a singular noun, so the singular possessive "its" is correct ("it\'s" means "it is")' : 'plural, so the plural possessive "their" is correct ("they\'re" means "they are")'}.`,
  };
}

export const RW_GENERATORS = {
  central, 'coe-text': coeText, 'coe-quant': coeQuant, inference,
  wic, structure, cross, synthesis, transitions, boundaries, fss,
};
