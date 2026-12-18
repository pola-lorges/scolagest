const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const students = [
  ["s0", 4.99, "M"], ["s1", 7.99, "F"], ["s2", 9.99, "M"], ["s3", 11.99, "F"],
  ["s4", 12, "M"], ["s5", 14, "F"], ["s6", 16, "M"],
].map(([id, _average, gender], index) => ({ id, classId: "g6", firstName: `Elève${index}`, lastName: "Conseil", gender, status: index === 0 ? "redoublant" : "actif" }));
const classes = [
  { id: "g6", name: "6ème A", level: "6ème", year: "2026-2027", mainTeacherId: "t1", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] },
  { id: "g2", name: "2nde ALL", level: "2nde", year: "2026-2027", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] },
  { id: "t1", name: "1ère année ESF A", level: "1ère année", year: "2026-2027", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] },
  { id: "t4", name: "4ème année IH (COME)", level: "4ème année", year: "2026-2027", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] },
  { id: "t2", name: "1ère Électricité", level: "1ère", year: "2026-2027", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] },
  { id: "gEmpty", name: "Terminale C", level: "Terminale", year: "2025-2026", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] },
];
const values = [4.99, 7.99, 9.99, 11.99, 12, 14, 16];
const data = {
  settings: { schoolName: "ÉTABLISSEMENT TEST", currentYear: "2026-2027", currentTerm: "Trimestre 1", bulletin: { institution: "ÉTABLISSEMENT TEST", address: "B.P : YDE", logo: "" } },
  classes, subjects: [{ id: "math", name: "Mathématiques", coefficient: 1 }], teachers: [{ id: "t1", firstName: "Prof", lastName: "Principal" }],
  students: [...students, { id: "g2a", classId: "g2", firstName: "Général", lastName: "Second", gender: "F" }, { id: "t1a", classId: "t1", firstName: "ESF", lastName: "Un", gender: "M" }],
  grades: values.map((value, index) => ({ id: `grade${index}`, studentId: `s${index}`, classId: "g6", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value, max: 20 })),
  attendance: [
    { id: "a1", type: "student", personId: "s0", date: "2026-09-10", status: "Absent", justified: false },
    { id: "a2", type: "student", personId: "s0", date: "2026-09-11", status: "Exclusion", justified: false },
    { id: "a3", type: "student", personId: "s1", date: "2027-02-10", status: "Absent", justified: false },
  ],
};
const downloads = [];
const context = {
  Storage: {
    db: () => data,
    all: (name) => data[name] || [],
    get: (name, id) => (data[name] || []).find((item) => item.id === id) || null,
    subjectCoefficient: () => 1,
    logAction: async () => {},
  },
  Auth: { scopedStudentIds: () => null }, Permissions: { canEdit: () => true },
  Utils: {
    compareFrenchNames: (a, b) => String(a).localeCompare(String(b), "fr"),
    comparePeople: (a, b) => `${a.lastName} ${a.firstName}`.localeCompare(`${b.lastName} ${b.firstName}`, "fr"),
    escapeHtml: (value) => String(value ?? ""), safeImageSrc: (value) => value || "", formatDate: (value) => value || "-",
    toast: () => {}, withButtonLoading: (_button, _label, callback) => callback(), downloadPdfMake: async (definition, filename) => downloads.push({ definition, filename }),
  },
  Students: { placeholderPhoto: () => "" }, pdfMake: { createPdf: () => ({}) },
  document: { getElementById: () => null, createElement: () => null },
};

function allStrings(value, output = []) {
  if (Array.isArray(value)) value.forEach((item) => allStrings(item, output));
  else if (value && typeof value === "object") {
    if (typeof value.text === "string") output.push(value.text);
    Object.values(value).forEach((item) => allStrings(item, output));
  }
  return output;
}

