/* DocVigil core — shared PV case-processing logic.
   Runs on the Node server (SQLite store) and in the browser demo (localStorage store).
   Store interface: all(col) get(col,id) put(col,doc) del(col,id) nextId(col)            */
(function (root) {
  'use strict';

  class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
  const fail = (s, m) => { throw new HttpError(s, m); };
  const now = () => new Date().toISOString();
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const clone = o => JSON.parse(JSON.stringify(o));
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const addDays = (iso, n) => { if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  /* ---------- Practice coding list (training only — NOT MedDRA) ---------- */
  const DICT_RAW = `Abdominal pain|Gastrointestinal disorders;Nausea|Gastrointestinal disorders;Vomiting|Gastrointestinal disorders;Diarrhoea|Gastrointestinal disorders;Constipation|Gastrointestinal disorders;Gastrooesophageal reflux disease|Gastrointestinal disorders;Dyspepsia|Gastrointestinal disorders;Pancreatitis acute|Gastrointestinal disorders;Gastrointestinal haemorrhage|Gastrointestinal disorders;Upper gastrointestinal haemorrhage|Gastrointestinal disorders;Lactic acidosis|Metabolism and nutrition disorders;Hypoglycaemia|Metabolism and nutrition disorders;Hyperglycaemia|Metabolism and nutrition disorders;Diabetic ketoacidosis|Metabolism and nutrition disorders;Hyponatraemia|Metabolism and nutrition disorders;Hyperkalaemia|Metabolism and nutrition disorders;Hypokalaemia|Metabolism and nutrition disorders;Decreased appetite|Metabolism and nutrition disorders;Dehydration|Metabolism and nutrition disorders;Acute kidney injury|Renal and urinary disorders;Renal failure|Renal and urinary disorders;Nephrotic syndrome|Renal and urinary disorders;Haematuria|Renal and urinary disorders;Urinary retention|Renal and urinary disorders;Hepatotoxicity|Hepatobiliary disorders;Drug-induced liver injury|Hepatobiliary disorders;Hepatitis|Hepatobiliary disorders;Acute hepatic failure|Hepatobiliary disorders;Jaundice|Hepatobiliary disorders;Cholestasis|Hepatobiliary disorders;Hepatic enzyme increased|Investigations;Alanine aminotransferase increased|Investigations;Aspartate aminotransferase increased|Investigations;Blood bilirubin increased|Investigations;Blood creatinine increased|Investigations;Blood lactic acid increased|Investigations;Blood creatine phosphokinase increased|Investigations;International normalised ratio increased|Investigations;Electrocardiogram QT prolonged|Investigations;Weight decreased|Investigations;Weight increased|Investigations;Eosinophil count increased|Investigations;Platelet count decreased|Investigations;Rash|Skin and subcutaneous tissue disorders;Rash maculo-papular|Skin and subcutaneous tissue disorders;Urticaria|Skin and subcutaneous tissue disorders;Pruritus|Skin and subcutaneous tissue disorders;Stevens-Johnson syndrome|Skin and subcutaneous tissue disorders;Toxic epidermal necrolysis|Skin and subcutaneous tissue disorders;Drug reaction with eosinophilia and systemic symptoms|Skin and subcutaneous tissue disorders;Angioedema|Skin and subcutaneous tissue disorders;Alopecia|Skin and subcutaneous tissue disorders;Photosensitivity reaction|Skin and subcutaneous tissue disorders;Anaphylactic reaction|Immune system disorders;Hypersensitivity|Immune system disorders;Anaphylactic shock|Immune system disorders;Headache|Nervous system disorders;Dizziness|Nervous system disorders;Seizure|Nervous system disorders;Somnolence|Nervous system disorders;Syncope|Nervous system disorders;Peripheral neuropathy|Nervous system disorders;Tremor|Nervous system disorders;Cerebrovascular accident|Nervous system disorders;Loss of consciousness|Nervous system disorders;Encephalopathy|Nervous system disorders;Serotonin syndrome|Nervous system disorders;Neuroleptic malignant syndrome|Nervous system disorders;Depression|Psychiatric disorders;Suicidal ideation|Psychiatric disorders;Insomnia|Psychiatric disorders;Anxiety|Psychiatric disorders;Confusional state|Psychiatric disorders;Hallucination|Psychiatric disorders;Agitation|Psychiatric disorders;Myocardial infarction|Cardiac disorders;Cardiac arrest|Cardiac disorders;Atrial fibrillation|Cardiac disorders;Tachycardia|Cardiac disorders;Bradycardia|Cardiac disorders;Torsade de pointes|Cardiac disorders;Cardiac failure|Cardiac disorders;Palpitations|Cardiac disorders;Myocarditis|Cardiac disorders;Hypotension|Vascular disorders;Hypertension|Vascular disorders;Deep vein thrombosis|Vascular disorders;Shock|Vascular disorders;Vasculitis|Vascular disorders;Pulmonary embolism|Respiratory, thoracic and mediastinal disorders;Dyspnoea|Respiratory, thoracic and mediastinal disorders;Cough|Respiratory, thoracic and mediastinal disorders;Interstitial lung disease|Respiratory, thoracic and mediastinal disorders;Bronchospasm|Respiratory, thoracic and mediastinal disorders;Respiratory failure|Respiratory, thoracic and mediastinal disorders;Pneumonitis|Respiratory, thoracic and mediastinal disorders;Agranulocytosis|Blood and lymphatic system disorders;Neutropenia|Blood and lymphatic system disorders;Thrombocytopenia|Blood and lymphatic system disorders;Anaemia|Blood and lymphatic system disorders;Pancytopenia|Blood and lymphatic system disorders;Haemolytic anaemia|Blood and lymphatic system disorders;Eosinophilia|Blood and lymphatic system disorders;Lymphadenopathy|Blood and lymphatic system disorders;Rhabdomyolysis|Musculoskeletal and connective tissue disorders;Myalgia|Musculoskeletal and connective tissue disorders;Arthralgia|Musculoskeletal and connective tissue disorders;Tendon rupture|Musculoskeletal and connective tissue disorders;Osteonecrosis of jaw|Musculoskeletal and connective tissue disorders;Pyrexia|General disorders and administration site conditions;Fatigue|General disorders and administration site conditions;Asthenia|General disorders and administration site conditions;Oedema peripheral|General disorders and administration site conditions;Injection site reaction|General disorders and administration site conditions;Death|General disorders and administration site conditions;Drug ineffective|General disorders and administration site conditions;Multiple organ dysfunction syndrome|General disorders and administration site conditions;Sepsis|Infections and infestations;Pneumonia|Infections and infestations;Urinary tract infection|Infections and infestations;Herpes zoster|Infections and infestations;Tuberculosis|Infections and infestations;Neural tube defect|Congenital, familial and genetic disorders;Spina bifida|Congenital, familial and genetic disorders;Foetal anticonvulsant syndrome|Congenital, familial and genetic disorders;Maternal exposure during pregnancy|Pregnancy, puerperium and perinatal conditions;Exposure during pregnancy|Pregnancy, puerperium and perinatal conditions;Abortion spontaneous|Pregnancy, puerperium and perinatal conditions;Premature baby|Pregnancy, puerperium and perinatal conditions;Vision blurred|Eye disorders;Uveitis|Eye disorders;Tinnitus|Ear and labyrinth disorders;Hypothyroidism|Endocrine disorders;Fall|Injury, poisoning and procedural complications;Overdose|Injury, poisoning and procedural complications;Medication error|Injury, poisoning and procedural complications;Off label use|Injury, poisoning and procedural complications;Drug interaction|General disorders and administration site conditions;Infusion related reaction|Injury, poisoning and procedural complications;Haemorrhage|Vascular disorders`;
  const DICT = DICT_RAW.split(';').map(x => { const [pt, soc] = x.split('|'); return { pt, soc }; });
  const SYN = { 'aki': 'Acute kidney injury', 'kidney injury': 'Acute kidney injury', 'renal injury': 'Acute kidney injury', 'dress': 'Drug reaction with eosinophilia and systemic symptoms', 'dress syndrome': 'Drug reaction with eosinophilia and systemic symptoms', 'sjs': 'Stevens-Johnson syndrome', 'ten': 'Toxic epidermal necrolysis', 'liver failure': 'Acute hepatic failure', 'acute liver failure': 'Acute hepatic failure', 'dili': 'Drug-induced liver injury', 'raised transaminases': 'Hepatic enzyme increased', 'elevated liver enzymes': 'Hepatic enzyme increased', 'fever': 'Pyrexia', 'low blood sugar': 'Hypoglycaemia', 'hypoglycemia': 'Hypoglycaemia', 'hyperglycemia': 'Hyperglycaemia', 'diarrhea': 'Diarrhoea', 'anemia': 'Anaemia', 'edema': 'Oedema peripheral', 'swelling of legs': 'Oedema peripheral', 'heart attack': 'Myocardial infarction', 'stroke': 'Cerebrovascular accident', 'fits': 'Seizure', 'convulsion': 'Seizure', 'breathlessness': 'Dyspnoea', 'shortness of breath': 'Dyspnoea', 'itching': 'Pruritus', 'hives': 'Urticaria', 'reflux': 'Gastrooesophageal reflux disease', 'acid reflux': 'Gastrooesophageal reflux disease', 'tiredness': 'Fatigue', 'weakness': 'Asthenia', 'raised lactate': 'Blood lactic acid increased', 'hyperlactataemia': 'Blood lactic acid increased', 'qt prolongation': 'Electrocardiogram QT prolonged', 'blood clot in leg': 'Deep vein thrombosis', 'dvt': 'Deep vein thrombosis', 'pe': 'Pulmonary embolism', 'anaphylaxis': 'Anaphylactic reaction', 'allergic reaction': 'Hypersensitivity', 'muscle pain': 'Myalgia', 'joint pain': 'Arthralgia', 'hair loss': 'Alopecia', 'mood deflection': 'Depression', 'low mood': 'Depression', 'jaundice': 'Jaundice', 'ntd': 'Neural tube defect', 'myelomeningocele': 'Spina bifida', 'gi bleed': 'Gastrointestinal haemorrhage', 'upper gi bleed': 'Upper gastrointestinal haemorrhage', 'melaena': 'Gastrointestinal haemorrhage', 'nms': 'Neuroleptic malignant syndrome', 'hit': 'Thrombocytopenia', 'heparin induced thrombocytopenia': 'Thrombocytopenia', 'torsades de pointes': 'Torsade de pointes', 'pedal oedema': 'Oedema peripheral', 'pedal edema': 'Oedema peripheral', 'cholestatic hepatitis': 'Cholestasis', 'euglycaemic dka': 'Diabetic ketoacidosis', 'raised inr': 'International normalised ratio increased', 'weight gain': 'Weight increased', 'mala': 'Lactic acidosis', 'retinopathy': 'Vision blurred', 'blurred vision': 'Vision blurred', 'double dose': 'Medication error', 'dosing error': 'Medication error', 'bleeding duodenal ulcer': 'Upper gastrointestinal haemorrhage' };
  function codeTerm(q) {
    const n = norm(q); if (!n) return [];
    const out = []; const seen = new Set();
    const push = (e, via) => { if (!seen.has(e.pt)) { seen.add(e.pt); out.push({ pt: e.pt, soc: e.soc, via }); } };
    if (SYN[n]) { const e = DICT.find(d => d.pt === SYN[n]); if (e) push(e, 'synonym'); }
    DICT.forEach(d => { if (norm(d.pt) === n) push(d, 'exact'); });
    DICT.forEach(d => { if (norm(d.pt).includes(n) || n.includes(norm(d.pt))) push(d, 'partial'); });
    const words = n.split(' ').filter(w => w.length > 3);
    DICT.forEach(d => { if (words.some(w => new RegExp('\\b' + w).test(norm(d.pt)))) push(d, 'word'); });
    return out.slice(0, 12);
  }

  /* ---------- Practice library (synthetic training articles with answer keys) ---------- */

  /* ---------- Case template ---------- */
  function blankCase() {
    return {
      general: { initialReceipt: today(), latestReceipt: today(), reportType: 'Literature', country: '', seriousCase: false, followUp: false, followUpNo: 0, language: 'English', literature: null, numberOfPatients: 1, aggregated: false },
      reporters: [{ title: 'Dr', firstName: '', lastName: '', qualification: 'Physician', institution: '', city: '', country: '', primary: true }],
      patient: { initials: '', dob: '', age: '', ageUnit: 'Years', ageGroup: '', sex: '', weight: '', height: '', pregnant: 'Not applicable', gestation: '', history: [], labs: [], death: { died: false, date: '', cause: '', autopsy: 'Unknown' }, parent: { applicable: false, initials: '', age: '', sex: 'Female', lmp: '', notes: '' } },
      products: [],
      events: [],
      analysis: { narrative: '', companyComment: '', reporterComment: '', naranjo: {}, whoUmc: '' }
    };
  }

  /* ---------- Helpers ---------- */
  function counterNo(store, col, prefix, pad) {
    const id = store.nextId('no_' + col);
    return prefix + String(id).padStart(pad, '0');
  }
  function audit(store, user, entity, entityId, field, oldV, newV) {
    const id = store.nextId('audit');
    store.put('audit', { id, owner: ownerOf(store, entity, entityId) ?? (user ? user.id : null), entity, entityId: String(entityId), user: user ? user.email : 'SYSTEM', field, old: oldV == null ? '' : String(oldV).slice(0, 400), new: newV == null ? '' : String(newV).slice(0, 400), at: now() });
  }
  function sysComment(store, entity, entityId, text) {
    const id = store.nextId('comments');
    store.put('comments', { id, owner: ownerOf(store, entity, entityId), entity, entityId: String(entityId), user: 'System', system: true, text, at: now() });
  }
  function flatten(o, p, out) {
    out = out || {};
    if (o && typeof o === 'object' && !Array.isArray(o)) { for (const k of Object.keys(o)) flatten(o[k], p ? p + '.' + k : k, out); }
    else if (Array.isArray(o)) { if (!o.length) out[p] = '[]'; o.forEach((v, i) => flatten(v, p + '[' + i + ']', out)); }
    else out[p] = o == null ? '' : String(o);
    return out;
  }
  const isAdmin = u => u && u.role === 'admin';
  const canSee = (u, doc) => isAdmin(u) || doc.owner === u.id || doc.owner === 0;

  function ageGroup(age, unit) {
    const a = Number(age); if (age === '' || isNaN(a)) return '';
    const y = unit === 'Months' ? a / 12 : unit === 'Days' ? a / 365 : a;
    if (y < 28 / 365) return 'Neonate'; if (y < 2) return 'Infant'; if (y < 12) return 'Child'; if (y < 18) return 'Adolescent'; if (y < 65) return 'Adult'; return 'Elderly';
  }

  /* Validity: the four minimum criteria for a valid ICSR (ICH E2D / GVP VI) */
  function validity(c) {
    const p = c.patient || {}, r = (c.reporters || [])[0] || {};
    const checks = [
      { k: 'Identifiable patient', ok: !!(p.initials || p.age !== '' && p.age != null || p.sex || p.dob), hint: 'Any one of initials, age/age group, sex or date of birth.' },
      { k: 'Identifiable reporter', ok: !!(r.lastName || r.firstName || r.institution), hint: 'Name, qualification or institution of the reporter (first author for literature).' },
      { k: 'Suspect product', ok: (c.products || []).some(x => x.role === 'Suspect' && x.name), hint: 'At least one product marked Suspect.' },
      { k: 'Adverse event', ok: (c.events || []).some(e => e.verbatim || e.pt), hint: 'At least one adverse event / reaction.' }
    ];
    return { valid: checks.every(x => x.ok), checks };
  }
  const SER_KEYS = ['death', 'lifeThreatening', 'hospitalisation', 'disability', 'congenital', 'ime'];
  const SER_LABEL = { death: 'Death', lifeThreatening: 'Life-threatening', hospitalisation: 'Hospitalisation', disability: 'Disability', congenital: 'Congenital anomaly', ime: 'Medically important' };
  function seriousness(c) { return (c.events || []).some(e => SER_KEYS.some(k => e.serious && e.serious[k])); }
  function timeline(c) {
    const ser = seriousness(c);
    const fatalLT = (c.events || []).some(e => e.serious && (e.serious.death || e.serious.lifeThreatening));
    const days = ser ? 15 : 90;
    return { serious: ser, fatalLT, clock: days, dayZero: c.general.initialReceipt, due: addDays(c.general.initialReceipt, days) };
  }
  function completeness(c) {
    const miss = [];
    const v = validity(c); v.checks.forEach(x => { if (!x.ok) miss.push(x.k + ' missing'); });
    if (!c.general.initialReceipt) miss.push('Initial receipt date (Day 0)');
    if (!c.general.country) miss.push('Country of occurrence');
    if (c.general.reportType === 'Literature' && !(c.general.literature && c.general.literature.citation)) miss.push('Literature reference');
    (c.products || []).forEach((p, i) => { if (!p.name) miss.push('Product ' + (i + 1) + ': name'); if (p.role === 'Suspect' && !p.actionTaken) miss.push('Product ' + (i + 1) + ': action taken'); });
    (c.events || []).forEach((e, i) => { if (!e.pt) miss.push('Event ' + (i + 1) + ': coded term'); if (!e.outcome) miss.push('Event ' + (i + 1) + ': outcome'); if (!e.expectedness) miss.push('Event ' + (i + 1) + ': expectedness'); if (!e.causality) miss.push('Event ' + (i + 1) + ': company causality'); });
    if (c.patient.death && c.patient.death.died && !c.patient.death.cause) miss.push('Cause of death');
    if (!c.analysis.narrative || c.analysis.narrative.length < 80) miss.push('Case narrative (min 80 characters)');
    return miss;
  }

  /* Vancouver-style citation */
  function vancouver(a) {
    const au = (a.authors || []).slice(0, 6).join(', ') + ((a.authors || []).length > 6 ? ', et al' : '');
    const yr = String(a.pub_date || '').slice(0, 4);
    let s = (au ? au + '. ' : '') + (a.title || '').replace(/\.$/, '') + '. ' + (a.journal_abbr || a.journal || '') + '. ' + yr;
    if (a.volume) s += ';' + a.volume; if (a.issue && a.issue !== '0') s += '(' + a.issue + ')'; if (a.pages) s += ':' + a.pages; s += '.';
    if (a.doi) s += ' doi:' + a.doi + '.'; if (a.pmid) s += ' PMID: ' + a.pmid + '.';
    return s.replace(/\s+/g, ' ').trim();
  }

  /* ---------- Duplicate check ---------- */
  function lastNameOf(s) { const t = norm(s).replace(/^dr /, '').split(' '); return t.length > 1 && t[t.length - 1].length <= 2 ? t[0] : t[t.length - 1]; }
  function caseSummary(cs) {
    const d = cs.data || {};
    const sus = (d.products || []).filter(p => p.role === 'Suspect').map(p => p.name);
    return { id: cs.id, caseNo: cs.caseNo, status: cs.status, owner: cs.owner, reportType: d.general && d.general.reportType, country: d.general && d.general.country, receipt: d.general && d.general.initialReceipt,
      initials: d.patient && d.patient.initials, age: d.patient && d.patient.age, sex: d.patient && d.patient.sex,
      suspect: sus, events: (d.events || []).map(e => e.pt || e.verbatim), reporter: ((d.reporters || [])[0] || {}).lastName ? (((d.reporters || [])[0].title || '') + ' ' + ((d.reporters || [])[0].firstName || '') + ' ' + (d.reporters || [])[0].lastName).trim() : '',
      doi: d.general && d.general.literature && d.general.literature.doi, pmid: d.general && d.general.literature && d.general.literature.pmid };
  }
  function scoreDup(q, s) {
    let score = 0; const why = [];
    const has = v => v !== undefined && v !== null && String(v).trim() !== '';
    if (has(q.doi) && has(s.doi) && norm(q.doi) === norm(s.doi)) { score += 35; why.push('Same DOI'); }
    else if (has(q.pmid) && has(s.pmid) && String(q.pmid) === String(s.pmid)) { score += 35; why.push('Same PMID'); }
    if (has(q.drug) && s.suspect.some(d => norm(d).includes(norm(q.drug)) || norm(q.drug).includes(norm(d)))) { score += 25; why.push('Suspect drug'); }
    if (has(q.event)) { const qe = norm(q.event); const hit = s.events.some(e => { const n = norm(e); return n === qe || n.includes(qe) || qe.includes(n) || (codeTerm(q.event)[0] && codeTerm(q.event)[0].pt === e); }); if (hit) { score += 20; why.push('Event'); } }
    if (has(q.sex) && has(s.sex) && q.sex === s.sex) { score += 8; why.push('Sex'); }
    if (has(q.age) && has(s.age) && Math.abs(Number(q.age) - Number(s.age)) <= 2) { score += 10; why.push('Age ±2'); }
    if (has(q.initials) && has(s.initials) && norm(q.initials) === norm(s.initials) && norm(q.initials) !== 'unk') { score += 10; why.push('Initials'); }
    if (has(q.reporter) && has(s.reporter) && lastNameOf(q.reporter) && lastNameOf(q.reporter) === lastNameOf(s.reporter)) { score += 12; why.push('Reporter'); }
    if (has(q.country) && has(s.country) && norm(q.country) === norm(s.country)) { score += 5; why.push('Country'); }
    score = Math.min(100, score);
    return { score, why, verdict: score >= 70 ? 'Probable duplicate' : score >= 45 ? 'Possible duplicate' : 'Unlikely' };
  }
  function duplicateSearch(store, user, q, excludeId) {
    return store.all('cases').filter(c => canSee(user, c) && String(c.id) !== String(excludeId) && c.status !== 'Deleted')
      .map(c => { const s = caseSummary(c); return Object.assign(s, scoreDup(q, s)); })
      .filter(r => r.score > 0).sort((a, b) => b.score - a.score).slice(0, 15);
  }

  /* ---------- Auto-QC: compare a case with its answer key ---------- */
  const lc = s => norm(s);
  const sameDrug = (a, b) => { const x = lc(a), y = lc(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
  function pickPatient(ans, d) {
    const ps = (ans && ans.patients) || []; if (ps.length <= 1) return ps[0] || null;
    let best = ps[0], bs = -1;
    ps.forEach(p => { let s = 0; if (p.sex === d.patient.sex) s += 2; if (Number(d.patient.age) === p.age) s += 3; else if (Math.abs(Number(d.patient.age) - p.age) <= 3) s += 1; if (s > bs) { bs = s; best = p; } });
    return best;
  }
  function grade(store, cs) {
    const ans = cs.sourceKey ? store.get('answers', cs.sourceKey) : null;
    const key = pickPatient(ans, cs.data); if (!key) return null;
    const d = cs.data, pts = []; let got = 0, max = 0;
    const chk = (label, expected, actual, ok, w = 1) => { max += w; if (ok) got += w; pts.push({ label, expected: String(expected), actual: String(actual == null || actual === '' ? '—' : actual), ok: !!ok, w }); };
    chk('Patient sex', key.sex, d.patient.sex, d.patient.sex === key.sex);
    if (key.age === 0) chk('Patient age group', 'Neonate', d.patient.ageGroup || ageGroup(d.patient.age, d.patient.ageUnit), ['Neonate', 'Infant'].includes(ageGroup(d.patient.age, d.patient.ageUnit)));
    else chk('Patient age', key.age + ' years', d.patient.age === '' ? '' : d.patient.age + ' ' + (d.patient.ageUnit || ''), Number(d.patient.age) === key.age && (d.patient.ageUnit || 'Years') === 'Years');
    if (key.initials) chk('Patient initials', key.initials, d.patient.initials, lc(d.patient.initials) === lc(key.initials), 0.5);
    chk('Country of occurrence', key.country, d.general.country, lc(d.general.country) === lc(key.country) || (lc(key.country) === 'usa' && /united states|usa|us/.test(lc(d.general.country))) || (lc(key.country) === 'uk' && /united kingdom|uk|england/.test(lc(d.general.country))));
    const sus = d.products.filter(p => p.role === 'Suspect' || p.role === 'Interacting').map(p => p.name);
    const con = d.products.filter(p => p.role === 'Concomitant').map(p => p.name);
    chk('Suspect product(s)', key.suspects.join(', '), sus.join(', '), key.suspects.every(s => sus.some(x => sameDrug(x, s))), 2);
    chk('No extra suspects', 'Only ' + key.suspects.join(', '), sus.join(', '), sus.every(x => key.suspects.some(s => sameDrug(x, s))));
    if (key.concomitants.length) chk('Concomitant products', key.concomitants.join(', '), con.join(', '), key.concomitants.every(s => con.some(x => sameDrug(x, s))));
    const susP = d.products.find(p => key.suspects.some(s => sameDrug(p.name, s))) || {};
    if (key.actionTaken && key.actionTaken !== 'Not applicable') chk('Action taken (' + key.suspects[0] + ')', key.actionTaken, susP.actionTaken, susP.actionTaken === key.actionTaken);
    const evs = d.events;
    key.events.forEach(ke => {
      const e = evs.find(x => x.pt === ke.pt);
      chk('Event coded: ' + ke.pt, ke.pt, e ? e.pt : evs.map(x => x.pt || x.verbatim).join(', '), !!e, 1.5);
      if (!e) return;
      const crit = SER_KEYS.filter(k => e.serious && e.serious[k]);
      const want = ke.criteria.filter(k => k !== 'death' || true);
      chk('Seriousness: ' + ke.pt, want.length ? want.map(k => SER_LABEL[k]).join(', ') : 'Non-serious', crit.length ? crit.map(k => SER_LABEL[k]).join(', ') : 'Non-serious', want.length ? want.every(k => crit.includes(k)) && crit.length <= want.length + 1 : !crit.length);
      chk('Outcome: ' + ke.pt, ke.outcome, e.outcome, e.outcome === ke.outcome || (ke.outcome === 'Unknown' && !!e.outcome), 0.5);
      chk('Expectedness: ' + ke.pt, ke.expectedness, e.expectedness, e.expectedness === ke.expectedness, 0.5);
    });
    const ce = evs.find(x => x.pt === key.events[0].pt) || evs[0] || {};
    chk('Company causality (' + key.events[0].pt + ')', key.causality.join(' or '), ce.causality, key.causality.includes(ce.causality));
    chk('Case seriousness', key.serious ? 'Serious' : 'Non-serious', seriousness(d) ? 'Serious' : 'Non-serious', seriousness(d) === key.serious, 1.5);
    if (key.death) chk('Death details captured', 'Died = yes, with cause', d.patient.death.died ? 'Died' + (d.patient.death.cause ? ', ' + d.patient.death.cause : ', no cause') : 'Not marked', d.patient.death.died && !!d.patient.death.cause);
    if (key.parent) chk('Parent (mother) information', key.parent.age + ' Female', d.patient.parent.applicable ? (d.patient.parent.age || '?') + ' ' + d.patient.parent.sex : 'Not recorded', d.patient.parent.applicable && Number(d.patient.parent.age) === key.parent.age);
    const exp = key.decision === 'followup' ? 'Follow-up to ' + (key.linkTo || 'case from ' + key.linkSource) : 'New case';
    let decOk = false, act = cs.linkedTo ? 'Follow-up to ' + cs.linkedTo : 'New case';
    if (key.decision === 'new') decOk = !cs.linkedTo;
    else if (key.linkTo) decOk = cs.linkedTo === key.linkTo;
    else if (key.linkSource) { const lk = store.all('cases').find(c => c.caseNo === cs.linkedTo); decOk = !!lk && lk.sourceKey === key.linkSource; if (lk) act += ' (from ' + (lk.sourceKey || 'manual') + ')'; }
    chk('Duplicate-check decision', exp, act, decOk, 2);
    chk('Case valid (4 minimum criteria)', 'Valid', validity(d).valid ? 'Valid' : 'Not valid', validity(d).valid, 0.5);
    chk('Narrative written', '150+ characters', (d.analysis.narrative || '').length + ' characters', (d.analysis.narrative || '').length >= 150, 0.5);
    const score = Math.round(got / max * 100);
    const misses = pts.filter(p => !p.ok);
    const feedback = misses.length ? 'Auto-QC found ' + misses.length + ' issue(s): ' + misses.map(p => p.label + ' — expected "' + p.expected + '", you entered "' + p.actual + '"').join('; ') + '.' : 'All checked fields match the answer key. Well done.';
    return { score, points: pts, note: ans.note, feedback };
  }
  function screeningCheck(store, it, art, showAll) {
    const ans = art && art.sourceKey ? store.get('answers', art.sourceKey) : null; if (!ans) return null;
    const ok = it.status === ans.classification || (ans.classification === 'Not relevant' && it.status === 'Non-ICSR');
    const closed = store.all('cases').some(c => c.owner === it.owner && c.sourceKey === art.sourceKey && c.status === 'Closed');
    return { expected: ans.classification, ok, cases: ans.cases, aggregated: ans.aggregated, note: ans.classification !== 'ICSR' || closed || showAll ? ans.note : null };
  }

  /* ---------- Seed from the practice library ---------- */
  function seed(store, lib) {
    const meta = store.get('meta', 'seed');
    if ((meta && meta.v >= 2) || !lib) return;
    store.put('meta', { id: 'rsi', rsi: lib.rsi });
    lib.sources.forEach(src => {
      const id = 'L' + src.key;
      store.put('articles', Object.assign({ id, source: 'Practice library', sourceKey: src.key, pmid: '', url: '', owner: 0, library: true, created: '2026-01-01T00:00:00.000Z' }, clone(src), { key: undefined }));
    });
    if (lib.answers) Object.entries(lib.answers).forEach(([k, a]) => store.put('answers', Object.assign({ id: k }, clone(a))));
    lib.dbCases.forEach(s => {
      const id = 'DB' + s.no.slice(-3);
      const d = blankCase();
      d.general.reportType = s.type; d.general.country = s.country; d.general.initialReceipt = s.receipt; d.general.latestReceipt = s.receipt;
      const rp = s.reporter.split(' ');
      d.reporters[0] = { title: 'Dr', firstName: rp[1] || '', lastName: rp.slice(2).join(' ') || rp[0], qualification: 'Physician', institution: '', city: s.city || '', country: s.country, primary: true };
      d.patient.initials = s.initials; d.patient.age = s.age; d.patient.sex = s.sex; d.patient.ageGroup = ageGroup(s.age, 'Years');
      d.products = [{ role: 'Suspect', name: s.drug, dose: '', doseUnit: '', frequency: '', route: '', form: '', indication: '', start: '', stop: '', actionTaken: 'Unknown', dechallenge: 'Unknown', rechallenge: 'Unknown', lot: '' }];
      d.events = s.events.map(e => { const t = codeTerm(e)[0] || { pt: e, soc: '' }; return { verbatim: e, pt: t.pt, soc: t.soc, onset: '', stop: '', outcome: s.outcome, serious: { hospitalisation: s.serious }, expectedness: 'Listed', reporterCausality: 'Related', causality: 'Possible' }; });
      d.analysis.narrative = s.type + ' report received ' + s.receipt + ' from ' + s.reporter + (s.city ? ', ' + s.city : '') + ', ' + s.country + ', concerning a ' + s.age + '-year-old ' + s.sex.toLowerCase() + (s.initials ? ' (initials ' + s.initials + ')' : '') + ' who experienced ' + s.events.join(', ').toLowerCase() + ' while on ' + s.drug.toLowerCase() + '. Follow-up requested; no further information received.';
      store.put('cases', { id, caseNo: s.no, owner: 0, status: 'Closed', data: d, version: 1, created: s.receipt + 'T09:00:00.000Z', updated: s.receipt + 'T09:00:00.000Z', seed: true, title: s.drug + ' / ' + s.events[0] });
    });
    store.put('meta', { id: 'seed', v: 2 });
  }
  function rsiFor(store, drug) { const m = store.get('meta', 'rsi'); if (!m) return null; const k = Object.keys(m.rsi).find(x => sameDrug(x, drug)); return k ? { product: k, listed: m.rsi[k] } : null; }

  /* ---------- Ownership helpers (every stored doc carries owner) ---------- */
  function ownerOf(store, entity, id) {
    const col = { item: 'items', case: 'cases', article: 'articles', bundle: 'bundles' }[entity];
    if (!col) return null; const d = store.get(col, id); return d ? d.owner : null;
  }

  /* ---------- Router ---------- */
  function route(store, req) {
    const { method, path, body = {}, query = {}, user } = req;
    const seg = path.replace(/^\/api\//, '').split('/').filter(Boolean);
    const M = (m, ...parts) => method === m && parts.length === seg.length && parts.every((p, i) => p === '*' || p === seg[i]);
    const id = n => decodeURIComponent(seg[n]);
    if (!user) fail(401, 'Not signed in');
    const adminOnly = () => { if (!isAdmin(user)) fail(403, 'Instructor access only'); };

    if (M('GET', 'dictionary')) return { results: codeTerm(query.q || '') };
    if (M('GET', 'rsi')) return rsiFor(store, query.drug || '') || { product: query.drug, listed: null };

    /* admin: students (server/demo modes; the Supabase adapter handles these itself) */
    if (M('GET', 'admin', 'users')) { adminOnly(); return store.all('users').map(publicUser).sort((a, b) => a.id - b.id); }
    if (M('POST', 'admin', 'users')) {
      adminOnly();
      const emails = String(body.emails || body.email || '').split(/[\s,;]+/).map(e => e.trim().toLowerCase()).filter(Boolean);
      if (!emails.length) fail(400, 'Enter at least one email');
      const out = [];
      for (const email of emails) {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'Invalid email: ' + email);
        if (store.all('users').some(u => u.email === email)) { out.push({ email, skipped: 'already exists' }); continue; }
        const uid = store.nextId('users');
        store.put('users', { id: uid, email, name: emails.length === 1 ? (body.name || '') : '', role: body.role === 'admin' ? 'admin' : 'student', status: 'active', batch: body.batch || '', expires: body.expires || '', created: now(), lastLogin: '', passwordHash: '' });
        out.push({ email, id: uid });
      }
      return { added: out };
    }
    if (M('PATCH', 'admin', 'users', '*')) {
      adminOnly(); const u = store.get('users', Number(id(2))) || fail(404, 'User not found');
      ['name', 'batch', 'expires', 'status', 'role'].forEach(k => { if (body[k] !== undefined) u[k] = body[k]; });
      if (body.resetPassword) u.passwordHash = '';
      store.put('users', u); return publicUser(u);
    }
    if (M('DELETE', 'admin', 'users', '*')) { adminOnly(); const u = store.get('users', Number(id(2))) || fail(404, 'User not found'); if (u.id === user.id) fail(400, 'You cannot remove yourself'); store.del('users', u.id); return { ok: true }; }
    if (M('GET', 'admin', 'progress')) {
      adminOnly();
      const cases = store.all('cases'), items = store.all('items');
      return store.all('users').filter(u => u.role === 'student').map(u => {
        const mine = cases.filter(c => c.owner === u.id);
        const scored = mine.filter(c => c.review && c.review.score != null);
        const scr = items.filter(i => i.owner === u.id && i.status !== 'Unassessed').map(i => screeningCheck(store, i, store.get('articles', i.article))).filter(Boolean);
        return { id: u.id, email: u.email, name: u.name, batch: u.batch, status: u.status, lastLogin: u.lastLogin, screened: scr.length, screenAcc: scr.length ? Math.round(scr.filter(x => x.ok).length / scr.length * 100) : null, cases: mine.length, submitted: mine.filter(c => ['QC Review', 'Closed'].includes(c.status)).length, closed: mine.filter(c => c.status === 'Closed').length, avgScore: scored.length ? Math.round(scored.reduce((s, c) => s + c.review.score, 0) / scored.length) : null };
      });
    }

    /* dashboard */
    if (M('GET', 'dashboard')) {
      const mine = x => isAdmin(user) ? !!x.owner : x.owner === user.id;
      const cases = store.all('cases').filter(c => !c.seed && mine(c));
      const items = store.all('items').filter(mine);
      const open = cases.filter(c => !['Closed', 'Deleted'].includes(c.status));
      const t = today();
      return {
        counts: { toScreen: items.filter(i => i.status === 'Unassessed').length, openCases: open.length, inQC: cases.filter(c => c.status === 'QC Review').length, closed: cases.filter(c => c.status === 'Closed').length, overdue: open.filter(c => c.due && c.due < t).length, incoming: store.all('bundles').filter(b => b.owner === user.id && !b.claimed).length },
        dueSoon: open.filter(c => c.due).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 8).map(c => ({ id: c.id, caseNo: c.caseNo, status: c.status, due: c.due, serious: c.serious, title: c.title })),
        recentScores: cases.filter(c => c.review && c.review.score != null).sort((a, b) => b.review.at.localeCompare(a.review.at)).slice(0, 6).map(c => ({ id: c.id, caseNo: c.caseNo, score: c.review.score, outcome: c.review.outcome }))
      };
    }

    /* practice library */
    if (M('GET', 'library')) {
      const lib = store.all('articles').filter(a => a.library).sort((a, b) => a.sourceKey.localeCompare(b.sourceKey));
      const myB = store.all('bundles').filter(b => b.owner === user.id);
      const sets = {};
      lib.forEach(a => { const s = sets[a.set] = sets[a.set] || { set: a.set, count: 0, levels: {}, started: myB.some(b => b.set === a.set) }; s.count++; s.levels[a.level] = (s.levels[a.level] || 0) + 1; });
      return { sets: Object.values(sets).sort((a, b) => a.set - b.set), sources: lib.map(a => ({ key: a.sourceKey, set: a.set, level: a.level, title: a.title, pub_type: a.pub_type })) };
    }
    if (M('POST', 'library', 'sets', '*', 'start')) {
      const n = Number(id(2)); const arts = store.all('articles').filter(a => a.library && a.set === n).sort((a, b) => a.sourceKey.localeCompare(b.sourceKey));
      if (!arts.length) fail(404, 'Set not found');
      let owners = [user.id];
      if (isAdmin(user) && Array.isArray(body.assignTo) && body.assignTo.length) owners = body.assignTo.map(Number);
      const made = owners.map(o => makeBundle(store, user, { name: 'Literature set ' + n + ' — ' + arts.length + ' articles', source: 'DocVigil practice library', set: n, owner: o, claimed: o === user.id ? now() : null, assignedBy: o === user.id ? null : user.email, due: body.due || '' }, arts));
      return owners.length === 1 ? made[0] : { assigned: made.length };
    }
    if (M('POST', 'library', 'sources', '*', 'start')) {
      const a = store.get('articles', 'L' + id(2)) || fail(404, 'Source not found');
      return makeBundle(store, user, { name: a.sourceKey + ' — ' + a.title.slice(0, 60), source: 'DocVigil practice library', set: null, owner: user.id, claimed: now() }, [a]);
    }

    /* articles */
    if (M('GET', 'articles', '*')) { const a = store.get('articles', id(1)) || fail(404, 'Article not found'); return clone(a); }
    if (M('PATCH', 'articles', '*')) {
      const a = store.get('articles', id(1)) || fail(404, 'Article not found');
      if (a.library && !isAdmin(user)) fail(403, 'Library originals are read-only');
      if (!isAdmin(user) && a.owner !== user.id) fail(403, 'Not your article');
      ['title', 'journal', 'journal_abbr', 'volume', 'issue', 'pages', 'pub_date', 'doi', 'url', 'country', 'language', 'pub_type', 'authors', 'affiliations', 'abstract'].forEach(k => {
        if (body[k] !== undefined && JSON.stringify(body[k]) !== JSON.stringify(a[k])) { audit(store, user, 'article', a.id, k, Array.isArray(a[k]) ? a[k].join('; ') : a[k], Array.isArray(body[k]) ? body[k].join('; ') : body[k]); a[k] = body[k]; }
      });
      store.put('articles', a); return clone(a);
    }
    if (M('GET', 'articles', '*', 'duplicates')) {
      const a = store.get('articles', id(1)) || fail(404, 'Article not found');
      const myItems = store.all('items').filter(i => i.owner === a.owner);
      const sameArt = store.all('articles').filter(x => x.id !== a.id && !x.library && x.owner === a.owner && ((a.doi && norm(x.doi) === norm(a.doi)) || norm(x.title) === norm(a.title)));
      const cases = store.all('cases').filter(c => canSee(user, c) && c.data.general.literature && a.doi && norm(c.data.general.literature.doi) === norm(a.doi));
      return { articles: sameArt.map(x => { const its = myItems.filter(i => i.article === x.id); return { id: x.id, title: x.title, workIds: its.map(i => i.workId), statuses: its.map(i => i.status) }; }), cases: cases.map(c => ({ id: c.id, caseNo: c.caseNo, status: c.status })) };
    }

    /* bundles */
    if (M('GET', 'bundles')) {
      const scope = query.scope || 'personal';
      const items = store.all('items');
      return store.all('bundles').filter(b => scope === 'incoming' ? b.owner === user.id && !b.claimed : scope === 'all' ? isAdmin(user) && b.owner !== user.id : b.owner === user.id && b.claimed)
        .sort((a, b) => String(b.created).localeCompare(String(a.created))).map(b => { const its = items.filter(i => i.bundle === b.id); return Object.assign({}, b, { total: its.length, done: its.filter(i => i.status !== 'Unassessed').length }); });
    }
    if (M('POST', 'bundles', '*', 'claim')) {
      const b = store.get('bundles', id(1)) || fail(404, 'Bundle not found');
      if (b.owner !== user.id) fail(403, 'This bundle is assigned to someone else'); if (b.claimed) fail(409, 'Already claimed');
      b.claimed = now(); store.put('bundles', b); audit(store, user, 'bundle', b.id, 'claimed', '', user.email);
      store.all('items').filter(i => i.bundle === b.id).forEach(i => sysComment(store, 'item', i.id, 'Bundle claimed by ' + user.email));
      return b;
    }
    if (M('POST', 'bundles', '*', 'release')) {
      const b = store.get('bundles', id(1)) || fail(404, 'Bundle not found'); if (b.owner !== user.id && !isAdmin(user)) fail(403, 'Not your bundle');
      const open = store.all('items').filter(i => i.bundle === b.id && i.status === 'Unassessed');
      if (open.length) fail(400, open.length + ' article(s) are still unassessed');
      b.released = now(); store.put('bundles', b); audit(store, user, 'bundle', b.id, 'bundle marked complete', '', ''); return b;
    }
    if (M('DELETE', 'bundles', '*')) {
      const b = store.get('bundles', id(1)) || fail(404, 'Bundle not found'); if (!isAdmin(user) && b.owner !== user.id) fail(403, 'Not allowed');
      store.all('items').filter(i => i.bundle === b.id).forEach(i => { store.del('items', i.id); const a = store.get('articles', i.article); if (a && !a.library) store.del('articles', a.id); });
      store.del('bundles', b.id); return { ok: true };
    }
    if (M('GET', 'bundles', '*')) {
      const b = store.get('bundles', id(1)) || fail(404, 'Bundle not found');
      if (!isAdmin(user) && b.owner !== user.id) fail(403, 'Not your bundle');
      const comments = store.all('comments');
      const items = store.all('items').filter(i => i.bundle === b.id).sort((x, y) => String(x.workId).localeCompare(String(y.workId))).map(i => { const a = store.get('articles', i.article) || {}; return Object.assign({}, i, { title: a.title, journal: a.journal, pub_type: a.pub_type, sourceKey: a.sourceKey, userComments: comments.filter(c => c.entity === 'item' && c.entityId === String(i.id) && !c.system).length, sysComments: comments.filter(c => c.entity === 'item' && c.entityId === String(i.id) && c.system).length, check: isAdmin(user) && i.status !== 'Unassessed' ? screeningCheck(store, i, a) : null }); });
      return Object.assign({}, b, { items });
    }

    /* work items */
    if (M('GET', 'items', '*')) {
      const it = store.get('items', id(1)) || fail(404, 'Item not found'); itemGuard(store, user, it);
      const a = clone(store.get('articles', it.article));
      return Object.assign({}, it, { article: a, bundleName: (store.get('bundles', it.bundle) || {}).name, claimed: !!(store.get('bundles', it.bundle) || {}).claimed, revealed: it.status !== 'Unassessed' ? screeningCheck(store, it, a, isAdmin(user)) : null });
    }
    if (M('PATCH', 'items', '*')) {
      const it = store.get('items', id(1)) || fail(404, 'Item not found'); itemGuard(store, user, it, true);
      ['status', 'reason', 'aggregated', 'descriptors', 'citationDone'].forEach(k => {
        if (body[k] !== undefined && JSON.stringify(body[k]) !== JSON.stringify(it[k])) { audit(store, user, 'item', it.id, k, typeof it[k] === 'object' ? JSON.stringify(it[k]) : it[k], typeof body[k] === 'object' ? JSON.stringify(body[k]) : body[k]); it[k] = body[k]; }
      });
      if (body.status) { it.assessedBy = user.id; it.assessedAt = now(); sysComment(store, 'item', it.id, 'Assessed as ' + body.status + (body.reason ? ' — ' + body.reason : '')); }
      store.put('items', it); return it;
    }
    if (M('POST', 'items', '*', 'release')) {
      const it = store.get('items', id(1)) || fail(404, 'Item not found'); itemGuard(store, user, it, true);
      if (!['ICSR', 'Potential ICSR'].includes(it.status)) fail(400, 'Only articles assessed as ICSR can be released to case processing');
      const a = store.get('articles', it.article);
      it.citationDone = true; it.released = now(); store.put('items', it);
      sysComment(store, 'item', it.id, 'Sent to case book-in'); audit(store, user, 'item', it.id, 'sent to book-in', '', vancouver(a));
      return { ok: true, item: it, citation: vancouver(a) };
    }

    /* comments + audit */
    if (M('GET', 'comments')) return store.all('comments').filter(c => c.entity === query.entity && c.entityId === String(query.id)).sort((a, b) => String(b.at).localeCompare(String(a.at)));
    if (M('POST', 'comments')) { if (!String(body.text || '').trim()) fail(400, 'Comment is empty'); const cid = store.nextId('comments'); const c = { id: cid, owner: ownerOf(store, body.entity, body.id) ?? user.id, entity: body.entity, entityId: String(body.id), user: user.email, system: false, text: String(body.text).slice(0, 2000), at: now() }; store.put('comments', c); return c; }
    if (M('GET', 'audit')) return store.all('audit').filter(x => x.entity === query.entity && x.entityId === String(query.id)).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 500);

    /* cases */
    if (M('POST', 'duplicates')) return duplicateSearch(store, user, body, body.excludeId || '');
    if (M('GET', 'cases')) {
      const scope = query.scope || 'mine';
      return store.all('cases').filter(c => scope === 'review' ? (isAdmin(user) && c.status === 'QC Review') : scope === 'db' ? canSee(user, c) && c.status !== 'Deleted' : scope === 'all' ? isAdmin(user) && !c.seed && c.owner !== user.id : c.owner === user.id)
        .sort((a, b) => String(b.created).localeCompare(String(a.created))).map(c => { const g = scope === 'review' ? grade(store, c) : null; return Object.assign(caseSummary(c), { due: c.due, serious: c.serious, title: c.title, ownerEmail: (store.get('users', c.owner) || {}).email || (c.seed ? 'Safety DB' : ''), score: c.review ? c.review.score : null, autoScore: g ? g.score : null, sourceKey: isAdmin(user) ? c.sourceKey : undefined, updated: c.updated, seed: !!c.seed }); });
    }
    if (M('POST', 'cases')) {
      const d = blankCase(); const b = body || {};
      const g = d.general; g.reportType = b.reportType || 'Spontaneous'; g.initialReceipt = b.receipt || today(); g.latestReceipt = g.initialReceipt; g.country = b.country || '';
      d.patient.initials = b.initials || ''; d.patient.age = b.age === undefined || b.age === '' ? '' : Number(b.age); d.patient.sex = b.sex || ''; d.patient.ageGroup = ageGroup(d.patient.age, 'Years');
      if (b.reporter) { const p = String(b.reporter).trim().split(/\s+/); d.reporters[0].lastName = p.pop(); d.reporters[0].firstName = p.join(' ').replace(/^Dr\.?\s*/i, ''); }
      if (b.drug) d.products.push({ role: 'Suspect', name: b.drug, dose: '', doseUnit: 'mg', frequency: '', route: '', form: '', indication: '', start: '', stop: '', actionTaken: '', dechallenge: '', rechallenge: '', lot: '' });
      if (b.event) { const t = codeTerm(b.event)[0]; d.events.push({ verbatim: b.event, pt: t ? t.pt : '', soc: t ? t.soc : '', onset: '', stop: '', outcome: '', serious: {}, expectedness: '', reporterCausality: '', causality: '' }); }
      let art = null, it = null;
      if (b.itemId) {
        it = store.get('items', b.itemId) || fail(404, 'Work item not found'); itemGuard(store, user, it, true);
        art = store.get('articles', it.article);
        g.reportType = 'Literature'; g.literature = { articleId: art.id, itemId: it.id, citation: vancouver(art), doi: art.doi || '', pmid: art.pmid || '', title: art.title };
        if (!g.country) g.country = art.country || '';
        const fa = (art.authors || [])[0] || ''; if (fa && !b.reporter) { const p = fa.split(' '); d.reporters[0] = { title: 'Dr', firstName: p.slice(1).join(' '), lastName: p[0], qualification: 'Physician', institution: ((art.affiliations || [])[0] || '').replace(/^\([^)]*\)\s*/, '').slice(0, 200), city: '', country: art.country || '', primary: true }; }
        d.general.aggregated = !!it.aggregated;
      }
      if (b.decision === 'duplicate') {
        const target = store.all('cases').find(c => c.caseNo === b.linkTo && canSee(user, c)) || fail(400, 'Pick the existing case');
        sysComment(store, 'case', target.id, 'Duplicate received and not booked in (' + (art ? vancouver(art).slice(0, 80) : 'manual') + ') by ' + user.email);
        if (it) { it.caseNo = target.caseNo; it.caseDecision = 'Duplicate of ' + target.caseNo; it.decisions = (it.decisions || []).concat([{ decision: 'duplicate', linkTo: target.caseNo, linkSource: target.sourceKey || '', at: now() }]); store.put('items', it); }
        audit(store, user, 'case', target.id, 'duplicate linked', '', user.email); return { duplicate: true, caseNo: target.caseNo, id: target.id };
      }
      let linked = '';
      if (b.decision === 'followup') linked = b.linkTo || fail(400, 'Pick the case this follows up');
      if (linked) { g.followUp = true; g.followUpNo = 1; }
      const cid = store.nextId('cases');
      const cs = { id: cid, caseNo: 'CD-' + new Date().getFullYear() + '-' + String(cid).padStart(6, '0'), owner: user.id, status: 'Data Entry', data: d, version: 1, created: now(), updated: now(), linkedTo: linked, title: art ? art.title : (b.drug || '') + ' / ' + (b.event || ''), sourceKey: art ? art.sourceKey || '' : '' };
      Object.assign(cs, deriveCase(cs));
      store.put('cases', cs);
      audit(store, user, 'case', cid, 'case booked in', '', cs.caseNo + (linked ? ' (follow-up to ' + linked + ')' : ''));
      sysComment(store, 'case', cid, 'Case booked in' + (linked ? ' as follow-up information for ' + linked : ' as a new initial case') + '. Day 0 = ' + g.initialReceipt);
      if (it) { it.caseNo = it.caseNo ? it.caseNo + ', ' + cs.caseNo : cs.caseNo; it.caseDecision = linked ? 'Follow-up to ' + linked : 'New case'; store.put('items', it); }
      return cs;
    }
    if (M('GET', 'cases', '*')) {
      const cs = store.get('cases', id(1)) || fail(404, 'Case not found'); if (!canSee(user, cs)) fail(403, 'Not your case');
      const o = clone(cs); o.validity = validity(cs.data); o.timeline = timeline(cs.data); o.missing = completeness(cs.data); o.ownerEmail = (store.get('users', cs.owner) || {}).email || (cs.seed ? 'Safety DB' : '');
      if (isAdmin(user) && cs.sourceKey) o.autoGrade = grade(store, cs);
      if (cs.status === 'Closed' && cs.sourceKey) { const ans = store.get('answers', cs.sourceKey); o.answerNote = ans ? ans.note : null; }
      return o;
    }
    if (M('PUT', 'cases', '*')) {
      const cs = store.get('cases', id(1)) || fail(404, 'Case not found');
      if (cs.seed) fail(403, 'Safety database cases are read-only');
      if (cs.owner !== user.id && !isAdmin(user)) fail(403, 'Not your case');
      if (!['Data Entry', 'Returned'].includes(cs.status) && !isAdmin(user)) fail(409, 'Case is locked in ' + cs.status);
      if (body.version && body.version !== cs.version) fail(409, 'This case was saved elsewhere after you opened it. Reload to continue.');
      const before = flatten(cs.data), after = flatten(body.data || {});
      let n = 0; const keys = new Set(Object.keys(before).concat(Object.keys(after)));
      keys.forEach(k => { if ((before[k] || '') !== (after[k] || '')) { n++; if (n <= 80) audit(store, user, 'case', cs.id, k, before[k], after[k]); } });
      cs.data = body.data; cs.version++; cs.updated = now(); Object.assign(cs, deriveCase(cs));
      store.put('cases', cs);
      const o = clone(cs); o.validity = validity(cs.data); o.timeline = timeline(cs.data); o.missing = completeness(cs.data); o.changes = n; o.ownerEmail = (store.get('users', cs.owner) || {}).email || ''; return o;
    }
    if (M('POST', 'cases', '*', 'workflow')) {
      const cs = store.get('cases', id(1)) || fail(404, 'Case not found'); if (cs.seed) fail(403, 'Safety database cases are read-only');
      workflow(store, user, cs, body); store.put('cases', cs); return cs;
    }
    if (M('POST', 'review', 'bulk')) {
      adminOnly(); const min = Number(body.minScore ?? 80); let n = 0;
      store.all('cases').filter(c => c.status === 'QC Review' && c.sourceKey).forEach(c => { const g = grade(store, c); if (g && g.score >= min) { workflow(store, user, c, { action: 'approve', score: g.score, feedback: g.feedback }); store.put('cases', c); n++; } });
      return { approved: n };
    }
    fail(404, 'No route ' + method + ' ' + path);
  }

  function workflow(store, user, cs, body) {
    const act = body.action;
    if (act === 'submit') {
      if (cs.owner !== user.id && !isAdmin(user)) fail(403, 'Not your case');
      const miss = completeness(cs.data); if (miss.length) fail(400, 'Complete these before submitting: ' + miss.slice(0, 6).join('; ') + (miss.length > 6 ? ' …' : ''));
      move(store, user, cs, 'QC Review', 'Submitted for QC / medical review');
    } else if (act === 'approve' || act === 'return') {
      if (!isAdmin(user)) fail(403, 'Instructor access only'); if (cs.status !== 'QC Review') fail(400, 'Case is not in QC Review');
      const sc = Number(body.score); cs.review = { score: body.score === '' || isNaN(sc) ? null : Math.max(0, Math.min(100, Math.round(sc))), feedback: String(body.feedback || ''), outcome: act === 'approve' ? 'Approved' : 'Returned for correction', by: user.email, at: now() };
      cs.reviews = (cs.reviews || []).concat([cs.review]);
      move(store, user, cs, act === 'approve' ? 'Closed' : 'Returned', act === 'approve' ? 'QC passed — case closed. Score ' + (cs.review.score ?? '—') : 'Returned for correction: ' + (body.feedback || ''));
    } else if (act === 'reopen') { if (!isAdmin(user)) fail(403, 'Instructor access only'); move(store, user, cs, 'Data Entry', 'Case reopened'); }
    else if (act === 'delete') { if (cs.owner !== user.id && !isAdmin(user)) fail(403, 'Not your case'); if (cs.status === 'Closed') fail(400, 'Closed cases cannot be deleted'); move(store, user, cs, 'Deleted', 'Case deleted: ' + (body.reason || 'no reason')); }
    else fail(400, 'Unknown action');
  }
  function move(store, user, cs, to, note) { audit(store, user, 'case', cs.id, 'workflow', cs.status, to); sysComment(store, 'case', cs.id, note + ' (' + user.email + ')'); cs.status = to; cs.updated = now(); }
  function deriveCase(cs) { const t = timeline(cs.data); return { serious: t.serious, due: t.due }; }
  function itemGuard(store, user, it, write) {
    if (isAdmin(user)) return; if (it.owner === user.id) { const b = store.get('bundles', it.bundle); if (write && b && !b.claimed) fail(403, 'Claim this bundle before working on it'); return; }
    fail(403, 'Not your work item');
  }
  function publicUser(u) { return { id: u.id, email: u.email, name: u.name, role: u.role, status: u.status, batch: u.batch, expires: u.expires, created: u.created, lastLogin: u.lastLogin, activated: !!u.passwordHash || !!u.activated }; }
  function makeBundle(store, user, meta, libArticles) {
    const bid = store.nextId('bundles');
    const b = Object.assign({ id: bid, created: now(), createdBy: user.email }, meta);
    store.put('bundles', b);
    libArticles.forEach((src, k) => {
      const aid = store.nextId('articles');
      const a = Object.assign(clone(src), { id: aid, library: false, owner: b.owner, copiedFrom: src.id, created: now() });
      store.put('articles', a);
      const iid = store.nextId('items');
      store.put('items', { id: iid, owner: b.owner, workId: String(new Date().getFullYear()) + String(bid).slice(-6).padStart(6, '0') + String(k + 1).padStart(3, '0'), bundle: bid, article: aid, status: 'Unassessed', reason: '', aggregated: false, descriptors: [], assessedBy: null, created: now() });
      sysComment(store, 'item', iid, 'Added to bundle — waiting for screening');
    });
    audit(store, user, 'bundle', bid, 'bundle created', '', b.name);
    return b;
  }

  const HL = {
    ae: ['adverse event', 'adverse events', 'adverse effect', 'adverse effects', 'side effect', 'side effects', 'toxicity', 'reaction', 'induced', 'associated', 'death', 'died', 'fatal', 'hospitalised', 'hospitalized', 'admitted', 'intensive care', 'discontinued', 'withdrawn', 'stopped', 'overdose', 'interaction', 'exposure', 'error', 'mistake'].concat(DICT.map(d => d.pt.toLowerCase())),
    patient: ['patient', 'patients', 'man', 'woman', 'male', 'female', 'boy', 'girl', 'child', 'neonate', 'infant', 'year-old', 'years old', 'pregnant', 'pregnancy', 'case']
  };

  const api = { route, seed, blankCase, codeTerm, validity, completeness, timeline, seriousness, vancouver, ageGroup, duplicateSearch, scoreDup, grade, screeningCheck, rsiFor, HttpError, DICT, HL, SER_KEYS, SER_LABEL, today, addDays, publicUser };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.PVCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
