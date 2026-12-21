// Original classroom investigations. Each task draws on a different part of the evidence.
const studies = [
  {
    topic: 'library signs',
    question: 'Would adding pictures to shelf labels help children locate books?',
    method: 'A librarian randomly assigned children to use either word-only labels or labels with the same words plus pictures.',
    result: 'Children using pictures found their books in 42 seconds on average, compared with 68 seconds for the other group.',
    limit: 'All participants were beginning readers.',
    known: ["whether the children used two different kinds of labels.","how many seconds the children using pictures took on average.","whether the participants were beginning readers."],
    open: 'whether pictures also help fluent readers',
    main: 'Adding pictures to shelf labels helped beginning readers find books faster.',
    reverse: 'Children found books more quickly with word-only labels.',
    over: 'Pictures eliminate the need for words on library labels.',
    other: 'The children may simply have followed the colors of the pictures.',
    check: 'The time advantage persisted when every illustration was printed in black and white.',
    detail: 'The librarian used the same words in both sets of labels.',
  },
  {
    topic: 'paint drying times',
    question: 'Can gentle airflow shorten the drying time of a painted surface?',
    method: 'A team coated identical tiles with equal amounts of paint and directed a small fan at half of them.',
    result: 'The tiles facing the fan dried in 18 minutes, while the others took 27 minutes.',
    limit: 'The team used only one kind of water-based paint.',
    known: ["whether the tiles received equal amounts of paint.","how long the tiles facing the fan took to dry.","whether the team used water-based paint."],
    open: 'whether oil-based paints respond similarly to airflow',
    main: 'Gentle airflow shortened drying time for the paint tested.',
    reverse: 'The tiles facing the fan took longer to dry.',
    over: 'Airflow shortens the drying time of every paint by exactly nine minutes.',
    other: 'Heat from the motor may explain the faster drying.',
    check: 'Even with tile temperatures held equal throughout a second trial, the tiles exposed to airflow dried sooner.',
    detail: 'The team applied equal amounts of paint to each tile.',
  },
  {
    topic: 'map orientation',
    question: 'Does aligning the top of a map with the direction of travel reduce navigation errors?',
    method: 'Visitors were randomly given either a north-up map or a direction-aligned map of the same garden route.',
    result: 'Visitors with aligned maps made an average of two wrong turns, half the average for visitors with north-up maps.',
    limit: 'Every visitor walked the route in daylight.',
    known: ["whether the maps showed the same garden route.","how many wrong turns visitors with aligned maps made on average.","whether the visitors walked in daylight."],
    open: 'whether alignment has the same effect after dark',
    main: 'Aligning maps with the direction of travel reduced wrong turns on a garden route.',
    reverse: 'Visitors made fewer wrong turns with north-up maps.',
    over: 'Direction-aligned maps prevent all navigation errors in gardens.',
    other: 'The aligned maps may have been easier to read because of larger lettering.',
    check: 'An inspection revealed that both maps used identical lettering at the same size.',
    detail: 'Both maps depicted the same garden route.',
  },
  {
    topic: 'sound in a rehearsal room',
    question: 'Would hanging fabric panels reduce echoes in a rehearsal room?',
    method: 'Acousticians timed how long a recorded clap remained audible in a room before and after installing fabric panels.',
    result: 'The sound lasted 1.6 seconds before installation and 0.9 seconds afterward.',
    limit: 'Both measurements were made in an empty room.',
    known: ["whether a recorded clap was used in the room.","how long the sound lasted after installation.","whether the room was empty during both measurements."],
    open: 'whether the panels would shorten the sound by as much with an audience present',
    main: 'A clap faded more quickly in the empty room after fabric panels were installed.',
    reverse: 'The fabric panels prolonged the echo in the room.',
    over: 'Fabric panels eliminate echoes in every rehearsal room.',
    other: 'The clap may have been played at a lower volume during the second measurement.',
    check: 'A meter next to the speaker registered identical initial sound levels in both trials.',
    detail: 'The acousticians used a recording of a clap.',
  },
  {
    topic: 'museum captions',
    question: 'Does placing a question at the start of a caption encourage visitors to examine a painting longer?',
    method: 'Curators alternated between two captions for one painting, moving a question from the end to the beginning on alternate days.',
    result: 'Median viewing time rose from 24 seconds with the question last to 33 seconds with it first.',
    limit: 'The painting was a portrait with numerous background details.',
    known: ["whether the captions were changed on alternate days.","which question position yielded a higher median viewing time.","whether the portrait contained background details."],
    open: 'whether the caption would affect viewing time similarly for abstract paintings',
    main: 'Visitors tended to spend longer viewing a portrait when its caption opened with a question.',
    reverse: 'Median viewing time was higher when the question came last.',
    over: 'Opening a caption with a question guarantees that visitors understand the painting.',
    other: 'School groups with scheduled viewing periods could account for the difference.',
    check: 'The difference was unchanged when the curators excluded all school groups from their analysis.',
    detail: 'Curators changed the caption on alternate days.',
  },
  {
    topic: 'archival transcription',
    question: 'Can a second independent transcription improve the accuracy of a digital archive?',
    method: 'Archivists compared entries typed once with entries typed independently twice and reconciled wherever the versions differed.',
    result: 'Against a verified reference, the single-entry set had six errors per thousand words and the reconciled set had two.',
    limit: 'Only typewritten documents were included in the comparison.',
    known: ["whether the archivists used a verified reference.","which set had fewer errors per thousand words.","whether the comparison included typewritten documents."],
    open: 'how many errors reconciliation would prevent in handwritten documents',
    main: 'Reconciling independent transcriptions was associated with fewer errors in digitized typewritten documents.',
    reverse: 'The single-entry set contained fewer errors per thousand words.',
    over: 'Comparing two transcriptions guarantees an error-free archive.',
    other: 'The reconciled set may have contained documents with clearer print.',
    check: 'The advantage persisted when both procedures were applied to the very same pages by separate teams.',
    detail: 'Archivists checked the entries against a verified reference.',
  },
];

