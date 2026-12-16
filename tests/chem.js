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
    ['NaClO', 'sodium hypochlorite', 'poly'], ['CaC2', 'calcium carbide', 'poly'], ['Na2O2', 'sodium peroxide', 'poly'], ['K2OOCCOO', 'potassium oxalate', 'poly'],
    ['NaC6H5COO', 'sodium benzoate', 'poly'], ['KSCN', 'potassium thiocyanate', 'poly'], ['Na2S2O3', 'sodium thiosulfate', 'poly'], ['AlBO3', 'aluminum borate', 'poly'],
    ['Fe(SCN)3', 'iron(III) thiocyanate', 'multipoly'], ['Cu(HOOCCOO)2', 'copper(II) hydrogen oxalate', 'multipoly'], ['FeS2', 'iron(II) persulfide', 'multipoly'],
    ['PbO2', 'lead(IV) oxide', 'multi'], ['SnS2', 'tin(IV) sulfide', 'multi'],
    ['CO', 'carbon monoxide', 'molecular'], ['CO2', 'carbon dioxide', 'molecular'], ['N2O4', 'dinitrogen tetroxide', 'molecular'], ['P4O10', 'tetraphosphorus decoxide', 'molecular'],
    ['PCl5', 'phosphorus pentachloride', 'molecular'], ['SF6', 'sulfur hexafluoride', 'molecular'], ['N2O', 'dinitrogen monoxide', 'molecular'], ['XeF4', 'xenon tetrafluoride', 'molecular']
  ];
  const U = await page.evaluate(KNOWN => {
    const C = PQ.CHEM, bad = [];
    const known = KNOWN.map(([f, n, k]) => { const a = C.lookup(f), b = C.lookup(n); return a.c && b.c && a.c.name === n && b.c.formula === f && a.c.kind === k ? null : [f, n, a, b]; }).filter(Boolean);
    for (const c of C.ALL) {
      for (const n of [c.name].concat(c.alt)) { const r = C.lookup(n); if (!r.c || r.c.formula !== c.formula) bad.push('name ' + n); }
      const r = C.lookup(c.formula); if (!r.c || r.c.name !== c.name) bad.push('formula ' + c.formula);
      if (PQ.mathErrors(C.tex(c)).length) bad.push('math ' + c.formula);
    }
    return {
      known, bad: bad.slice(0, 10), nbad: bad.length, kinds: C.KINDS.map(([k]) => C.ofKind(k).length),
      british: C.lookup('Iron (III) Sulphate').c && C.lookup('Iron (III) Sulphate').c.formula, subs: C.lookup('CO₂').c && C.lookup('CO₂').c.formula,
      alt: C.lookup('sodium ethanoate').c && C.lookup('sodium ethanoate').c.formula, full: C.lookup('dinitrogen tetraoxide').c && C.lookup('dinitrogen tetraoxide').c.formula,
      ocl: C.lookup('NaOCl').c && C.lookup('NaOCl').c.name, oclKey: C.makeQuestions([C.lookup('Ca(ClO)2').c], { ask: 'formula', style: 'short' })[0].answer.rubric,
      polyNames: Array.from(new Set(C.ALL.filter(c => c.ionic && c.an.poly).map(c => c.an.name))).sort(), formulas: C.ALL.length === new Set(C.ALL.map(c => c.formula)).size,
      typedMol: C.lookup('diboron tetrachloride').c && C.lookup('diboron tetrachloride').c.formula, typedMolF: C.lookup('B2Cl4').c && C.lookup('B2Cl4').c.name,
      brackets: C.lookup('CaOH2').error, order: C.lookup('O2C').error, order2: C.lookup('oxygen dichloride').c, noPrefix: C.lookup('carbon oxide').error, junk: C.lookup('Zz9').error, empty: C.lookup('  ').error
    };
  }, KNOWN);
  check('textbook compounds: formula to name and name to formula, with the right kind', U.known.length === 0, U.known);
  check('every compound in the lists reads back from its formula and from each accepted name, and its formula renders', U.nbad === 0, U.bad);
  check('every kind has compounds to pick from', U.kinds.every(n => n > 20), U.kinds);
  check('British spellings, spaces and capitals in names are fine', U.british === 'Fe2(SO4)3', U.british);
  check('subscript digits and other accepted names are read', U.subs === 'CO2' && U.alt === 'NaCH3COO' && U.full === 'N2O4', [U.subs, U.alt, U.full]);
  check('hypochlorite: OCl is read too, and the key accepts it', U.ocl === 'sodium hypochlorite' && U.oclKey === '\\(\\ce{Ca(ClO)2}\\) (also accept \\(\\ce{Ca(OCl)2}\\))', [U.ocl, U.oclKey]);
  check('the polyatomic anions are exactly the 33 in the Chemistry 30 data booklet', U.polyNames.length === 33 && ['benzoate', 'borate', 'carbide', 'hydrogen oxalate', 'hydrogen sulfide', 'hydrogen sulfite', 'iodate', 'oxalate', 'peroxide', 'persulfide', 'silicate', 'thiocyanate', 'thiosulfate'].every(n => U.polyNames.includes(n)), U.polyNames);
  check('every formula has one name', U.formulas);
  check('a molecular compound outside the list is named by the prefix rules', U.typedMol === 'B2Cl4' && U.typedMolF === 'diboron tetrachloride', [U.typedMol, U.typedMolF]);
  check('forgotten brackets get a suggestion', /Ca\(OH\)2/.test(U.brackets || ''), U.brackets);
  check('elements in the wrong order get a suggestion, and are not named', /CO2/.test(U.order || '') && !U.order2, U.order);
  check('a molecular name without its prefix, nonsense and an empty box are refused', !!(U.noPrefix && U.junk && U.empty));

  console.log('2. making questions');
  const M = await page.evaluate(() => {
    const C = PQ.CHEM, list = ['Fe2(SO4)3', 'NaCl', 'N2O4', 'NH4Cl', 'CuO'].map(f => C.lookup(f).c);
    const make = (ask, style) => C.makeQuestions(list, { ask, style, bankId: PQ.DEFAULT_BANK_ID });
    const all = [];
    const out = {};
    for (const style of ['short', 'group']) for (const ask of ['formula', 'name', 'mixed', 'both']) { const q = make(ask, style); all.push(...q); out[style + ':' + ask] = q.length; }
    const s = make('formula', 'short')[0], n = make('name', 'short')[0], g = make('both', 'group');
    return {
      out, clean: all.every(q => PQ.checkQuestion(q).length === 0), ready: all.every(q => q.status === 'ready'), banked: all.every(q => q.bankId === PQ.DEFAULT_BANK_ID),
      sPrompt: s.prompt, sKey: s.answer.rubric, sLines: s.answer.lines, nPrompt: n.prompt, nKey: PQ.keyText({ view: PQ.questionView(n, 1, 'A') }),
      levels: make('formula', 'short').map(q => q.level), tags: s.tags, gPrompts: g.map(q => q.prompt), gParts: g.map(q => q.answer.parts.length), gPart: g[0].answer.parts[0],
      types: Array.from(new Set(make('both', 'short').map(q => q.type))), mixed: make('mixed', 'short').map(q => /formula/.test(q.prompt) ? 'f' : 'n').join(''),
      big: C.makeQuestions(C.ofKind('poly').slice(0, 30), { ask: 'formula', style: 'group', bankId: PQ.DEFAULT_BANK_ID }).map(q => q.answer.parts.length)
    };
  });
  check('question counts for each style and direction', JSON.stringify(M.out) === JSON.stringify({ 'short:formula': 5, 'short:name': 5, 'short:mixed': 5, 'short:both': 10, 'group:formula': 1, 'group:name': 1, 'group:mixed': 2, 'group:both': 2 }), M.out);
  check('every question is complete, renders and is Ready, in the chosen bank', M.clean && M.ready && M.banked);
  check('short answer: the prompt names the compound and the key holds the formula on one line', M.sPrompt === 'Write the chemical formula for iron(III) sulfate.' && M.sKey === '\\(\\ce{Fe2(SO4)3}\\)' && M.sLines === 1, [M.sPrompt, M.sKey]);
  check('naming: the formula is drawn with \\ce and the key gives the name', M.nPrompt === 'Write the name of \\(\\ce{Fe2(SO4)3}\\).' && M.nKey === 'iron(III) sulfate', [M.nPrompt, M.nKey]);
  check('levels follow the kind of compound', JSON.stringify(M.levels) === '[4,1,2,2,3]', M.levels);
  check('questions are tagged', M.tags.includes('naming compounds') && M.tags.includes('multivalent + polyatomic'), M.tags);
  check('grouped: one list per direction, each part a one-line answer', M.gPrompts[0] === 'Write the chemical formula for each compound.' && M.gPrompts[1] === 'Write the name of each compound.' && M.gParts.join() === '5,5' && M.gPart.type === 'short' && M.gPart.answer.lines === 1 && M.gPart.prompt === 'Iron(III) sulfate', M);
  check('grouped lists are split to stay within 12 parts', M.big.every(n => n <= 12) && M.big.reduce((a, b) => a + b, 0) === 30, M.big);
  check('one short-answer question each, and a mix alternates formula and name', M.types.join() === 'short' && M.mixed === 'fnfnf', [M.types, M.mixed]);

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
  check('the styles are short answer (chosen) and grouped list, with no multiple choice', (await page.locator('.chem-opt').nth(1).locator('button').allTextContents()).join('|') === 'Short answer|Grouped list (a), (b)…' && await page.getAttribute('#chem-style-short', 'aria-pressed') === 'true');
  await page.click('#chem-ask-both');
  check('the summary counts the questions it will add', /Adds 14 questions to “My Questions”/.test(await page.textContent('#chem-summary')));
  await page.click('#chem-style-group');
  check('grouped: one question per direction', /Adds 2 questions/.test(await page.textContent('#chem-summary')));
  await page.click('#chem-style-short');
  await page.click('.modal .btn.primary');
  await page.waitForSelector('.modal', { state: 'detached' });
  await page.waitForFunction(() => PQ.state.questions.length === 14);
  const saved = await page.evaluate(async () => (await PQ.db.getAll('questions')).length);
  check('the questions are saved and listed in the bank', saved === 14 && await page.locator('.qlist .qrow').count() === 14, saved);
  check('the list shows formulas instead of [math]', (await page.locator('.qlist .qrow .snip').allTextContents()).some(t => /Write the name of N₂O₄\./.test(t)));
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
  const P = await page.evaluate(() => ({ qs: document.querySelectorAll('.tp-q').length, math: document.querySelectorAll('.tp-q math').length, rules: document.querySelectorAll('.tp-q .tp-rule').length, blank: document.querySelectorAll('.tp-q .tp-blankarea').length }));
  check('every question is on the paper with blank space to answer in (no lines), formulas drawn as maths', P.qs === 14 && P.math === 7 && P.rules === 0 && P.blank === 14, P);
  await page.screenshot({ path: 'chem-paper.png' });

  check('no console errors', problems.length === 0, problems);
  check('no network requests', requests.length === 0, requests);
  process.exitCode = summary() ? 1 : 0;
  await browser.close();
})().catch(e => { console.error('CRASH', e); process.exit(2); });
