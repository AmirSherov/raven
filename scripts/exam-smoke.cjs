const playwright = require('playwright-core');
const base = 'http://127.0.0.1:' + Number(process.env.EXAM_SMOKE_PORT);
if (!process.env.EXAM_SMOKE_PORT || !process.env.EXAM_SMOKE_PASSWORD) throw Error('Launch via backend/exam_load.py --browser chromium');
const api = async (path, body, token) => {
  const r = await fetch(base + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: token ? 'Bearer ' + token.accessToken : '' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error(path + ' ' + (await r.text()));
  return r.json();
};
(async () => {
  const engine = process.argv[2] || 'chromium';
  const browser = await playwright[engine].launch(
    engine === 'chromium' ? { executablePath: process.env.CHROME_EXE } : {},
  );
  const a = await api('auth/login', { email: 'teacher@example.com', password: process.env.EXAM_SMOKE_PASSWORD });
  const s = await api('auth/register', {
    name: 'Student One',
    email: Date.now() + '@example.com',
    password: process.env.EXAM_SMOKE_PASSWORD,
    lang: 'en',
  });
  const g = await api('groups', { name: 'Demo' }, a);
  await api('classes/join', { code: g.joinCode }, s);
  async function page(token, route) {
    const p = await browser.newPage({ viewport: { width: 1350, height: 900 } });
    p.setDefaultTimeout(7000);
    p.on('pageerror', (e) => console.log('PAGEERROR', e.message));
    p.on('response', (res) => {
      if (res.status() >= 400) console.log(res.status(), res.url());
    });
    await p.addInitScript((t) => localStorage.setItem('raven-auth-v1', JSON.stringify(t)), token);
    await p.goto(base + '/#/' + route);
    return p;
  }
  const teacher = await page(a, 'classes/' + g.id);
  const click = (p, text) => p.getByRole('button', { name: text, exact: true }).first().click();
  let student;
  try {
    await click(teacher, 'Exams');
    await click(teacher, '+ New exam');
    await click(teacher, 'Next');
    await click(teacher, 'Next');
    await click(teacher, 'Save');
    await click(teacher, 'Open room');
    await teacher.locator('.exam-clock').waitFor();
    const eid = teacher.url().split('/').at(-2);
    student = await page(s, 'exam/' + eid);
    await student.locator('input[type=checkbox]').check();

    await click(student, 'I am ready');
    await student.getByText('Waiting for the teacher').waitFor();
    await teacher.getByText('Ready 1/1', { exact: false }).first().waitFor();
    await click(teacher, 'Start exam');
    await student.locator('.choice').first().click({ timeout: 10000 });
    await teacher.locator('.exam-tile').getByText('1/98', { exact: false }).waitFor();

    await student.evaluate(() => (location.hash = '/practice'));
    await student.getByText('Warning', { exact: true }).waitFor();
    await click(student, 'Continue');
    if (engine === 'chromium') {
      await student.goBack();
      await student.getByText('Attempt disqualified', { exact: true }).waitFor();
      console.log('second navigation disqualified');
      await teacher.locator('.exam-tile').first().click();
      await click(teacher, 'Restore attempt');
      await click(student, 'Continue');
      await student.locator('.choice').first().waitFor();
      await student.keyboard.press('Control+c');
      await student.keyboard.press('F12');
      await student.getByText('Attempt disqualified', { exact: true }).waitFor();
      console.log('F12 disqualified');
      await click(teacher, 'Restore attempt');
      await click(student, 'Continue');
      await teacher.keyboard.press('Escape');
    }
    await student.locator('.choice').first().waitFor();
    await click(teacher, 'Finish');
    await teacher.locator('[role=dialog] .btn-primary').click();
    await click(teacher, 'Publish results');
    await student.locator('.exam-review').first().waitFor();
    if ((await student.locator('.exam-review').count()) !== 98) throw Error('Incomplete review');
    console.log(engine, 'exam published, 98 questions in review');
  } catch (e) {
    console.error(e.message);
    console.log('teacher', (await teacher.locator('body').innerText()).slice(0, 1200));
    if (student) console.log('student', (await student.locator('body').innerText()).slice(0, 1000));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
