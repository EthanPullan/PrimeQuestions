// Parts of an assessment (a section with no words: Version B shuffles only inside it) and shuffling the parts of a multipart question.
const { launch, openApp, check, summary } = require('./lib');

(async () => {
  const { browser, ctx, page, problems, requests } = await launch();
  await ctx.setOffline(true);
  page.setDefaultTimeout(8000);
  await openApp(page);

  // Twelve short questions Q1..Q12 and two multipart questions with six parts each, one of them keeping its order.
  await page.evaluate(async () => {
    const iso = new Date().toISOString(), qs = [];
    for (let i = 1; i <= 12; i++) qs.push(Object.assign(PQ.emptyQuestion('short'), { id: 'q' + i, prompt: 'Q' + i + ' text', status: 'ready', answer: { lines: 1, rubric: 'A' + i } }));
    const parts = n => Array.from({ length: n }, (_, i) => ({ type: 'short', prompt: 'P' + i, answer: { lines: 1, rubric: 'R' + i } }));
    qs.push(Object.assign(PQ.emptyQuestion('multipart'), { id: 'mp', prompt: 'Name each compound.', status: 'ready', answer: { parts: parts(6) } }));
    qs.push(Object.assign(PQ.emptyQuestion('multipart'), { id: 'mk', prompt: 'Kept in order.', status: 'ready', keepOrder: true, answer: { parts: parts(6) } }));
    for (const q of qs) await PQ.db.put('questions', q);
    await PQ.db.put('tests', { id: 't1', title: 'Parts', course: '', questionIds: qs.map(q => q.id), seed: 12345, created: iso, updated: iso });
    await PQ.loadAll();
  });

  console.log('1. shuffling the parts of a question');
  const S = await page.evaluate(() => {
    const t = PQ.state.tests.find(x => x.id === 't1'), qs = PQ.state.questions, find = (plan, id) => plan.blocks.flatMap(b => b.items).find(i => i.q.id === id);
    const A = PQ.planTest(t, qs, [], 'A'), B = PQ.planTest(t, qs, [], 'B');
    const order = (plan, id) => find(plan, id).view.parts.map(p => p.prompt).join(',');
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8].map(seed => PQ.planTest(Object.assign({}, t, { seed }), qs, [], 'B')).map(p => order(p, 'mp'));
    const withOpt = Object.assign({}, t, { questionOptions: { 'mp#0': { answerStyle: 'none' } } });
    const Bo = PQ.planTest(withOpt, qs, [], 'B'), p0 = find(Bo, 'mp').view.parts.find(p => p.orig === 0), others = find(Bo, 'mp').view.parts.filter(p => p.orig !== 0);
    return {
      a: order(A, 'mp'), b: order(B, 'mp'), again: order(PQ.planTest(t, qs, [], 'B'), 'mp'), kept: order(B, 'mk'), seeds,
      key: PQ.keyText(find(B, 'mp')), keyOrder: find(B, 'mp').view.parts.map((p, i) => '(' + PQ.partLabel(i) + ') R' + p.orig).join('\n'),
      optFollows: p0.style === 'none' && others.every(p => p.style === 'blank')
    };
  });
  check('Version A keeps the parts in order', S.a === 'P0,P1,P2,P3,P4,P5', S.a);
  check('Version B shuffles them, the same way every time', S.b !== S.a && S.b.split(',').sort().join(',') === S.a && S.again === S.b, S.b);
  check('different assessments shuffle differently', new Set(S.seeds).size > 4, S.seeds);
  check('a question set to keep its parts in order is not shuffled', S.kept === 'P0,P1,P2,P3,P4,P5', S.kept);
  check('the Version B key follows the shuffled parts, lettered (a), (b)…', S.key === S.keyOrder, [S.key, S.keyOrder]);
  check('a part\'s own answer-area choice moves with it', S.optFollows);

  console.log('2. the question editor');
  await page.evaluate(() => PQ.navigate({ name: 'bank', id: PQ.DEFAULT_BANK_ID }));
  await page.click('.qlist .qrow[data-id="mp"]');
  check('a multipart question shows the keep-order box, unticked by default', await page.isVisible('#f-keepparts') && !(await page.isChecked('#f-keepparts')));
  await page.check('#f-keepparts');
  await page.click('#btn-save');
  await page.waitForFunction(() => PQ.state.questions.find(q => q.id === 'mp').keepOrder === true);
  check('ticking it saves keepOrder on the question', true);
  await page.click('.qlist .qrow[data-id="mp"]');
  await page.uncheck('#f-keepparts');
  await page.click('#btn-save');
  await page.waitForFunction(() => PQ.state.questions.find(q => q.id === 'mp').keepOrder === undefined);
  check('unticking it removes it', true);
  const D = await page.evaluate(() => {
    const d = { questions: [{ type: 'multipart', prompt: '', keepOrder: true, answer: { parts: [{ type: 'short', prompt: 'a', answer: { lines: 1, rubric: 'x' } }] } }, { type: 'short', prompt: 'b', keepOrder: true, answer: { lines: 1, rubric: 'y' } }] };
    const r = PQ.draftToPayload(d, {}); return r.ok && r.payload.questions.map(q => q.keepOrder === true);
  });
  check('an AI draft can keep a multipart question\'s parts in order (and keepOrder is still dropped on other types)', JSON.stringify(D) === '[true,false]', D);

  console.log('3. parts of the assessment');
  await page.evaluate(() => PQ.navigate({ name: 'test', id: 't1' }));
  await page.waitForSelector('#sheet-preview .tp-q');
  await page.waitForFunction(() => document.querySelector('[data-busy="0"]'));
  check('every "+ Add section" bar also offers "+ Add part"', (await page.locator('#sheet-preview .tp-addpart').count()) === (await page.locator('#sheet-preview .tp-addsec').count()) && (await page.locator('#sheet-preview .tp-addpart').count()) === 14);
  await page.locator('#sheet-preview .tp-addpart[data-before="q5"]').click();
  await page.waitForSelector('#sheet-preview .tp-partbreak');
  check('a part break shows on the editable paper, with no text boxes', (await page.locator('#sheet-preview .tp-partbreak').count()) === 1 && (await page.locator('#sheet-preview .tp-partbreak input').count()) === 0);
  await page.locator('#sheet-preview .tp-q[data-qid="q9"]').click({ button: 'right' });
  await page.click('#mi-q-part');
  await page.waitForFunction(() => document.querySelectorAll('#sheet-preview .tp-partbreak').length === 2);
  check('"Start new part here" in the question menu adds another', true);
  const P = await page.evaluate(async () => {
    const ex = PQ.active.exam, d = ex.getDraft ? ex.getDraft() : null;
    const t = d || PQ.state.tests.find(x => x.id === 't1');
    const qs = PQ.state.questions;
    const ids = plan => plan.blocks.flatMap(b => b.items).map(i => i.q.id);
    const B = ids(PQ.planTest(t, qs, [], 'B'));
    const nums = PQ.planTest(t, qs, [], 'B').blocks.flatMap(b => b.items).map(i => i.number);
    await PQ.preparePrint('test', 'B', t);
    const printed = document.querySelector('#print-root').innerText;
    return { sections: (t.sections || []).map(x => [x.startId, x.title, x.instructions]), B, nums, partsPrinted: document.querySelectorAll('#print-root .tp-section, #print-root .tp-partbreak').length, words: /part/i.test(printed.replace(/Parts/, '')) };
  });
  const first = P.B.slice(0, 4), mid = P.B.slice(4, 8), rest = P.B.slice(8);
  check('the parts are stored as sections with no title or instructions', P.sections.length === 2 && P.sections.every(x => x[1] === '' && x[2] === ''), P.sections);
  check('Version B shuffles questions only within each part', first.sort().join() === 'q1,q2,q3,q4' && mid.sort().join() === 'q5,q6,q7,q8' && rest.length === 6 && rest.every(id => !/^q[1-8]$/.test(id)), P.B);
  check('question numbers keep counting across parts', P.nums.join() === Array.from({ length: 14 }, (_, i) => i + 1).join(), P.nums);
  check('nothing about the parts is printed', P.partsPrinted === 0 && !P.words, P);
  await page.locator('#sheet-preview .tp-partbreak').first().locator('.tp-parthead').click();
  await page.waitForSelector('#sheet-preview .tp-sec-title');
  check('"Add heading" turns a part into a section with a heading', (await page.locator('#sheet-preview .tp-partbreak').count()) === 1 && await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('tp-sec-title')));
  await page.locator('#sheet-preview .tp-partbreak .tp-sec-x').click();
  await page.waitForFunction(() => document.querySelectorAll('#sheet-preview .tp-partbreak').length === 0);
  check('× removes a part break and keeps the questions', (await page.locator('#sheet-preview .tp-q').count()) === 14);

  console.log('4. the Check list');
  const C = await page.evaluate(async () => {
    await PQ.db.put('questions', Object.assign(PQ.emptyQuestion('multipart'), { id: 'ref', prompt: 'Refers back.', status: 'ready', answer: { parts: [
      { type: 'short', prompt: 'Find x.', answer: { lines: 1, rubric: '' } }, { type: 'short', prompt: 'Using your answer to (a), find y.', answer: { lines: 1, rubric: '' } }] } }));
    await PQ.loadAll();
    const t = { id: 'x', title: '', questionIds: ['ref', 'mp'], seed: 1 };
    const before = PQ.checkTest(t).map(i => i.text);
    PQ.state.questions.find(q => q.id === 'ref').keepOrder = true;
    return { before, after: PQ.checkTest(t).map(i => i.text) };
  });
  check('a question whose part refers to another part is flagged until it keeps its order', C.before.some(t => /shuffle the parts/.test(t)) && !C.after.some(t => /shuffle the parts/.test(t)), C);

  check('no console errors', problems.length === 0, problems);
  check('no network requests', requests.length === 0, requests);
  process.exitCode = summary() ? 1 : 0;
  await browser.close();
})().catch(e => { console.error('CRASH', e); process.exit(2); });
