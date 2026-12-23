// Landing page copy in English and Russian. Numbers that come from the server are passed in as {n}.
export const COPY = {
  en: {
    nav: { features: 'Features', how: 'How it works', classroom: 'Classroom', faq: 'FAQ' },
    signIn: 'Sign in', startFree: 'Start free', startShort: 'Start free', menu: 'Menu', theme: 'Switch theme',
    hero: {
      chip: 'Bluebook-style digital SAT practice',
      h1a: "Practice like it's ", h1b: 'test day.',
      sub: 'Practice Reading, Writing and Math with {q} questions and full-length digital SAT tests. Raven AI explains mistakes and uses your results to suggest what to study next.',
      how: 'Try the demo',
      trust: ['{q} questions', '{s} skills', 'AI tutor', 'Free while in beta'],
    },
    mock: {
      dashboard: 'Dashboard', tabs: ['Tests', 'Bank', 'Mistakes', 'Tutor'], greet: 'Good evening, Amir', aim: 'Aim for',
      fullTest: 'Full test · 2 h 14 min', latest: 'latest', rw: 'Reading & Writing', math: 'Math',
      daysUntil: 'days until your SAT', daysLeft: 'days left', streak: '7-day streak', dayStreak: 'day streak',
      weakest: 'Weakest skill', weakSkill: 'Geometry & Trigonometry', drill: 'Drill 10 questions', cont: 'Continue Module 2',
    },
    stats: ['practice questions with explanations', 'skills across {d} domains', 'full-length test, Bluebook timing', 'scaled score that accounts for difficulty'],
    features: {
      eyebrow: 'Everything you need', h2: 'One place to practice, review and climb.',
      lead: 'Real test conditions, a deep question bank, and feedback that tells you exactly what to fix next.',
      tests: { h: 'Bluebook-style practice tests', p: 'Full test: Reading & Writing 54 + Math 44 questions in 2 h 14 min. Or a 67-minute half test, a single module, or a custom drill. Save & exit any time.', module: 'Section 1, Module 1 · Reading & Writing', mark: 'Mark for review', legend: ['Answered', 'Current', 'For review'] },
      bank: { h: 'Question bank', p: '{q} questions across {d} domains and {s} skills, each easy, medium or hard, each with an explanation.', domains: ['Craft & Structure', 'Information & Ideas', 'Standard English Conventions', 'Expression of Ideas', 'Algebra', 'Advanced Math', 'Problem-Solving & Data', 'Geometry & Trig'], levels: ['Easy', 'Medium', 'Hard'], match: '412 match' },
      mistakes: { h: 'Mistake notebook', p: 'Every wrong answer is saved automatically. Second Chance lets you retry before you see the answer.', rows: [['Words in Context', 'Hard'], ['Nonlinear functions', 'Medium'], ['Boundaries', 'Fixed']], retry: 'Second Chance · retry 12' },
      analytics: { h: 'Strengths & weaknesses', p: 'Accuracy for every skill, your score history and a daily activity streak.', gain: '+200 in 6 tests', history: 'Score history', t1: 'Test 1', t6: 'Test 6', skills: ['Algebra', 'Expression of Ideas', 'Information & Ideas', 'Problem-Solving & Data', 'Craft & Structure', 'Standard English', 'Advanced Math', 'Geometry & Trig'] },
      tutor: { h: 'AI Tutor', p: 'Step-by-step explanations for any question. Snap a photo of a problem. Ask in English or Russian.', q: 'Why is x = 4 here?', start: 'Start from', step: 'Step', s1: 'Subtract 7 from both sides →', s2: 'Divide both sides by 3 →', ask: 'Ask anything, or attach a photo' },
      sync: { h: 'Your progress, everywhere', p: 'Sign up once. Tests, mistakes and stats sync to the cloud, so you can start on a laptop and review on your phone.', synced: 'Synced', chips: ['Avatar', 'Dark / Light', 'EN / RU', 'Save & resume'] },
    },
    how: {
      eyebrow: 'How it works', h2: 'Three steps to your goal score.',
      steps: [
        ['Take a diagnostic test', 'Sit a full-length or half test under real timing and get a scaled 400–1600 score with a breakdown by skill.'],
        ['Fix your weak skills', "Targeted drills from the question bank, Second Chance on your mistakes, and the AI tutor whenever you're stuck."],
        ['Track your climb', 'Watch your score history rise toward your goal, keep the streak alive and count down the days to the SAT.'],
      ],
    },
    runner: {
      eyebrow: 'Free SAT demo', h2a: 'Try three ', h2b: 'practice questions.',
      lead: 'Try one question from each subject. Check your reasoning and change your answer as you go.',
      subjects: ['Reading', 'Writing', 'Math'], back: 'Back', next: 'Next', correct: 'correct', right: 'Correct!', wrong: 'Try again.',
      feedback: [
        'B captures the trade-off. Some birds passed up a treat to get a larger reward later.',
        'D works because “However” contrasts the expected behavior with what the birds actually did.',
        'The ratio is 3 to 1, so each of the four parts represents 8 birds. Three parts make 24, choice C.',
      ],
    },
    classroom: {
      soon: 'Coming soon', h2: 'Raven Classroom.',
      lead: "Our own classroom space for teachers and tutors. Create classes, invite students by code, assign tests and drills with deadlines, and see every student's scores and weak skills in one gradebook.",
      yours: 'Your classes', classes: [['SAT Prep · Group A', '24 students · code RVN-4821'], ['Evening Intensive', '12 students'], ['1500+ Track', '8 students']], newClass: '+ New class',
      assignment: 'Practice Test 3 · due Fri', submitted: '18 of 24 submitted · avg 1310',
      cols: ['Student', 'Latest', 'Test 3', 'Weak skills'], done: 'Done', progress: 'In progress', notStarted: 'Not started',
      form: 'Teacher, tutor or school? Get early access.', placeholder: 'you@school.edu', join: 'Join the waitlist',
      joined: "You're on the list. We'll email you when Classroom opens.", invalid: 'Enter a valid email address.', failed: 'Could not join right now. Try again in a minute.',
    },
    pricing: {
      students: 'For students', beta: 'Beta', free: 'Free while in beta', freeSub: 'Every feature, no card needed.',
      items: ['Full & half practice tests', '{q}-question bank', 'Mistake notebook & Second Chance', 'Skill analytics & score history', 'AI tutor in EN / RU', 'Cloud sync on every device'],
      schools: 'For schools & tutors', classroom: 'Classroom', classroomSub: 'Classes, assignments and a shared gradebook. Pricing for groups on request.',
      classroomItems: ['Invite students by code', 'Assign tests & drills with deadlines', 'Scores and weak skills per student', 'Comments on every submission'], contact: 'Get early access',
    },
    faq: {
      eyebrow: 'FAQ', h2: 'Questions, answered.',
      items: [
        ['Is it like the real digital SAT?', 'Yes. Tests follow the Bluebook format: two Reading & Writing modules (27 questions, 32 min each) and two Math modules (22 questions, 35 min each), 2 h 14 min in total, with the same timer, question navigator and Mark for review.'],
        ['How is the score calculated?', 'Each section is scaled to 200–800, for a total of 400–1600. The score takes question difficulty into account, so tests of different difficulty stay comparable. It is an estimate: the College Board does not publish its exact scale.'],
        ['Does it work on phone?', 'Yes. Raven SAT runs in the browser on phone, tablet and laptop. For full-length tests we recommend a laptop, since that is closest to how you will sit the real exam.'],
        ['Is my progress saved?', 'Yes. Create an account and your tests, mistakes and stats are saved in the cloud. You can save and exit any test and resume it later on any device.'],
        ['Is there a Russian version?', 'The interface switches between English and Russian, and the AI tutor can explain any question in either language.'],
        ['When is Classroom launching?', 'Classroom is in development now. Join the waitlist and we will email you as soon as it opens for schools and tutors.'],
      ],
    },
    final: { a: 'Your ', b: ' starts ', c: 'tonight.', sub: 'Create a free account, take a diagnostic and get your first scaled score in one evening.', cta: 'Create free account' },
    footer: {
      about: 'Full-length digital SAT practice with real scoring, a question bank and an AI tutor. In English and Russian.',
      product: 'Product', account: 'Account', language: 'Language', create: 'Create account',
      legal: 'SAT is a trademark registered by the College Board, which is not affiliated with Raven SAT.',
    },
  },

  ru: {
    nav: { features: 'Возможности', how: 'Как это работает', classroom: 'Classroom', faq: 'Вопросы' },
    signIn: 'Войти', startFree: 'Начать бесплатно', startShort: 'Начать', menu: 'Меню', theme: 'Сменить тему',
    hero: {
      chip: 'Цифровой SAT в формате Bluebook',
      h1a: 'Тренируйся как в ', h1b: 'день экзамена.',
      sub: 'Тренируйте чтение, письмо и математику. В банке {q} заданий и полноформатные тесты SAT. Raven AI объяснит ошибки и подскажет, что повторить дальше.',
      how: 'Попробовать демо',
      trust: ['{q} вопросов', '{s} навыков', 'ИИ-репетитор', 'Бесплатно на время беты'],
    },
    mock: {
      dashboard: 'Главная', tabs: ['Тесты', 'Банк', 'Ошибки', 'Репетитор'], greet: 'Добрый вечер, Амир', aim: 'Цель',
      fullTest: 'Полный тест · 2 ч 14 мин', latest: 'последний', rw: 'Reading & Writing', math: 'Math',
      daysUntil: 'дня до SAT', daysLeft: 'дня осталось', streak: 'Серия 7 дней', dayStreak: 'дней подряд',
      weakest: 'Слабый навык', weakSkill: 'Геометрия и тригонометрия', drill: 'Решить 10 задач', cont: 'Продолжить модуль 2',
    },
    stats: ['вопросов с объяснениями', 'навыков в {d} разделах', 'полный тест, тайминг Bluebook', 'шкала с учётом сложности'],
    features: {
      eyebrow: 'Всё, что нужно', h2: 'Одно место, чтобы тренироваться, разбирать ошибки и расти.',
      lead: 'Реальные условия экзамена, большой банк вопросов и обратная связь, которая показывает, что исправить дальше.',
      tests: { h: 'Тесты в стиле Bluebook', p: 'Полный тест: Reading & Writing 54 + Math 44 вопроса за 2 ч 14 мин. Или половина теста за 67 минут, один модуль или своя тренировка. Можно выйти и продолжить позже.', module: 'Раздел 1, модуль 1 · Reading & Writing', mark: 'Отметить', legend: ['Отвечено', 'Текущий', 'На проверку'] },
      bank: { h: 'Банк вопросов', p: '{q} вопросов в {d} разделах и {s} навыках, три уровня сложности, у каждого — объяснение.', domains: ['Craft & Structure', 'Information & Ideas', 'Standard English Conventions', 'Expression of Ideas', 'Algebra', 'Advanced Math', 'Problem-Solving & Data', 'Geometry & Trig'], levels: ['Лёгкие', 'Средние', 'Сложные'], match: '412 найдено' },
      mistakes: { h: 'Тетрадь ошибок', p: 'Каждый неверный ответ сохраняется автоматически. «Второй шанс» позволяет решить заново, прежде чем увидеть ответ.', rows: [['Words in Context', 'Сложный'], ['Нелинейные функции', 'Средний'], ['Boundaries', 'Исправлено']], retry: 'Второй шанс · 12 задач' },
      analytics: { h: 'Сильные и слабые стороны', p: 'Точность по каждому навыку, история баллов и ежедневная серия занятий.', gain: '+200 за 6 тестов', history: 'История баллов', t1: 'Тест 1', t6: 'Тест 6', skills: ['Algebra', 'Expression of Ideas', 'Information & Ideas', 'Problem-Solving & Data', 'Craft & Structure', 'Standard English', 'Advanced Math', 'Geometry & Trig'] },
      tutor: { h: 'ИИ-репетитор', p: 'Пошаговые объяснения к любому вопросу. Можно сфотографировать задачу. Спрашивай на русском или английском.', q: 'Почему здесь x = 4?', start: 'Начнём с', step: 'Шаг', s1: 'Вычтем 7 из обеих частей →', s2: 'Разделим обе части на 3 →', ask: 'Спроси что угодно или прикрепи фото' },
      sync: { h: 'Прогресс на всех устройствах', p: 'Один аккаунт — и тесты, ошибки и статистика синхронизируются. Начни на ноутбуке, разбери ошибки с телефона.', synced: 'Синхронизировано', chips: ['Аватар', 'Тёмная / светлая', 'EN / RU', 'Сохранение и продолжение'] },
    },
    how: {
      eyebrow: 'Как это работает', h2: 'Три шага к целевому баллу.',
      steps: [
        ['Пройди диагностический тест', 'Полный или половинный тест с реальным таймингом — и балл по шкале 400–1600 с разбивкой по навыкам.'],
        ['Подтяни слабые места', 'Точечные тренировки из банка вопросов, «Второй шанс» по ошибкам и ИИ-репетитор, когда застрял.'],
        ['Следи за ростом', 'Смотри, как баллы растут к цели, держи серию занятий и считай дни до SAT.'],
      ],
    },
    runner: {
      eyebrow: 'Демо SAT', h2a: 'Попробуйте ', h2b: 'три задания.',
      lead: 'Решите по одному заданию из каждого раздела. Сверьтесь с объяснением и при желании измените ответ.',
      subjects: ['Чтение', 'Письмо', 'Математика'], back: 'Назад', next: 'Далее', correct: 'верно', right: 'Верно!', wrong: 'Попробуйте ещё раз.',
      feedback: [
        'Вариант B передаёт суть выбора. Некоторые птицы отказались от угощения ради большей награды в будущем.',
        'Вариант D подходит, потому что «However» противопоставляет ожидания учёных реальному поведению птиц.',
        'Верный ответ — C. При отношении 3 к 1 на каждую из четырёх частей приходится 8 птиц. В трёх частях 24 птицы.',
      ],
    },
    classroom: {
      soon: 'Скоро', h2: 'Raven Classroom.',
      lead: 'Собственное пространство для учителей и репетиторов. Создавай классы, приглашай учеников по коду, задавай тесты и тренировки со сроками и смотри баллы и слабые темы каждого ученика в одном журнале.',
      yours: 'Ваши классы', classes: [['SAT Prep · Группа A', '24 ученика · код RVN-4821'], ['Вечерний интенсив', '12 учеников'], ['Трек 1500+', '8 учеников']], newClass: '+ Новый класс',
      assignment: 'Practice Test 3 · до пятницы', submitted: 'Сдали 18 из 24 · средний 1310',
      cols: ['Ученик', 'Последний', 'Тест 3', 'Слабые темы'], done: 'Сдан', progress: 'В процессе', notStarted: 'Не начат',
      form: 'Учитель, репетитор или школа? Получите ранний доступ.', placeholder: 'you@school.edu', join: 'Встать в лист ожидания',
      joined: 'Вы в списке. Напишем, как только Classroom откроется.', invalid: 'Введите корректный email.', failed: 'Не получилось. Попробуйте через минуту.',
    },
    pricing: {
      students: 'Для учеников', beta: 'Бета', free: 'Бесплатно на время беты', freeSub: 'Все возможности, без карты.',
      items: ['Полные и половинные тесты', 'Банк из {q} вопросов', 'Тетрадь ошибок и «Второй шанс»', 'Аналитика навыков и история баллов', 'ИИ-репетитор на RU / EN', 'Синхронизация на всех устройствах'],
      schools: 'Для школ и репетиторов', classroom: 'Classroom', classroomSub: 'Классы, задания и общий журнал. Цены для групп — по запросу.',
      classroomItems: ['Приглашение учеников по коду', 'Тесты и тренировки со сроками', 'Баллы и слабые темы каждого ученика', 'Комментарии к каждой работе'], contact: 'Получить ранний доступ',
    },
    faq: {
      eyebrow: 'Вопросы', h2: 'Частые вопросы.',
      items: [
        ['Это похоже на настоящий цифровой SAT?', 'Да. Тесты повторяют формат Bluebook: два модуля Reading & Writing (27 вопросов, по 32 мин) и два модуля Math (22 вопроса, по 35 мин), всего 2 ч 14 мин, с тем же таймером, навигатором и отметками «на проверку».'],
        ['Как считается балл?', 'Каждый раздел переводится в шкалу 200–800, итог — 400–1600. Балл учитывает сложность вопросов, поэтому результаты разных тестов можно сравнивать. Это оценка: College Board не публикует точную шкалу.'],
        ['Работает ли на телефоне?', 'Да. Raven SAT работает в браузере на телефоне, планшете и ноутбуке. Полные тесты лучше проходить на ноутбуке — так ближе к реальному экзамену.'],
        ['Сохраняется ли прогресс?', 'Да. После регистрации тесты, ошибки и статистика хранятся в облаке. Любой тест можно прервать и продолжить позже с другого устройства.'],
        ['Есть ли русская версия?', 'Интерфейс переключается между русским и английским, а ИИ-репетитор объясняет вопросы на любом из двух языков.'],
        ['Когда запустится Classroom?', 'Classroom сейчас в разработке. Оставьте email в листе ожидания — напишем, как только он откроется для школ и репетиторов.'],
      ],
    },
    final: { a: 'Твои ', b: ' начинаются ', c: 'сегодня.', sub: 'Создай бесплатный аккаунт, пройди диагностику и получи первый балл уже сегодня вечером.', cta: 'Создать аккаунт бесплатно' },
    footer: {
      about: 'Полноценная подготовка к цифровому SAT: реальная шкала баллов, банк вопросов и ИИ-репетитор. На русском и английском.',
      product: 'Продукт', account: 'Аккаунт', language: 'Язык', create: 'Создать аккаунт',
      legal: 'SAT — товарный знак College Board, который не связан с Raven SAT.',
    },
  },
};

export const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