const task = (passage, prompt, a, d, why) => ({ passage, prompt, a, d, why });
export const supplement = {
  central: studies.map(s => task(
    [s.question, s.method, s.result, s.limit].join(' '),
    'Which choice best states the main idea of the text?', s.main, [s.reverse, s.over, s.detail],
    s.result + ' The main idea must capture that comparison. The procedure alone omits the finding, and a broader claim goes beyond the sample.')),
  'coe-text': studies.map(s => task(
    [s.method, s.result, s.other].join(' '),
    'Which finding, if true, would most directly weaken the explanation proposed in the final sentence?',
    s.check, [s.detail, s.limit, s.result],
    s.check + ' This addresses the proposed alternative directly. Repeating the original result or describing the sample leaves that explanation open.')),
  inference: studies.map(s => task(
    [s.method, s.result, s.limit, 'The study therefore leaves unresolved ______'].join(' '),
    'Which choice most logically completes the text?', s.open + '.',
    s.known,
    s.limit + ' The comparison supplies the relevant details and both outcomes, but it cannot establish ' + s.open + '.')),
  structure: studies.map((s, i) => {
    const parts = [s.question, s.method, s.result, s.limit];
    const k = [1, 2, 3, 0, 1, 3][i];
    const roles = ['It frames the question that motivates the comparison.', 'It describes the procedure used to investigate the question.',
      'It reports the observed difference between the two conditions.', 'It identifies a restriction on the scope of the findings.'];
    parts[k] = '<u>' + parts[k] + '</u>';
    return { ...task(parts.join(' '), 'Which choice best describes the function of the underlined sentence in the text as a whole?',
      roles[k], roles.filter((_, j) => j !== k), roles[k] + ' The passage moves from a research question to a method, a result, and finally a limitation.'), html: true };
  }),
  cross: studies.map(s => task(
    'Text 1\n' + s.method + ' ' + s.result + ' ' + s.other + '\n\nText 2\n' + s.check + ' ' + s.limit,
    'Which choice best describes how Text 2 relates to Text 1?',
    'It challenges a possible explanation in Text 1 while indicating a limit on the evidence.',
    ['It rejects the numerical result in Text 1 and substitutes a new estimate.', 'It confirms the explanation offered at the end of Text 1.', 'It argues that the comparison in Text 1 applies to a wider range of settings.'],
    s.check + ' This undermines the proposed explanation without disputing the original numbers. The final sentence narrows the scope of the evidence.')),
  synthesis: studies.map((s, i) => {
    const facts = [s.method, s.result, s.limit, s.check];
    const goals = ['describe a feature of the original procedure', 'compare the two original outcomes quantitatively', 'highlight a limitation of the original sample or setting', 'present additional evidence addressing a possible alternative explanation'];
    const k = [1, 0, 3, 2, 1, 3][i];
    return task('A student researching ' + s.topic + ' has taken these notes:\n\n• ' + [s.method, s.result, s.limit, s.other, s.check].join('\n• '),
      'The student wants to ' + goals[k] + '. Which choice most effectively uses relevant information from the notes to accomplish this goal?',
      facts[k], facts.filter((_, j) => j !== k), 'The goal is to ' + goals[k] + '. ' + facts[k] + ' The other statements concern different parts of the investigation.');
  }),
};