async function main() {
  vm.createContext(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/grades.js"), "utf8")}\nglobalThis.Grades = Grades;`, context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/bulletins.js"), "utf8")}\nglobalThis.Bulletins = Bulletins;`, context);
  const B = context.Bulletins;

  assert.deepEqual(
    { ...B.classifyCouncilClass(classes[0]), levelOrder: undefined },
    { section: "Général", cycle: "1er cycle", level: "6ème", levelOrder: undefined, specialty: "Enseignement général" },
  );
  assert.equal(B.classifyCouncilClass(classes[1]).cycle, "2nd cycle");
  assert.equal(B.classifyCouncilClass(classes[2]).section, "Technique");
  assert.equal(B.classifyCouncilClass(classes[2]).cycle, "1er cycle");
  assert.equal(B.classifyCouncilClass(classes[2]).specialty, "ESF");
  assert.equal(B.classifyCouncilClass(classes[3]).specialty, "IH (COME)");
  assert.equal(B.classifyCouncilClass(classes[4]).cycle, "2nd cycle");
  assert.equal(B.classifyCouncilClass(classes[4]).specialty, "ÉLECTRICITÉ");

  assert.deepEqual(B.filterCouncilClasses(classes, { scope: "section", target: "Technique" }).map((c) => c.id), ["t1", "t4", "t2"]);
  assert.deepEqual(B.filterCouncilClasses(classes, { scope: "cycle", target: "Général|2nd cycle" }).map((c) => c.id), ["g2", "gEmpty"]);
  assert.deepEqual(B.filterCouncilClasses(classes, { scope: "specialty", target: "ESF" }).map((c) => c.id), ["t1"]);
  assert.deepEqual(B.filterCouncilClasses(classes, { scope: "class", target: "g2" }).map((c) => c.id), ["g2"]);
  assert.deepEqual(B.filterCouncilClasses(classes, { scope: "all", year: "2026-2027" }).map((c) => c.id), ["g6", "g2", "t1", "t4", "t2"]);

  assert.deepEqual([12, 13.99, 14, 15.99, 16, 20].map(B.councilDistinctionBand), ["honour", "honour", "encouragement", "encouragement", "congratulations", "congratulations"]);
  assert.equal(B.averageBandIndex(14), 5);
  assert.equal(B.averageBandIndex(15.99), 5);
  assert.equal(B.averageBandIndex(16), 6);
  assert.equal(B.averageBandIndex(20), 6);

  const stats = B.buildCouncilStatistics(classes[0], "Trimestre 1", "Séquence 1", "sequence", "2026-2027");
  assert.equal(stats.enrolled, 7);
  assert.equal(stats.assessed, 7);
  assert.equal(stats.repeaters, 1);
  assert.equal(stats.passed, 4);
  assert.equal(stats.male.enrolled, 4);
  assert.equal(stats.female.enrolled, 3);
  assert.deepEqual(Array.from(stats.bands, (band) => band.total), [1, 1, 1, 1, 1, 1, 1]);
  assert.deepEqual(JSON.parse(JSON.stringify(stats.distinctions)), { honour: 1, encouragement: 1, congratulations: 1 });
  assert.equal(stats.extremes.all.highest.student.id, "s6");
  assert.equal(stats.extremes.all.lowest.student.id, "s0");
  assert.equal(stats.indisciplined[0].student.id, "s0");
  assert.equal(stats.indisciplined[0].attendance.exclusions, 1);
  assert.equal(Number.isFinite(stats.classAverage), true);
  assert.ok(Math.abs(stats.classAverage - (76.96 / 7)) < 1e-10);

  const originalAverage = context.Grades.studentGeneralAverage;
  context.Grades.studentGeneralAverage = (studentId, ...args) => studentId === "s0" ? "4,99" : originalAverage(studentId, ...args);
  const localizedStats = B.buildCouncilStatistics(classes[0], "Trimestre 1", "Séquence 1", "sequence", "2026-2027");
  context.Grades.studentGeneralAverage = originalAverage;
  assert.equal(Number.isFinite(localizedStats.classAverage), true);
  assert.ok(Math.abs(localizedStats.classAverage - (76.96 / 7)) < 1e-10);
  assert.equal(B.buildCouncilStatistics(classes[5], "Trimestre 1", "Séquence 1", "sequence", "2026-2027").classAverage, null);

  const definition = B.buildCouncilPdfDefinition(classes[0], "Trimestre 1", "Séquence 1", "sequence", "2026-2027", "data:image/png;base64,AA==");
  const text = allStrings(definition.content).join(" ");
  assert.match(text, /PROCÈS VERBAL SÉQUENTIEL DU CONSEIL DE CLASSE/);
  assert.match(text, /LE PRÉFET DES ÉTUDES/);
  assert.doesNotMatch(text, /LE CENSEUR|null|undefined/);
  assert.match(text, /10,99 \/ 20/);
  assert.doesNotMatch(text, /NaN\/20|NaN \/ 20|B\.P\.?\s*:\s*B\.P\.?/i);
  assert.deepEqual(Array.from(definition.pageMargins), [26, 18, 26, 18]);
  assert.match(text, /LES SIGNATURES LE PROFESSEUR PRINCIPAL LE PRÉFET DES ÉTUDES LE PRINCIPAL/);
  const indicatorTable = definition.content.find((item) => item.table?.body?.[0]?.[0]?.text === "INDICATEURS");
  assert.equal(indicatorTable.layout.paddingTop(), 1.2, "compact top padding above the signatures");
  assert.equal(indicatorTable.layout.paddingBottom(), 1.2, "compact bottom padding above the signatures");
  const signatureSpacer = definition.content.find((item) => item.columns && item.columns[0]?.text === "\n\n\n\n\n");
  assert.ok(signatureSpacer, "the signature and stamp area reserves five blank lines");

  await B.downloadCouncilPdf({ year: "2026-2027", term: "Trimestre 1", sequence: "Séquence 1", periodType: "sequence", scope: "section", target: "Général" });
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].definition.content.filter((item) => item.pageBreak === "before").length, 1, "one explicit page break between two selected classes");

  const legacySpanishClass = { id: 33, name: "3ème Esp", level: "3ème", year: "2025-2026", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] };
  data.classes.push(legacySpanishClass);
  const spanishAverages = [8, 9.28, 11, 15];
  data.students.push(...Array.from({ length: 16 }, (_, index) => ({
    id: `s-3esp-${index % 4}`, classId: 33, year: "2026-2027", firstName: `Esp${index + 1}`, lastName: "Conseil",
    gender: index % 2 ? "F" : "M", status: index < 12 ? "inactif-import" : "actif",
    classHistory: [{ year: "2026-2027", classId: "33", className: "3ème Esp" }],
  })));
  data.grades.push(...spanishAverages.map((value, index) => ({
    id: `grade-3esp-${index}`, studentId: `s-3esp-${index}`, classId: 33, subjectId: "math",
    term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value, max: 20,
  })));
  assert.deepEqual(JSON.parse(JSON.stringify(B.classifyCouncilClass(legacySpanishClass))), { section: "Général", cycle: "1er cycle", level: "3ème", specialty: "Enseignement général" });
  assert.deepEqual(B.eligibleCouncilClasses([legacySpanishClass], "2026-2027").map((item) => item.id), [33], "3ème Esp remains eligible despite stale class year and ID type");
  assert.deepEqual(B.filterCouncilClasses([legacySpanishClass], { year: "2026-2027", scope: "cycle", target: "Général|1er cycle" }).map((item) => item.id), [33], "3ème Esp is listed in its cycle");
  assert.deepEqual(B.filterCouncilClasses([legacySpanishClass], { year: "2026-2027", scope: "class", target: "33" }).map((item) => item.id), [33], "3ème Esp is listed by its class ID");
  assert.equal(B.councilStudentsForClass(legacySpanishClass, "2026-2027").length, 16, "the selector and PDF expose all 16 bulletin rows");

  await B.downloadCouncilPdf({ year: "2026-2027", term: "Trimestre 1", sequence: "Séquence 1", periodType: "sequence", scope: "all" });
  const globalPdf = downloads.at(-1).definition;
  assert.match(allStrings(globalPdf.content).join(" "), /3ème Esp/, "the global PDF contains the 3ème Esp page");
  assert.equal(globalPdf.content.filter((item) => item.pageBreak === "before").length, 3, "one explicit page break per additional eligible class");
  await B.downloadCouncilPdf({ year: "2026-2027", term: "Trimestre 1", sequence: "Séquence 1", periodType: "sequence", scope: "cycle", target: "Général|1er cycle" });
  assert.match(allStrings(downloads.at(-1).definition.content).join(" "), /3ème Esp/, "the cycle PDF contains the 3ème Esp page");

  const spanishStats = B.buildCouncilStatistics(legacySpanishClass, "Trimestre 1", "Séquence 1", "sequence", "2026-2027");
  const spanishBulletinRanking = context.Grades.classRanking(33, "Trimestre 1", "Séquence 1");
  assert.equal(spanishStats.enrolled, 16, "3ème Esp keeps every bulletin row in its enrolment");
  assert.equal(spanishStats.assessed, 16, "3ème Esp consolidates all 16 bulletin averages");
  assert.equal(spanishStats.assessed, spanishBulletinRanking.length, "PV and bulletin use the same assessed population");
  assert.equal(spanishStats.passed, 8);
  assert.equal(spanishStats.passRate, 50);
  assert.ok(Math.abs(spanishStats.classAverage - 10.82) < 1e-10);
  assert.equal(spanishStats.extremes.all.highest.average, 15);
  assert.equal(spanishStats.extremes.all.lowest.average, 8);
  assert.deepEqual(Array.from(spanishStats.bands, (band) => band.total), [0, 0, 8, 4, 0, 4, 0]);
  assert.ok(Math.abs(spanishStats.bands.reduce((sum, band) => sum + band.percentage, 0) - 100) < 1e-10);

  await B.downloadCouncilPdf({ year: "2026-2027", term: "Trimestre 1", sequence: "Séquence 1", periodType: "sequence", scope: "all" });
  const globalClasses = B.filterCouncilClasses(B.eligibleCouncilClasses(data.classes, "2026-2027"), { year: "2026-2027", scope: "all" });
  globalClasses.forEach((classItem) => {
    const classStats = B.buildCouncilStatistics(classItem, "Trimestre 1", "Séquence 1", "sequence", "2026-2027");
    assert.equal(classStats.bands.reduce((sum, band) => sum + band.total, 0), classStats.assessed, `${classItem.name}: bands cover assessed students`);
    assert.equal(classStats.passRate, classStats.assessed ? classStats.passed * 100 / classStats.assessed : 0, `${classItem.name}: pass rate is coherent`);
    if (classStats.assessed) {
      assert.equal(classStats.enrolled >= classStats.assessed, true, `${classItem.name}: enrolment is not truncated`);
      assert.ok(Math.abs(classStats.classAverage - classStats.ranking.reduce((sum, entry) => sum + entry.average, 0) / classStats.assessed) < 1e-10, `${classItem.name}: class average matches ranking`);
      assert.equal(classStats.extremes.all.highest.average, classStats.ranking[0].average, `${classItem.name}: highest average matches ranking`);
      assert.equal(classStats.extremes.all.lowest.average, classStats.ranking.at(-1).average, `${classItem.name}: lowest average matches ranking`);
    }
  });
  console.log("Class council classification, statistics, thresholds and PDF generation: OK");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
