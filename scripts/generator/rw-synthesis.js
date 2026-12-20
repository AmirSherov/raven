// Rhetorical Synthesis. Each record has notes and four goals; the sentence for each goal is accurate to the
// notes, so the other three goals' sentences are accurate-but-off-goal distractors (as on the real test).
// goal: { g: goal (follows "wants to"), s: sentence, why: why it achieves the goal, does: what it does instead }
const G = (g, s, why, does) => ({ g, s, why, does });

export const SYNTH = [
  {
    notes: ['Zitkála-Šá (1876–1938) was a Yankton Dakota writer and activist.', 'In 1901, she published Old Indian Legends, a collection of Dakota stories.', 'She wrote the libretto for The Sun Dance Opera (1913), the first opera co-written by a Native American.', 'She co-founded the National Council of American Indians in 1926.', 'The council advocated for Native Americans\' citizenship and voting rights.'],
    goals: [
      G('emphasize Zitkála-Šá\'s contributions to music', 'Zitkála-Šá wrote the libretto for The Sun Dance Opera (1913), the first opera co-written by a Native American.', 'It highlights her groundbreaking work on an opera.', 'focuses on a different kind of contribution'),
      G('introduce Zitkála-Šá to an audience unfamiliar with her', 'Zitkála-Šá (1876–1938) was a Yankton Dakota writer and activist who published collections of stories and co-founded a national advocacy organization.', 'It identifies who she was and summarizes her main work for readers who do not know her.', 'assumes the reader already knows who Zitkála-Šá was'),
      G('describe the goals of the organization Zitkála-Šá co-founded', 'The National Council of American Indians, which Zitkála-Šá co-founded in 1926, advocated for Native Americans\' citizenship and voting rights.', 'It names the council and states what it advocated for.', 'does not describe the council\'s goals'),
      G('present a work of literature by Zitkála-Šá', 'In 1901, Zitkála-Šá published Old Indian Legends, a collection of Dakota stories.', 'It names and describes her 1901 story collection.', 'does not present one of her literary works'),
    ],
  },
  {
    notes: ['Tardigrades are microscopic animals about 0.5 millimeters long.', 'They can survive temperatures from −272°C to 150°C.', 'In 2007, tardigrades were exposed to the vacuum of space for 10 days.', 'Many survived and later reproduced normally.', 'Scientists hope studying tardigrades will help them protect human cells from damage.'],
    goals: [
      G('emphasize the range of temperatures tardigrades can tolerate', 'Tardigrades can survive temperatures as low as −272°C and as high as 150°C.', 'It gives both extremes of the temperature range.', 'does not mention the temperature range'),
      G('describe the 2007 experiment and its outcome', 'In 2007, tardigrades were exposed to the vacuum of space for 10 days; many survived and later reproduced normally.', 'It describes what was done and what happened.', 'does not describe the 2007 experiment and its outcome'),
      G('explain why scientists are interested in studying tardigrades', 'Scientists study tardigrades in hopes of learning how to protect human cells from damage.', 'It states the scientists\' motivation.', 'does not explain scientists\' reasons for studying the animals'),
      G('emphasize how small tardigrades are', 'Tardigrades are microscopic animals measuring only about half a millimeter in length.', 'It stresses their tiny size.', 'says nothing about their size'),
    ],
  },
  {
    notes: ['The Hagia Sophia is a building in Istanbul, Türkiye.', 'It was completed in 537 CE as a cathedral.', 'Its central dome is about 31 meters in diameter.', 'It was converted into a mosque in 1453.', 'The Pantheon in Rome, completed around 125 CE, has a dome about 43 meters in diameter.'],
    goals: [
      G('compare the sizes of the domes of the Hagia Sophia and the Pantheon', 'The Pantheon\'s dome, about 43 meters across, is wider than the Hagia Sophia\'s dome, which measures about 31 meters.', 'It directly compares the two domes\' diameters.', 'does not compare the two domes'),
      G('emphasize how the Hagia Sophia\'s use has changed over time', 'Completed in 537 CE as a cathedral, the Hagia Sophia was converted into a mosque in 1453.', 'It contrasts the building\'s original and later uses.', 'does not address changes in the building\'s use'),
      G('indicate which of the two buildings is older', 'The Pantheon, completed around 125 CE, is about four centuries older than the Hagia Sophia, completed in 537 CE.', 'It states the completion dates and identifies the older building.', 'does not indicate which building is older'),
      G('provide the location of the Hagia Sophia', 'The Hagia Sophia is located in Istanbul, Türkiye.', 'It states where the building is.', 'does not give the building\'s location'),
    ],
  },
  {
    notes: ['Researchers studied 1,200 adults over 10 years.', 'Participants recorded how often they ate meals with others.', 'Those who ate with others at least five times a week reported higher life satisfaction.', 'The effect remained after accounting for income and health.', 'The researchers concluded that shared meals may support well-being.'],
    goals: [
      G('present the study\'s methodology', 'Over 10 years, researchers asked 1,200 adults to record how often they ate meals with others.', 'It describes who was studied, for how long, and what was measured.', 'does not describe how the study was conducted'),
      G('present the study\'s main finding', 'Adults who ate with others at least five times a week reported higher life satisfaction.', 'It states the result.', 'does not state the study\'s main result'),
      G('emphasize that the finding was not explained by income or health', 'The link between shared meals and life satisfaction held even after researchers accounted for participants\' income and health.', 'It addresses the possibility that income or health explains the link.', 'does not address income or health'),
      G('state the researchers\' conclusion', 'The researchers concluded that eating with others may support well-being.', 'It gives the conclusion the researchers drew.', 'does not present the researchers\' conclusion'),
    ],
  },
  {
    notes: ['Octavia E. Butler (1947–2006) was an American science fiction writer.', 'Her novel Kindred (1979) follows a Black woman transported from 1976 California to a Maryland plantation in the early 1800s.', 'Her novel Parable of the Sower (1993) is set in a future California devastated by climate change.', 'In 1995, she became the first science fiction writer to receive a MacArthur Fellowship.', 'Her work often explores power, survival, and community.'],
    goals: [
      G('emphasize a difference between the settings of Kindred and Parable of the Sower', 'While Kindred takes its protagonist back to a plantation in the early 1800s, Parable of the Sower is set in a future California devastated by climate change.', 'It contrasts the past setting of one novel with the future setting of the other.', 'does not contrast the two novels\' settings'),
      G('highlight an honor Butler received', 'In 1995, Octavia E. Butler became the first science fiction writer to receive a MacArthur Fellowship.', 'It identifies the MacArthur Fellowship and its significance.', 'does not mention an honor she received'),
      G('identify themes that appear in Butler\'s work', 'Octavia E. Butler\'s fiction often explores power, survival, and community.', 'It names her recurring themes.', 'does not identify themes in her work'),
      G('summarize the premise of Kindred', 'In Butler\'s 1979 novel Kindred, a Black woman is transported from 1976 California to a Maryland plantation in the early 1800s.', 'It explains what happens in the novel.', 'does not summarize the premise of Kindred'),
    ],
  },
  {
    notes: ['Mangrove forests grow along tropical coastlines.', 'Their roots trap sediment and slow incoming waves.', 'Mangroves store up to four times more carbon per hectare than most tropical forests.', 'About 35 percent of the world\'s mangroves were lost between 1980 and 2000.', 'Shrimp farming and coastal development are major causes of mangrove loss.'],
    goals: [
      G('emphasize the role of mangroves in protecting coastlines', 'By trapping sediment and slowing incoming waves, mangrove roots help protect tropical coastlines.', 'It explains how mangroves protect coasts.', 'does not address coastal protection'),
      G('emphasize the value of mangroves in storing carbon', 'Mangrove forests can store up to four times more carbon per hectare than most tropical forests.', 'It highlights their carbon storage.', 'does not address carbon storage'),
      G('indicate the extent of mangrove loss in recent decades', 'About 35 percent of the world\'s mangroves were lost between 1980 and 2000.', 'It gives the amount and period of loss.', 'does not indicate how much mangrove forest has been lost'),
      G('identify causes of mangrove loss', 'Shrimp farming and coastal development are major causes of the loss of mangrove forests.', 'It names what is driving the loss.', 'does not identify causes of mangrove loss'),
    ],
  },
  {
    notes: ['The Voyager 1 spacecraft was launched by NASA in 1977.', 'It flew past Jupiter in 1979 and Saturn in 1980.', 'In 2012, it became the first human-made object to enter interstellar space.', 'It carries a gold-plated record with sounds and images from Earth.', 'It is more than 24 billion kilometers from Earth.'],
    goals: [
      G('emphasize Voyager 1\'s historic achievement', 'In 2012, Voyager 1 became the first human-made object to enter interstellar space.', 'It highlights a first in history.', 'does not mention the spacecraft\'s historic first'),
      G('describe what Voyager 1 carries', 'Voyager 1 carries a gold-plated record containing sounds and images from Earth.', 'It describes the record on board.', 'does not describe what the spacecraft carries'),
      G('emphasize how far Voyager 1 has traveled', 'Launched in 1977, Voyager 1 is now more than 24 billion kilometers from Earth.', 'It stresses its enormous distance from Earth.', 'does not emphasize its distance from Earth'),
      G('list the planets Voyager 1 visited, in order', 'Voyager 1 flew past Jupiter in 1979 and then past Saturn in 1980.', 'It names the planets in the order visited.', 'does not list the planets it visited'),
    ],
  },
  {
    notes: ['Gamelan is a traditional ensemble music of Indonesia.', 'It is played mainly on bronze percussion instruments such as gongs and metallophones.', 'Javanese gamelan tends to be slow and meditative.', 'Balinese gamelan tends to be fast and dramatic, with sudden changes in tempo.', 'The French composer Claude Debussy heard gamelan in 1889 and was influenced by it.'],
    goals: [
      G('contrast Javanese and Balinese gamelan', 'Whereas Javanese gamelan tends to be slow and meditative, Balinese gamelan is often fast and dramatic.', 'It sets the two styles against each other.', 'does not contrast the two styles'),
      G('describe the instruments used in gamelan', 'Gamelan is played mainly on bronze percussion instruments, including gongs and metallophones.', 'It identifies the instruments.', 'does not describe gamelan\'s instruments'),
      G('emphasize gamelan\'s influence beyond Indonesia', 'After hearing gamelan in 1889, French composer Claude Debussy was influenced by the Indonesian music.', 'It shows the music influencing a European composer.', 'does not address influence outside Indonesia'),
      G('define gamelan for an audience unfamiliar with it', 'Gamelan is a traditional ensemble music of Indonesia.', 'It explains what gamelan is in basic terms.', 'assumes the reader already knows what gamelan is'),
    ],
  },
  {
    notes: ['In 2019, researchers trained rats to drive small "cars" to reach food.', 'Rats that lived in enriched environments with toys and climbing structures learned to drive faster.', 'Driving lowered the rats\' levels of a stress hormone.', 'The researchers suggested that mastering a task may reduce stress.', 'The study was led by neuroscientist Kelly Lambert.'],
    goals: [
      G('compare how quickly two groups of rats learned to drive', 'Rats raised in enriched environments with toys and climbing structures learned to drive faster than other rats did.', 'It compares the learning speed of enriched and other rats.', 'does not compare the groups\' learning speed'),
      G('present a finding about the rats\' stress levels', 'Driving lowered the rats\' levels of a stress hormone.', 'It states the effect on stress.', 'does not present the stress finding'),
      G('state the researchers\' interpretation of their findings', 'The researchers suggested that mastering a task may help reduce stress.', 'It gives the researchers\' explanation.', 'does not give the researchers\' interpretation'),
      G('introduce the study and its lead researcher', 'In 2019, a team led by neuroscientist Kelly Lambert trained rats to drive small cars to reach food.', 'It identifies the study, its date, and who led it.', 'does not identify the study\'s leader'),
    ],
  },
  {
    notes: ['The Great Green Wall is an African project begun in 2007.', 'Its goal is to restore 100 million hectares of degraded land across the Sahel.', 'The Sahel is a semi-arid region south of the Sahara Desert.', 'By 2020, about 18 percent of the goal had been reached.', 'Farmers in Niger have restored land by protecting tree stumps that regrow naturally.'],
    goals: [
      G('state the goal of the Great Green Wall', 'Begun in 2007, the Great Green Wall aims to restore 100 million hectares of degraded land across the Sahel.', 'It states the project\'s aim.', 'does not state the project\'s goal'),
      G('describe the project\'s progress by 2020', 'By 2020, the Great Green Wall had reached about 18 percent of its land-restoration goal.', 'It reports progress at a specific date.', 'does not describe the project\'s progress'),
      G('give an example of a land-restoration method', 'In Niger, farmers have restored land by protecting tree stumps that regrow naturally.', 'It describes a specific restoration technique.', 'does not give an example of a restoration method'),
      G('explain where the Sahel is', 'The Sahel is a semi-arid region located just south of the Sahara Desert.', 'It locates the region.', 'does not explain where the Sahel is'),
    ],
  },
  {
    notes: ['Ada Lovelace (1815–1852) was an English mathematician.', 'She worked with Charles Babbage on his design for the Analytical Engine, a mechanical computer.', 'In 1843, she published notes describing how the machine could calculate a sequence called Bernoulli numbers.', 'Her notes are often considered the first published computer program.', 'She suggested the machine might someday compose music.'],
    goals: [
      G('emphasize Lovelace\'s forward-looking ideas about computing', 'Ada Lovelace suggested that the Analytical Engine might someday compose music, imagining uses far beyond calculation.', 'It shows her imagining future possibilities.', 'does not emphasize her visionary ideas'),
      G('explain why Lovelace\'s 1843 notes are considered significant', 'Ada Lovelace\'s 1843 notes, which described how a machine could calculate Bernoulli numbers, are often considered the first published computer program.', 'It explains the notes\' historic importance.', 'does not explain the significance of the 1843 notes'),
      G('identify Lovelace\'s collaborator', 'Ada Lovelace worked with Charles Babbage on his design for the Analytical Engine.', 'It names Babbage as her collaborator.', 'does not identify her collaborator'),
      G('introduce Lovelace to an audience unfamiliar with her', 'Ada Lovelace (1815–1852) was an English mathematician known for her early work on a mechanical computer.', 'It identifies who she was and why she is known.', 'assumes the reader already knows who she was'),
    ],
  },
  {
    notes: ['Coffee plants originated in the highlands of Ethiopia.', 'Arabica coffee accounts for about 60 percent of world production.', 'Robusta coffee contains about twice as much caffeine as arabica.', 'Robusta plants are more resistant to disease and heat than arabica plants.', 'Climate change may reduce areas suitable for growing arabica by half by 2050.'],
    goals: [
      G('emphasize an advantage of robusta plants over arabica plants', 'Robusta plants are more resistant to disease and heat than arabica plants are.', 'It identifies robusta\'s greater hardiness.', 'does not identify an advantage of robusta plants'),
      G('emphasize a threat facing arabica coffee', 'Climate change could cut the land suitable for growing arabica coffee in half by 2050.', 'It describes the danger from climate change.', 'does not describe a threat to arabica'),
      G('compare the caffeine content of the two coffees', 'Robusta coffee contains about twice as much caffeine as arabica.', 'It directly compares caffeine levels.', 'does not compare caffeine content'),
      G('indicate where coffee plants originated', 'Coffee plants originated in the highlands of Ethiopia.', 'It states coffee\'s place of origin.', 'does not indicate where coffee originated'),
    ],
  },
  {
    notes: ['Researchers tested whether dogs understand human pointing.', 'Puppies 8 weeks old followed a person\'s pointing gesture to find hidden food.', 'Wolf pups raised by humans did not reliably follow pointing.', 'The puppies had little prior experience with people.', 'The researchers concluded that dogs may have an inborn ability to understand human gestures.'],
    goals: [
      G('contrast the performance of puppies and wolf pups', 'Unlike wolf pups raised by humans, 8-week-old puppies followed a person\'s pointing gesture to find hidden food.', 'It sets the puppies\' success against the wolf pups\' failure.', 'does not contrast the puppies and wolf pups'),
      G('explain why the puppies\' age and experience matter to the conclusion', 'Because the puppies were young and had little prior experience with people, their success suggests the ability may be inborn rather than learned.', 'It links their lack of experience to the inborn-ability conclusion.', 'does not explain the importance of the puppies\' age and experience'),
      G('state the question the researchers investigated', 'Researchers wanted to know whether dogs understand human pointing gestures.', 'It states the research question.', 'does not state the research question'),
      G('state the researchers\' conclusion', 'The researchers concluded that dogs may be born with an ability to understand human gestures.', 'It presents the conclusion.', 'does not state the conclusion'),
    ],
  },
  {
    notes: ['The Kente cloth of Ghana is woven in narrow strips about 10 centimeters wide.', 'The strips are sewn together to make larger cloths.', 'Each pattern and color has a name and meaning.', 'Gold often symbolizes wealth, and green often symbolizes growth.', 'Kente was originally worn by royalty for special occasions.'],
    goals: [
      G('describe how Kente cloth is made', 'Kente cloth is woven in narrow strips about 10 centimeters wide, which are then sewn together into larger cloths.', 'It describes the weaving and assembly process.', 'does not describe how the cloth is made'),
      G('give examples of the symbolism of Kente colors', 'In Kente cloth, gold often symbolizes wealth, while green often symbolizes growth.', 'It gives specific colors and their meanings.', 'does not give examples of color symbolism'),
      G('emphasize Kente\'s historical association with royalty', 'Kente cloth was originally worn by royalty for special occasions.', 'It stresses Kente\'s royal origins.', 'does not mention royalty'),
      G('emphasize that Kente patterns carry meaning', 'Each pattern and color in Kente cloth has its own name and meaning.', 'It stresses that patterns are meaningful.', 'does not emphasize that patterns carry meaning'),
    ],
  },
  {
    notes: ['A study compared students who studied in one long session with students who spread studying across several short sessions.', 'Both groups studied for a total of three hours.', 'On a test one month later, the spaced group scored 25 percent higher.', 'On a test the next day, the two groups scored about the same.', 'This pattern is known as the spacing effect.'],
    goals: [
      G('emphasize that the benefit of spaced studying appeared only over the long term', 'Although both groups scored about the same the next day, the spaced group scored 25 percent higher a month later.', 'It contrasts the short-term and long-term results.', 'does not contrast short-term and long-term results'),
      G('describe the study\'s design', 'Researchers compared students who studied for three hours in one session with students who spread the same three hours across several short sessions.', 'It describes the groups being compared.', 'does not describe how the study was designed'),
      G('name the phenomenon the study illustrates', 'The study\'s results illustrate a pattern known as the spacing effect.', 'It names the phenomenon.', 'does not name the phenomenon'),
      G('emphasize that the two groups studied for the same total amount of time', 'Both groups of students studied for exactly the same total time: three hours.', 'It stresses the equal study time.', 'does not emphasize the equal study time'),
    ],
  },
  {
    notes: ['The Burj Khalifa in Dubai is 828 meters tall.', 'It was completed in 2010.', 'The Jeddah Tower in Saudi Arabia is planned to be more than 1,000 meters tall.', 'Construction of the Jeddah Tower began in 2013 but has been delayed.', 'The Burj Khalifa\'s design was inspired by a desert flower.'],
    goals: [
      G('compare the heights of the two buildings', 'If completed as planned, the Jeddah Tower will surpass the 828-meter Burj Khalifa, reaching more than 1,000 meters.', 'It compares the two heights.', 'does not compare the buildings\' heights'),
      G('describe the inspiration for the Burj Khalifa\'s design', 'The design of the Burj Khalifa was inspired by a desert flower.', 'It identifies the design inspiration.', 'does not describe the design inspiration'),
      G('describe the status of the Jeddah Tower\'s construction', 'Construction of the Jeddah Tower began in 2013 but has been delayed.', 'It reports when construction began and its current status.', 'does not describe the construction status'),
      G('indicate when the Burj Khalifa was completed', 'The Burj Khalifa in Dubai was completed in 2010.', 'It gives the completion date.', 'does not indicate when the Burj Khalifa was completed'),
    ],
  },
  {
    notes: ['Bioluminescence is light produced by living organisms.', 'About 76 percent of deep-sea animals are bioluminescent.', 'Anglerfish use a glowing lure to attract prey.', 'Some squid release glowing ink to confuse predators.', 'Fireflies use flashing light to attract mates.'],
    goals: [
      G('give an example of bioluminescence used for defense', 'Some squid release glowing ink to confuse predators.', 'It shows light used to escape predators.', 'does not show bioluminescence used for defense'),
      G('give an example of bioluminescence used to hunt', 'Anglerfish use a glowing lure to attract prey.', 'It shows light used to catch prey.', 'does not show bioluminescence used for hunting'),
      G('emphasize how common bioluminescence is in the deep sea', 'About three-quarters of deep-sea animals are bioluminescent.', 'It stresses how widespread the trait is.', 'does not address how common bioluminescence is'),
      G('give an example of bioluminescence used in reproduction', 'Fireflies use flashing light to attract mates.', 'It shows light used to find mates.', 'does not show bioluminescence used in reproduction'),
    ],
  },
  {
    notes: ['The Treaty of Westphalia was signed in 1648.', 'It ended the Thirty Years\' War in central Europe.', 'It recognized the right of rulers to determine their territories\' religion.', 'Historians often cite it as the origin of the modern system of sovereign states.', 'Some historians argue this view oversimplifies the treaty\'s effects.'],
    goals: [
      G('emphasize the treaty\'s significance according to many historians', 'Historians often cite the 1648 Treaty of Westphalia as the origin of the modern system of sovereign states.', 'It explains the treaty\'s reputed importance.', 'does not emphasize the treaty\'s significance'),
      G('indicate that historians disagree about the treaty\'s effects', 'While many historians see the Treaty of Westphalia as the origin of the modern state system, others argue this view oversimplifies its effects.', 'It presents both positions.', 'does not indicate disagreement among historians'),
      G('identify the conflict the treaty ended', 'The Treaty of Westphalia ended the Thirty Years\' War in central Europe.', 'It names the war.', 'does not identify the conflict the treaty ended'),
      G('describe a provision of the treaty concerning religion', 'The Treaty of Westphalia recognized the right of rulers to determine the religion of their territories.', 'It describes the religious provision.', 'does not describe the religious provision'),
    ],
  },
  {
    notes: ['Researchers fitted 40 gray seals with tags that recorded diving behavior.', 'Seals dove to an average depth of 60 meters.', 'Some dives lasted more than 20 minutes.', 'Seals dove more often at night than during the day.', 'The researchers suspect seals hunt at night when their prey rises toward the surface.'],
    goals: [
      G('present the study\'s methodology', 'Researchers fitted 40 gray seals with tags that recorded their diving behavior.', 'It explains how data were collected.', 'does not describe the methodology'),
      G('present a finding about when seals dive most', 'Gray seals dove more often at night than during the day.', 'It reports the timing pattern.', 'does not present the finding about timing'),
      G('offer a possible explanation for a pattern in the data', 'The researchers suspect seals dive more at night because their prey rises toward the surface then.', 'It proposes a reason for the nighttime pattern.', 'does not explain any pattern'),
      G('emphasize the seals\' diving capabilities', 'Gray seals dove to an average depth of 60 meters, and some dives lasted more than 20 minutes.', 'It stresses depth and duration.', 'does not emphasize diving capabilities'),
    ],
  },
  {
    notes: ['Haiku is a form of Japanese poetry.', 'A traditional haiku has three lines of five, seven, and five syllables.', 'Haiku often include a seasonal reference called a kigo.', 'Matsuo Bashō (1644–1694) is considered the greatest haiku master.', 'Many English-language haiku do not follow the 5-7-5 pattern strictly.'],
    goals: [
      G('describe the structure of a traditional haiku', 'A traditional haiku consists of three lines of five, seven, and five syllables.', 'It describes the line and syllable structure.', 'does not describe haiku structure'),
      G('emphasize a difference between traditional and English-language haiku', 'Unlike traditional haiku, many English-language haiku do not strictly follow the 5-7-5 syllable pattern.', 'It contrasts the two traditions.', 'does not contrast traditional and English-language haiku'),
      G('identify a celebrated haiku poet', 'Matsuo Bashō (1644–1694) is considered the greatest master of haiku.', 'It names and praises Bashō.', 'does not identify a celebrated poet'),
      G('explain what a kigo is', 'A kigo is a seasonal reference often included in haiku.', 'It defines the term.', 'does not explain what a kigo is'),
    ],
  },
  {
    notes: ['Lithium-ion batteries power most smartphones and electric cars.', 'Lithium is mined mainly in Australia, Chile, and China.', 'Sodium-ion batteries use sodium, which is far more abundant than lithium.', 'Sodium-ion batteries currently store less energy per kilogram.', 'Some companies began selling cars with sodium-ion batteries in 2023.'],
    goals: [
      G('emphasize an advantage of sodium-ion batteries', 'Sodium-ion batteries use sodium, which is far more abundant than lithium.', 'It highlights sodium\'s abundance.', 'does not identify an advantage of sodium-ion batteries'),
      G('emphasize a disadvantage of sodium-ion batteries', 'Sodium-ion batteries currently store less energy per kilogram than lithium-ion batteries do.', 'It identifies their lower energy storage.', 'does not identify a disadvantage of sodium-ion batteries'),
      G('indicate where lithium is mainly mined', 'Lithium is mined mainly in Australia, Chile, and China.', 'It names the main sources.', 'does not indicate where lithium is mined'),
      G('indicate that sodium-ion batteries have begun to be used commercially', 'In 2023, some companies began selling cars powered by sodium-ion batteries.', 'It reports commercial use.', 'does not indicate commercial use'),
    ],
  },
  {
    notes: ['Maria Montessori (1870–1952) was an Italian physician and educator.', 'She opened her first school, the Casa dei Bambini, in Rome in 1907.', 'Her method emphasizes hands-on learning and children\'s independence.', 'Classrooms often group children of different ages together.', 'Today, there are thousands of Montessori schools worldwide.'],
    goals: [
      G('describe key principles of the Montessori method', 'The Montessori method emphasizes hands-on learning and children\'s independence.', 'It names the method\'s principles.', 'does not describe the method\'s principles'),
      G('emphasize the method\'s worldwide reach today', 'Today, thousands of Montessori schools operate around the world.', 'It stresses the method\'s global spread.', 'does not emphasize the method\'s reach'),
      G('describe how Montessori classrooms are often organized', 'Montessori classrooms often group together children of different ages.', 'It describes classroom organization.', 'does not describe classroom organization'),
      G('indicate when and where Montessori opened her first school', 'Maria Montessori opened her first school, the Casa dei Bambini, in Rome in 1907.', 'It gives the date and place.', 'does not indicate when and where she opened her first school'),
    ],
  },
  {
    notes: ['Researchers studied two populations of the same lizard species.', 'One population lived on an island with many predators; the other lived on an island with few.', 'Lizards on the predator-rich island had longer legs.', 'Longer legs allow faster running.', 'The researchers concluded that predators may drive the evolution of longer legs.'],
    goals: [
      G('emphasize the difference between the two populations', 'Lizards on the island with many predators had longer legs than lizards on the island with few predators.', 'It compares leg length across populations.', 'does not compare the two populations'),
      G('explain why longer legs might be advantageous', 'Longer legs allow lizards to run faster.', 'It explains the benefit of longer legs.', 'does not explain why longer legs help'),
      G('present the researchers\' conclusion', 'The researchers concluded that predators may drive the evolution of longer legs in lizards.', 'It presents the conclusion.', 'does not present the conclusion'),
      G('describe the populations the researchers studied', 'Researchers studied two populations of one lizard species: one on an island with many predators and one on an island with few.', 'It describes both populations.', 'does not describe the populations studied'),
    ],
  },
  {
    notes: ['The Silk Road was a network of trade routes linking China and the Mediterranean.', 'It was active from about 130 BCE to 1453 CE.', 'Silk, spices, and precious metals were traded along it.', 'Ideas, religions, and technologies such as papermaking also spread along it.', 'The name "Silk Road" was coined by a German geographer in 1877.'],
    goals: [
      G('emphasize that the Silk Road spread more than goods', 'Along with silk and spices, the Silk Road carried ideas, religions, and technologies such as papermaking.', 'It stresses the exchange of ideas and technology.', 'does not emphasize the spread of ideas'),
      G('indicate the origin of the name "Silk Road"', 'The term "Silk Road" was coined by a German geographer in 1877.', 'It explains where the name came from.', 'does not explain the origin of the name'),
      G('indicate how long the Silk Road was active', 'The Silk Road was active for more than 1,500 years, from about 130 BCE to 1453 CE.', 'It gives its span of activity.', 'does not indicate how long the routes were active'),
      G('identify the regions the Silk Road connected', 'The Silk Road was a network of trade routes linking China and the Mediterranean.', 'It identifies the connected regions.', 'does not identify the regions connected'),
    ],
  },
  {
    notes: ['Urban gardens can reduce food costs for participating households.', 'A study in Detroit found gardeners ate about 1.4 more servings of vegetables per day than non-gardeners.', 'Urban gardens can reduce stormwater runoff.', 'Some cities offer vacant lots to residents for gardening.', 'Soil in some city lots contains lead and must be tested before planting.'],
    goals: [
      G('present evidence of a health benefit of urban gardening', 'A Detroit study found that gardeners ate about 1.4 more servings of vegetables per day than non-gardeners.', 'It gives evidence about diet.', 'does not present evidence of a health benefit'),
      G('identify an environmental benefit of urban gardens', 'Urban gardens can help reduce stormwater runoff.', 'It names an environmental benefit.', 'does not identify an environmental benefit'),
      G('caution readers about a potential risk of urban gardening', 'Because soil in some city lots contains lead, it must be tested before planting.', 'It warns of contamination.', 'does not warn about a risk'),
      G('describe a way cities support urban gardening', 'Some cities offer vacant lots to residents who want to garden.', 'It describes a city program.', 'does not describe city support'),
    ],
  },
  {
    notes: ['Mansa Musa ruled the Mali Empire from about 1312 to 1337.', 'Mali was a major source of gold.', 'In 1324, he made a pilgrimage to Mecca with thousands of attendants.', 'He gave away so much gold in Cairo that its value there fell for years.', 'He funded the construction of mosques and schools in Timbuktu.'],
    goals: [
      G('emphasize the economic impact of Mansa Musa\'s pilgrimage', 'During his 1324 pilgrimage, Mansa Musa gave away so much gold in Cairo that its value there fell for years.', 'It describes the effect on gold\'s value.', 'does not describe an economic impact of the pilgrimage'),
      G('emphasize Mansa Musa\'s support for learning', 'Mansa Musa funded the construction of mosques and schools in Timbuktu.', 'It highlights his building of schools.', 'does not emphasize support for learning'),
      G('explain the source of the Mali Empire\'s wealth', 'The Mali Empire was a major source of gold.', 'It identifies gold as the source of wealth.', 'does not explain the empire\'s wealth'),
      G('indicate the period of Mansa Musa\'s reign', 'Mansa Musa ruled the Mali Empire from about 1312 to 1337.', 'It gives the dates of his reign.', 'does not indicate when he ruled'),
    ],
  },
  {
    notes: ['Researchers asked 300 volunteers to walk outdoors for 20 minutes a day for eight weeks.', 'Half walked in a park; half walked along city streets.', 'The park group reported lower stress at the end of the study.', 'Both groups showed similar improvements in fitness.', 'The researchers suggest that green space may provide mental benefits beyond those of exercise.'],
    goals: [
      G('emphasize a similarity between the two groups\' results', 'The park walkers and street walkers showed similar improvements in fitness.', 'It points out the shared result.', 'does not point out a similarity in results'),
      G('emphasize a difference between the two groups\' results', 'At the end of the study, the park walkers reported lower stress than the street walkers did.', 'It points out the difference in stress.', 'does not point out a difference in results'),
      G('describe the study\'s procedure', 'For eight weeks, 300 volunteers walked outdoors for 20 minutes a day, half in a park and half along city streets.', 'It describes what participants did.', 'does not describe the procedure'),
      G('present the researchers\' interpretation', 'The researchers suggest that green space may offer mental benefits beyond those of exercise.', 'It gives the researchers\' interpretation.', 'does not present the researchers\' interpretation'),
    ],
  },
  {
    notes: ['The Svalbard Global Seed Vault is located on an island in Norway.', 'It opened in 2008.', 'It stores more than one million seed samples from around the world.', 'It is built into a mountain, where permafrost keeps seeds cold.', 'In 2015, researchers withdrew seeds to replace collections damaged by war in Syria.'],
    goals: [
      G('explain how the vault keeps seeds cold', 'The Svalbard Global Seed Vault is built into a mountain, where permafrost keeps the seeds cold.', 'It explains the cooling method.', 'does not explain how seeds are kept cold'),
      G('give an example of the vault being used to restore a collection', 'In 2015, researchers withdrew seeds from the vault to replace collections damaged by war in Syria.', 'It shows the vault being used in practice.', 'does not give an example of the vault being used'),
      G('emphasize the size of the vault\'s collection', 'The Svalbard Global Seed Vault stores more than one million seed samples from around the world.', 'It stresses the collection\'s size.', 'does not emphasize the collection\'s size'),
      G('indicate where and when the vault opened', 'The Svalbard Global Seed Vault opened in 2008 on an island in Norway.', 'It gives the place and date.', 'does not indicate where and when the vault opened'),
    ],
  },
  {
    notes: ['Katherine Johnson (1918–2020) was an American mathematician.', 'She worked at NASA and its predecessor agency from 1953 to 1986.', 'She calculated the flight path for Alan Shepard\'s 1961 spaceflight, the first by an American.', 'Before John Glenn\'s 1962 orbital flight, he asked that she personally check the computer\'s calculations.', 'In 2015, she was awarded the Presidential Medal of Freedom.'],
    goals: [
      G('emphasize the trust astronauts placed in Johnson\'s work', 'Before his 1962 orbital flight, John Glenn asked that Katherine Johnson personally check the computer\'s calculations.', 'It shows an astronaut relying on her accuracy.', 'does not show astronauts\' trust in her work'),
      G('highlight an honor Johnson received', 'In 2015, Katherine Johnson was awarded the Presidential Medal of Freedom.', 'It names the award.', 'does not mention an honor she received'),
      G('indicate how long Johnson worked at NASA and its predecessor', 'Katherine Johnson worked at NASA and its predecessor agency for more than three decades, from 1953 to 1986.', 'It gives the length of her career there.', 'does not indicate the length of her career'),
      G('describe Johnson\'s contribution to the first American spaceflight', 'Katherine Johnson calculated the flight path for Alan Shepard\'s 1961 flight, the first by an American in space.', 'It describes her role in Shepard\'s flight.', 'does not describe her contribution to the first American spaceflight'),
    ],
  },
  {
    notes: ['The axolotl is a salamander native to lakes near Mexico City.', 'Unlike most salamanders, it usually keeps its gills and lives in water its whole life.', 'Axolotls can regrow lost limbs, parts of the heart, and even parts of the brain.', 'Scientists study axolotls to learn how tissue regeneration might work in humans.', 'Wild axolotls are critically endangered because of pollution and habitat loss.'],
    goals: [
      G('emphasize how the axolotl differs from most salamanders', 'Unlike most salamanders, the axolotl usually keeps its gills and lives in water its whole life.', 'It contrasts the axolotl with other salamanders.', 'does not contrast the axolotl with other salamanders'),
      G('explain why scientists study axolotls', 'Scientists study axolotls to learn how tissue regeneration might work in humans.', 'It gives the scientific motivation.', 'does not explain why scientists study axolotls'),
      G('emphasize the threat facing wild axolotls', 'Because of pollution and habitat loss, wild axolotls are critically endangered.', 'It describes the danger to wild populations.', 'does not address threats to wild axolotls'),
      G('describe the axolotl\'s ability to regenerate', 'Axolotls can regrow lost limbs, parts of the heart, and even parts of the brain.', 'It describes what axolotls can regrow.', 'does not describe the ability to regenerate'),
    ],
  },
];