for (const items of Object.values(supplement)) {
  items.forEach((item, i) => { item.investigation = studies[i].topic; });
}

const completion = (prompt, rows) => rows.map(([text, answer, alternatives, reason]) =>
  task(text, prompt, answer, alternatives, reason));

supplement.wic = completion('Which choice completes the text with the most logical and precise word or phrase?', [
  ['To ______ the fragile paper from sunlight, the curator placed the letter in a drawer between viewings.', 'shield', ['release', 'borrow', 'derive'], 'The drawer blocks the light, so the curator is protecting the paper.'],
  ['The trail divides near a spring, but the two paths ______ at a single bridge farther downstream.', 'converge', ['diverge', 'originate', 'vanish'], 'The paths come together again at one crossing.'],
  ['Although the two portraits appear identical at first, close inspection reveals a ______ difference in the tilt of the chin.', 'subtle', ['conspicuous', 'hypothetical', 'dramatic'], 'A difference visible only on close inspection is difficult to detect.'],
  ['Rather than reproduce each speech in full, the editor decided to ______ the proceedings into a two-page summary.', 'condense', ['amplify', 'translate', 'prolong'], 'The editor reduces the volume of material while preserving its substance.'],
  ['The discovery of earlier drafts did little to ______ the dispute over authorship, since every draft bore the same illegible initials.', 'resolve', ['provoke', 'document', 'anticipate'], 'The initials provide no decisive evidence, leaving the existing dispute unsettled.'],
  ['Far from being a permanent commitment, the council’s endorsement was ______, subject to withdrawal if the revised cost estimate exceeded the budget.', 'provisional', ['unequivocal', 'irrevocable', 'retrospective'], 'The condition makes the endorsement temporary and open to revision.'],
]);

