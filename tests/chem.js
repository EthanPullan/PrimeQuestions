// Naming and formula questions: the compound engine (PQ.CHEM) and the "Naming & formulas" dialog on a bank page.
const { launch, openApp, check, summary } = require('./lib');

(async () => {
  const { browser, ctx, page, problems, requests } = await launch();
  await ctx.setOffline(true);
  page.setDefaultTimeout(8000);
  await openApp(page);

  console.log('1. names and formulas');
  const KNOWN = [
    ['NaCl', 'sodium chloride', 'simple'], ['MgO', 'magnesium oxide', 'simple'], ['Al2O3', 'aluminum oxide', 'simple'], ['Ca3N2', 'calcium nitride', 'simple'],
    ['FeCl3', 'iron(III) chloride', 'multi'], ['Cu2O', 'copper(I) oxide', 'multi'], ['PbO2', 'lead(IV) oxide', 'multi'], ['SnS2', 'tin(IV) sulfide', 'multi'],
    ['Na2SO4', 'sodium sulfate', 'poly'], ['NH4Cl', 'ammonium chloride', 'poly'], ['Ca(OH)2', 'calcium hydroxide', 'poly'], ['(NH4)3PO4', 'ammonium phosphate', 'poly'],
    ['Fe2(SO4)3', 'iron(III) sulfate', 'multipoly'], ['Cu(NO3)2', 'copper(II) nitrate', 'multipoly'], ['Pb(CH3COO)4', 'lead(IV) acetate', 'multipoly'],
    ['CO', 'carbon monoxide', 'molecular'], ['CO2', 'carbon dioxide', 'molecular'], ['N2O4', 'dinitrogen tetroxide', 'molecular'], ['P4O10', 'tetraphosphorus decoxide', 'molecular'],
    ['PCl5', 'phosphorus pentachloride', 'molecular'], ['SF6', 'sulfur hexafluoride', 'molecular'], ['N2O', 'dinitrogen monoxide', 'molecular'], ['XeF4', 'xenon tetrafluoride', 'molecular']
  ];
  const U = await page.evaluate(KNOWN => {
    const C = PQ.CHEM, rnd = PQ.mulberry32(11), bad = [];
    const known = KNOWN.map(([f, n, k]) => { const a = C.lookup(f), b = C.lookup(n); return a.c && b.c && a.c.name === n && b.c.formula === f && a.c.kind === k ? null : [f, n, a, b]; }).filter(Boolean);
    for (const c of C.ALL) {
      for (const n of [c.name].concat(c.alt)) { const r = C.lookup(n); if (!r.c || r.c.formula !== c.formula) bad.push('name ' + n); }
      const r = C.lookup(c.formula); if (!r.c || r.c.name !== c.name) bad.push('formula ' + c.formula);
      for (const ask of ['formula', 'name']) {
        const o = C.options(c, ask, rnd), right = ask === 'formula' ? '\\(\\ce{' + c.formula + '}\\)' : c.name;
        if (o.options.length !== 4 || new Set(o.options).size !== 4 || o.options[o.correct] !== right) bad.push('options ' + ask + ' ' + c.formula);
        if (ask === 'name' && o.options.some((x, i) => i !== o.correct && [c.name].concat(c.alt).map(C.normName).includes(C.normName(x)))) bad.push('accepted name as a wrong option ' + c.formula);
        for (const x of o.options) if (PQ.mathErrors(x).length) bad.push('math ' + x);
      }
    }
    return {
      known, bad: bad.slice(0, 10), nbad: bad.length, kinds: C.KINDS.map(([k]) => C.ofKind(k).length),
      british: C.lookup('Iron (III) Sulphate').c && C.lookup('Iron (III) Sulphate').c.formula, subs: C.lookup('CO₂').c && C.lookup('CO₂').c.formula,
      alt: C.lookup('sodium bicarbonate').c && C.lookup('sodium bicarbonate').c.formula, full: C.lookup('dinitrogen tetraoxide').c && C.lookup('dinitrogen tetraoxide').c.formula,
      typedMol: C.lookup('diboron tetrachloride').c && C.lookup('diboron tetrachloride').c.formula, typedMolF: C.lookup('B2Cl4').c && C.lookup('B2Cl4').c.name,
      brackets: C.lookup('CaOH2').error, order: C.lookup('O2C').error, order2: C.lookup('oxygen dichloride').c, noPrefix: C.lookup('carbon oxide').error, junk: C.lookup('Zz9').error, empty: C.lookup('  ').error,
      fe: C.wrongNames(C.lookup('Fe2O3').c)[0], na: C.wrongNames(C.lookup('NaCl').c)[0], ca: C.wrongFormulas(C.lookup('Ca(OH)2').c)[0], n2o4: C.wrongNames(C.lookup('N2O4').c)[0]
    };
  }, KNOWN);
  check('textbook compounds: formula to name and name to formula, with the right kind', U.known.length === 0, U.known);
  check('every compound in the lists reads back from its formula and from each accepted name', U.nbad === 0 || !U.bad.some(b => /^(name|formula)/.test(b)), U.bad);
  check('every multiple-choice set: four different options, the right one marked, no accepted name as a wrong one, all render', U.nbad === 0, U.bad);
  check('every kind has compounds to pick from', U.kinds.every(n => n > 20), U.kinds);
  check('British spellings, spaces and capitals in names are fine', U.british === 'Fe2(SO4)3', U.british);
  check('subscript digits and other accepted names are read', U.subs === 'CO2' && U.alt === 'NaHCO3' && U.full === 'N2O4', [U.subs, U.alt, U.full]);
  check('a molecular compound outside the list is named by the prefix rules', U.typedMol === 'B2Cl4' && U.typedMolF === 'diboron tetrachloride', [U.typedMol, U.typedMolF]);
  check('forgotten brackets get a suggestion', /Ca\(OH\)2/.test(U.brackets || ''), U.brackets);
  check('elements in the wrong order get a suggestion, and are not named', /CO2/.test(U.order || '') && !U.order2, U.order);
  check('a molecular name without its prefix, nonsense and an empty box are refused', !!(U.noPrefix && U.junk && U.empty));
  check('wrong options start with the classic mistakes', ['iron oxide', 'iron(II) oxide', 'iron(III) oxygen'].every(x => U.fe.includes(x)) && ['sodium(I) chloride', 'sodium chlorine'].every(x => U.na.includes(x)) && U.ca[0] === 'CaOH2' && ['nitrogen oxide', 'tetranitrogen dioxide'].every(x => U.n2o4.includes(x)), [U.fe, U.na, U.ca, U.n2o4]);

  console.log('2. making questions');
  const M = await page.evaluate(() => {
    const C = PQ.CHEM, list = ['Fe2(SO4)3', 'NaCl', 'N2O4', 'NH4Cl', 'CuO'].map(f => C.lookup(f).c);
    const make = (ask, style) => C.makeQuestions(list, { ask, style, bankId: PQ.DEFAULT_BANK_ID, seed: 5 });
    const all = [];
    const out = {};
    for (const style of ['short', 'mc', 'group']) for (const ask of ['formula', 'name', 'mixed', 'both']) { const q = make(ask, style); all.push(...q); out[style + ':' + ask] = q.length; }
    const s = make('formula', 'short')[0], n = make('name', 'short')[0], g = make('both', 'group'), mc = make('name', 'mc')[0];
    return {
      out, clean: all.every(q => PQ.checkQuestion(q).length === 0), ready: all.every(q => q.status === 'ready'), banked: all.every(q => q.bankId === PQ.DEFAULT_BANK_ID),
      sPrompt: s.prompt, sKey: s.answer.rubric, sLines: s.answer.lines, nPrompt: n.prompt, nKey: PQ.keyText({ view: PQ.questionView(n, 1, 'A') }),
      levels: make('formula', 'short').map(q => q.level), tags: s.tags, gPrompts: g.map(q => q.prompt), gParts: g.map(q => q.answer.parts.length), gPart: g[0].answer.parts[0],
      mcRight: mc.answer.options[mc.answer.correct], samePerSeed: JSON.stringify(make('name', 'mc').map(q => q.answer)) === JSON.stringify(make('name', 'mc').map(q => q.answer)),
      seeded: JSON.stringify(make('name', 'mc').map(q => q.answer)) !== JSON.stringify(C.makeQuestions(list, { ask: 'name', style: 'mc', bankId: PQ.DEFAULT_BANK_ID, seed: 6 }).map(q => q.answer)),
      big: C.makeQuestions(C.ofKind('poly').slice(0, 30), { ask: 'formula', style: 'group', bankId: PQ.DEFAULT_BANK_ID, seed: 1 }).map(q => q.answer.parts.length)
    };
  });
  check('question counts for each style and direction', JSON.stringify(M.out) === JSON.stringify({ 'short:formula': 5, 'short:name': 5, 'short:mixed': 5, 'short:both': 10, 'mc:formula': 5, 'mc:name': 5, 'mc:mixed': 5, 'mc:both': 10, 'group:formula': 1, 'group:name': 1, 'group:mixed': 2, 'group:both': 2 }), M.out);
  check('every question is complete, renders and is Ready, in the chosen bank', M.clean && M.ready && M.banked);
  check('short answer: the prompt names the compound and the key holds the formula on one line', M.sPrompt === 'Write the chemical formula for iron(III) sulfate.' && M.sKey === '\\(\\ce{Fe2(SO4)3}\\)' && M.sLines === 1, [M.sPrompt, M.sKey]);
  check('naming: the formula is drawn with \\ce and the key gives the name', M.nPrompt === 'Write the name of \\(\\ce{Fe2(SO4)3}\\).' && M.nKey === 'iron(III) sulfate', [M.nPrompt, M.nKey]);
  check('levels follow the kind of compound', JSON.stringify(M.levels) === '[4,1,2,2,3]', M.levels);
  check('questions are tagged', M.tags.includes('naming compounds') && M.tags.includes('multivalent + polyatomic'), M.tags);
  check('grouped: one list per direction, each part a one-line answer', M.gPrompts[0] === 'Write the chemical formula for each compound.' && M.gPrompts[1] === 'Write the name of each compound.' && M.gParts.join() === '5,5' && M.gPart.type === 'short' && M.gPart.answer.lines === 1 && M.gPart.prompt === 'Iron(III) sulfate', M);
  check('grouped lists are split to stay within 12 parts', M.big.every(n => n <= 12) && M.big.reduce((a, b) => a + b, 0) === 30, M.big);
  check('multiple choice: the right option is the name', M.mcRight === 'iron(III) sulfate', M.mcRight);
  check('the options are the same for the same seed and change with it', M.samePerSeed && M.seeded);

  console.log('3. the dialog');
  await page.evaluate(() => PQ.navigate({ name: 'bank', id: PQ.DEFAULT_BANK_ID }));
  check('the bank page has a Naming & formulas button on the Questions tab', await page.isVisible('#btn-chem'));
  await page.click('#tab-stimuli');
  check('and not on the Stimuli tab', !(await page.isVisible('#btn-chem')));
  await page.click('#tab-questions');
  await page.click('#btn-chem');
  check('Add questions is off until there are compounds', await page.isDisabled('.modal .btn.primary'));
  await page.fill('#chem-count', '4'); await page.selectOption('#chem-kind', 'multi'); await page.click('#chem-add-random');
  check('Add at random adds that many of that kind', await page.locator('#chem-list .chem-row').count() === 4 && (await page.locator('#chem-list .badge').allTextContents()).every(t => t === 'Multivalent'));
  await page.fill('#chem-input', 'N2O4');
  check('typing shows what it read before adding', /N₂O₄ = dinitrogen tetroxide/.test(await page.textContent('#chem-said')));
  await page.press('#chem-input', 'Enter');
  check('Enter adds it and clears the box', await page.locator('#chem-list .chem-row').count() === 5 && (await page.inputValue('#chem-input')) === '');
  await page.fill('#chem-input', 'CaOH2'); await page.press('#chem-input', 'Enter');
  check('a mistake is explained and nothing is added', /Ca\(OH\)2/.test(await page.textContent('#chem-said')) && await page.locator('#chem-list .chem-row').count() === 5 && (await page.inputValue('#chem-input')) === 'CaOH2');
  await page.fill('#chem-input', 'NaCl, ammonium phosphate; carbon monoxide, NaCl'); await page.click('#chem-add-typed');
  check('several at once, separated by commas or semicolons, without duplicates', await page.locator('#chem-list .chem-row').count() === 8);
  await page.locator('#chem-list .xbtn').first().click();
  check('× removes one', await page.locator('#chem-list .chem-row').count() === 7);
  await page.click('#chem-style-mc'); await page.click('#chem-ask-both');
  check('the summary counts the questions it will add', /Adds 14 questions to “My Questions”/.test(await page.textContent('#chem-summary')));
  await page.click('#chem-style-group');
  check('grouped: one question per direction', /Adds 2 questions/.test(await page.textContent('#chem-summary')));
  await page.click('#chem-style-mc');
  await page.click('.modal .btn.primary');
  await page.waitForSelector('.modal', { state: 'detached' });
  await page.waitForFunction(() => PQ.state.questions.length === 14);
  const saved = await page.evaluate(async () => (await PQ.db.getAll('questions')).length);
  check('the questions are saved and listed in the bank', saved === 14 && await page.locator('.qlist .qrow').count() === 14, saved);
  check('the list shows formulas instead of [math]', (await page.locator('.qlist .qrow .snip').allTextContents()).some(t => /What is the name of N₂O₄\?/.test(t)));
  await page.click('#btn-chem'); await page.fill('#chem-input', 'CO2'); await page.press('#chem-input', 'Enter');
  await page.click('.modal .btn:has-text("Cancel")');
  await page.waitForSelector('.modal', { state: 'detached' });
  check('Cancel adds nothing', await page.evaluate(() => PQ.state.questions.length) === 14);

  console.log('4. on the paper');
  const tid = await page.evaluate(async () => {
    const iso = new Date().toISOString(), t = { id: PQ.uuid(), title: 'Naming quiz', course: 'Science 10', questionIds: PQ.state.questions.map(q => q.id), seed: 7, created: iso, updated: iso };
    await PQ.db.put('tests', t); await PQ.loadAll(); return t.id;
  });
  await page.evaluate(id => PQ.navigate({ name: 'test', id }), tid);
  await page.waitForSelector('.tp-q');
  const P = await page.evaluate(() => ({ qs: document.querySelectorAll('.tp-q').length, math: document.querySelectorAll('.tp-q math').length, opts: document.querySelectorAll('.tp-opt').length }));
  check('every question is on the paper with its formulas drawn as maths', P.qs === 14 && P.math >= 14 && P.opts === 56, P);
  await page.screenshot({ path: 'chem-paper.png' });

  check('no console errors', problems.length === 0, problems);
  check('no network requests', requests.length === 0, requests);
  process.exitCode = summary() ? 1 : 0;
  await browser.close();
})().catch(e => { console.error('CRASH', e); process.exit(2); });