supplement.transitions = completion('Which choice completes the text with the most logical transition?', [
  ['A storm damaged the only road to the observatory. ______ the evening tour was canceled because visitors could not reach the site.', 'Consequently,', ['Similarly,', 'Nevertheless,', 'For example,'], 'The road closure caused the cancellation.'],
  ['The archive accepts many kinds of everyday documents. ______ it recently acquired a collection of handwritten shopping lists.', 'For instance,', ['Instead,', 'Conversely,', 'Even so,'], 'Shopping lists illustrate the general category of everyday documents.'],
  ['A printed timetable can remain in use for months without revision. A digital display, ______ can reflect a delay within seconds.', 'by contrast,', ['for example,', 'as a result,', 'likewise,'], 'The second sentence contrasts two different rates of updating.'],
  ['The team predicted that few residents would attend the meeting. ______ every seat was taken before the doors officially opened.', 'In fact,', ['In other words,', 'For this reason,', 'Likewise,'], 'The actual turnout corrects the prediction rather than restating it.'],
  ['The editors arranged the letters by recipient, not by date. ______ two letters written decades apart may appear on consecutive pages if addressed to the same person.', 'As a result,', ['Even so,', 'Conversely,', 'In the meantime,'], 'The juxtaposition follows from grouping by recipient regardless of date.'],
  ['The index counts distinct titles, regardless of the number of copies held. ______ a library with fifty copies of a single novel receives the same score as one with just one copy of that novel, assuming neither owns other titles.', 'Thus,', ['On the contrary,', 'Nevertheless,', 'Meanwhile,'], 'Equal scores follow directly from counting titles only.'],
]);

const grammar = 'Which choice completes the text so that it conforms to the conventions of Standard English?';
supplement.boundaries = completion(grammar, [
  ['The orchestra finished its final ______ the conductor lowered her baton.', 'chord, and', ['chord,', 'chord and,', 'chord'], 'A comma followed by a coordinating conjunction joins the two independent clauses.'],
  ['Before the ferry reached the ______ passengers gathered on deck.', 'pier,', ['pier;', 'pier:', 'pier'], 'A comma separates the introductory dependent clause from the main clause.'],
  ['The exhibit includes three ______ a compass, a sextant, and a telescope.', 'instruments:', ['instruments;', 'instruments and', 'instruments'], 'A complete clause introduces a list specifying the three instruments.'],
  ['The upper gallery, which overlooks the ______ opens at noon.', 'courtyard,', ['courtyard', 'courtyard;', 'courtyard:'], 'A second comma closes the nonessential clause beginning with “which.”'],
  ['The first design required fewer ______ however, the second was easier to repair.', 'parts;', ['parts,', 'parts', 'parts and,'], 'A semicolon separates independent clauses linked by the introductory adverb “however.”'],
  ['The sole surviving copy of the score—a manuscript once thought ______ was discovered in a private collection.', 'lost—', ['lost,', 'lost;', 'lost:'], 'A matching dash closes the interruption before the main verb “was discovered.”'],
]);
supplement.fss = completion(grammar, [
  ['Each of the paintings in the two galleries ______ a small label below the frame.', 'has', ['have', 'having', 'to have'], 'The singular subject “Each” takes “has” regardless of the intervening plural nouns.'],
  ['Last Saturday, the volunteers ______ more than two hundred trees along the riverbank.', 'planted', ['plant', 'will plant', 'have planted'], 'The completed action at a specified past time requires the simple past.'],
  ['The new recording of the songs that the twins wrote together ______ several additional verses.', 'includes', ['include', 'including', 'to include'], 'The main subject is the singular noun “recording.” The relative clause modifies “songs.”'],
  ['By the time the first guests arrived yesterday, the chef ______ all six desserts.', 'had prepared', ['will prepare', 'has prepared', 'prepares'], 'The past perfect marks completion before another past event.'],
  ['After examining the damaged binding under a microscope, ______', 'the conservator identified the original thread.', ['the original thread became visible.', 'the binding revealed its original thread.', 'the age of the thread was clear.'], 'The opening modifier requires a subject who could examine the binding. Only the conservator can perform that action.'],
  ['Neither the length of the rehearsals nor the number of musicians involved ______ the director’s decision to postpone the concert.', 'explains', ['explain', 'explaining', 'have explained'], 'Both coordinated subjects are singular. The nearer subject is “number,” not “musicians.”'],
]);
