const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const data = {
  settings: { bulletin: { logo: "assets/logo-etablissement.jpg" }, schoolName: "FONDATION SCOLAIRE IRENE PATRINI RENATO", currentYear: "2026-2027" },
  classes: [{ id: "form1", name: "Form 1", subjectTeachers: ["english", "literature", "french", "citizenship", "home-economics", "geography", "history", "math", "biology", "ict", "physics", "chemistry", "manual", "sports"].map((subjectId) => ({ subjectId })) }],
  subjects: [
    { id: "biology", name: "Biology" }, { id: "chemistry", name: "Chemistry" },
    { id: "citizenship", name: "Citizenship" }, { id: "english", name: "English Language" },
    { id: "literature", name: "English Literature" }, { id: "french", name: "French" },
    { id: "geography", name: "Geography" }, { id: "history", name: "History" },
    { id: "home-economics", name: "Home Economics" }, { id: "ict", name: "ICT / Computer Science" },
    { id: "manual", name: "Manual Labor" }, { id: "math", name: "Mathematics" },
    { id: "physics", name: "Physics" }, { id: "sports", name: "SPORTS-PES" },
  ],
  students: [
    { id: "target", classId: "form1", firstName: "Test", lastName: "Eleve", photo: "data:image/png;base64,c3R1ZGVudC1waG90bw==" },
    { id: "second", classId: "form1", firstName: "Second", lastName: "Eleve", photo: "data:image/png;base64,c2Vjb25kLXN0dWRlbnQtcGhvdG8=" },
    { id: "third", classId: "form1", firstName: "Third", lastName: "Eleve" },
  ],
  teachers: [],
  grades: [],
};

for (const [studentId, marks] of Object.entries({
  target: { math: 18, biology: 4 }, second: { math: 12, biology: 15 }, third: { math: 6, biology: 8 },
})) {
  for (const [subjectId, value] of Object.entries(marks)) {
    data.grades.push({ studentId, subjectId, term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value, max: 20 });
  }
}
data.grades.push(
  { studentId: "target", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 2", type: "Évaluation harmonisée", value: 10, max: 20 },
  { studentId: "second", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 2", type: "Évaluation harmonisée", value: 20, max: 20 },
  { studentId: "third", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 2", type: "Évaluation harmonisée", value: 8, max: 20 },
);

const listeners = new Map();
const controls = new Map();
for (const selector of ["#bClass", "#bTerm", "#bSequence", "#bStudent", "#btnGenerate", "#btnDownloadSequence", "#btnDownloadTerm", "#btnDownloadSequenceAll"]) {
  controls.set(selector, { value: selector === "#bClass" ? "form1" : selector === "#bTerm" ? "Trimestre 1" : selector === "#bSequence" ? "Séquence 1" : "target", addEventListener: (event, callback) => listeners.set(`${selector}:${event}`, callback) });
}
const preview = { innerHTML: "" };
const container = { innerHTML: "", querySelector: (selector) => controls.get(selector) || { addEventListener: () => {} } };
const definitions = [];
const studentPhotoCropCalls = [];
let scopedStudentIds = null;
const pdfText = (definition) => definition.content.flatMap((item) => item.text ? [item.text] : item.table?.body?.flatMap((row) => row.flatMap((cell) => typeof cell === "string" ? [cell] : [cell.text, ...(cell.stack || []).map((entry) => entry.text)].filter((value) => typeof value === "string"))) || []).join(" ");
class TestImage {
  naturalWidth = 100;
  naturalHeight = 100;
  set src(value) { this.source = value; this.onload(); }
}
function testCanvas() {
  let studentPhotoSource = "";
  return {
    width: 0,
    height: 0,
    getContext: () => ({
      drawImage(...args) {
        if (args[0] instanceof TestImage && args.length === 9) {
          studentPhotoCropCalls.push(args);
          studentPhotoSource = args[0].source;
        }
      },
      getImageData: (_x, _y, width, height) => {
        const data = new Uint8ClampedArray(width * height * 4);
        for (let offset = 0; offset < data.length; offset += 4) data.set([255, 255, 255, 255], offset);
        for (let y = 15; y < 85; y++) {
          for (let x = 20; x < 80; x++) data.set([0, 99, 180, 255], (y * width + x) * 4);
        }
        return { data, width, height };
      },
    }),
    toDataURL: () => studentPhotoSource === "data:image/png;base64,c3R1ZGVudC1waG90bw=="
      ? "data:image/png;base64,cropped-school-logo"
      : studentPhotoSource || "data:image/png;base64,cropped-school-logo",
  };
}
const context = {
  Storage: {
    db: () => data,
    all: (name) => data[name] || [],
    get: (name, id) => (data[name] || []).find((item) => item.id === id) || null,
    subjectCoefficient: (classId, subjectId) => data.classes.find((item) => item.id === classId)?.subjectTeachers?.find((assignment) => assignment.subjectId === subjectId)?.coefficient ?? data.subjects.find((subject) => subject.id === subjectId)?.coefficient ?? 1,
    logAction: async () => {},
  },
  Auth: { scopedStudentIds: () => scopedStudentIds },
  Permissions: { canEdit: () => true },
  Utils: {
    compareFrenchNames: (left, right) => String(left).localeCompare(String(right)),
    comparePeople: () => 0,
    escapeHtml: (value) => String(value ?? ""),
    withButtonLoading: (button, label, callback) => callback(),
    downloadPdfMake: async (definition) => definitions.push(definition),
    toast: () => {},
    formatDate: () => "01/01/2010",
    safeImageSrc: (value, fallback = "") => typeof value === "string" && /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value) ? value : fallback,
  },
  pdfMake: { createPdf: () => {} },
  Students: { placeholderPhoto: () => "data:image/svg+xml,%3Csvg%3E%3C/svg%3E" },
  Image: TestImage,
  document: { createElement: (tag) => tag === "canvas" ? testCanvas() : null, getElementById: (id) => id === "bulletinArea" ? preview : null },
};

async function main() {
  vm.createContext(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/grades.js"), "utf8")}\nglobalThis.Grades = Grades;`, context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/bulletins.js"), "utf8")}\nglobalThis.Bulletins = Bulletins;`, context);
  context.Bulletins.render(container);
  await listeners.get("#btnGenerate:click")({ currentTarget: controls.get("#btnGenerate") });
  await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
  await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });

  const expectedGroups = [
    "TOTAL OF LANGUAGES AND LECTURE",
    "TOTAL OF HUMAN AND SOCIAL SCIENCES",
    "TOTAL OF SCIENCES AND TECHNOLOGY",
    "TOTAL OF OTHER SUBJECTS",
  ];
  const expectedSubjects = [
    "English Language", "English Literature", "French",
    "Citizenship", "Home Economics", "Geography", "History",
    "Mathematics", "Biology", "ICT / Computer Science", "Physics", "Chemistry",
    "Manual Labor", "SPORTS-PES",
  ];
  const forbiddenFrenchLabels = /Moyenne|Rang de l'eleve|NOMS ET PRENOMS|MATRICULE|PROFESSEUR|EFFECTIF|BULLETIN DE NOTES|Séquence|Trimestre|VISA DU|Le bulletin/i;
  assert.ok(preview.innerHTML.includes("RÉPUBLIQUE DU CAMEROUN"));
  assert.ok(preview.innerHTML.includes("REPUBLIC OF CAMEROON"));
  assert.ok(preview.innerHTML.includes("STUDENT REPORT"));
  assert.ok(preview.innerHTML.includes("bulletin-student-photo"));
  assert.ok(preview.innerHTML.includes("data:image/png;base64,c3R1ZGVudC1waG90bw=="));
  assert.ok(studentPhotoCropCalls.some((args) => args[7] === 300 && args[8] === 400));
  assert.ok(preview.innerHTML.includes("IRENE PATRINI RENATO FOUNDATION SCHOOL"));
  for (const text of expectedGroups) assert.ok(preview.innerHTML.includes(text));
  assert.ok(preview.innerHTML.indexOf(expectedGroups[0]) < preview.innerHTML.indexOf(expectedGroups[1]));
  assert.ok(preview.innerHTML.indexOf(expectedGroups[1]) < preview.innerHTML.indexOf(expectedGroups[2]));
  assert.ok(preview.innerHTML.indexOf(expectedGroups[2]) < preview.innerHTML.indexOf(expectedGroups[3]));
  assert.ok(!forbiddenFrenchLabels.test(preview.innerHTML));

  assert.equal(definitions.length, 2);
  for (const [definitionIndex, definition] of definitions.entries()) {
    const headerColumns = definition.content[0].table.body[0];
    assert.equal(headerColumns.length, 3);
    const frenchHeader = headerColumns[0].stack.map((line) => line.text).join(" ");
    const englishHeader = headerColumns[2].stack.map((line) => line.text).join(" ");
    assert.equal(headerColumns[1].image, "establishmentLogo");
    assert.equal(definition.images.establishmentLogo, "data:image/png;base64,cropped-school-logo");
    assert.match(frenchHeader, /REPUBLIQUE DU CAMEROUN/);
    assert.match(englishHeader, /REPUBLIC OF CAMER\x4f{2}N/);
    assert.match(frenchHeader, /FONDATION SCOLAIRE IRENE PATRINI RENATO/);
    assert.match(englishHeader, /IRENE PATRINI RENATO FOUNDATION SCHOOL/);
    const identityTableItem = definition.content.find((item) => item.table?.body?.[0]?.[0]?.text === "STUDENT NAME");
    const identityTable = identityTableItem.table.body;
    assert.equal(identityTable[0][4].image, "studentPhoto");
    assert.equal(identityTable[0][4].rowSpan, 4);
    assert.equal(identityTable[0][4].width, 76);
    assert.equal(identityTable[0][4].height, 304 / 3);
    assert.deepEqual(Array.from(identityTable[0][4].margin), [0, 0, 0, 0]);
    assert.equal(identityTableItem.layout.paddingLeft(), 0);
    assert.equal(identityTableItem.layout.paddingRight(), 0);
    assert.equal(identityTableItem.layout.paddingTop(), 0);
    assert.equal(identityTableItem.layout.paddingBottom(), 0);
    assert.deepEqual(Array.from(definition.styles.labelCell.margin), [2, 2, 2, 2]);
    assert.deepEqual(Array.from(definition.styles.valueCell.margin), [2, 2, 2, 2]);
    assert.equal(definition.images.studentPhoto, "data:image/png;base64,cropped-school-logo");
    const table = definition.content.find((item) => ["Subject", "Matière"].includes(item.table?.body?.[0]?.[0]?.text)).table.body;
    assert.ok(table[0].every((cell) => cell.fillColor === "#4abdec" && cell.color === "#000000"));
    const subjectRows = table.filter((row) => expectedSubjects.includes(row[0]?.text));
    assert.deepEqual(JSON.parse(JSON.stringify(subjectRows.map((row) => row[0].text))), expectedSubjects);
    assert.equal(table.find((row) => row[0]?.text === "Biology")[7], "3rd");
    const mathematicsRow = table.find((row) => row[0]?.text === "Mathematics");
    assert.equal(mathematicsRow[7], definitionIndex === 0 ? "1st" : "2nd");
    if (definitionIndex === 0) {
      assert.equal(table[0][2].text, "Harmonized assessment");
    } else {
      assert.equal(table[0][2].text, "Sequence 1 /20");
      assert.equal(table[0][3].text, "Sequence 2 /20");
      assert.equal(table[0][4].text, "Term average /20");
      assert.equal(mathematicsRow[2], "18.00");
      assert.equal(mathematicsRow[3], "10.00");
      assert.equal(mathematicsRow[4], "14.00");
      assert.equal(table.find((row) => row[0]?.text === "Biology")[2], "4.00");
      assert.equal(table.find((row) => row[0]?.text === "Biology")[3], "-");
      assert.equal(table.find((row) => row[0]?.text === "Biology")[4], "4.00");
    }
    const groupLabels = Array.from(table, (row) => row[0]?.text).filter((text) => typeof text === "string" && text.startsWith("TOTAL OF"));
    assert.deepEqual(groupLabels, expectedGroups);
    const categoryRows = table.filter((row) => row[0]?.text?.startsWith("TOTAL OF"));
    assert.ok(categoryRows.every((row) => row.every((cell) => cell.fillColor === "#4abdec" && cell.color === "#000000")));
    assert.equal(definition.styles.labelCell.fillColor, "#ffffff");
    assert.equal(definition.styles.labelCell.color, "#000000");
    assert.equal(definition.styles.valueCell.fillColor, "#ffffff");
    assert.ok(identityTable.flat().every((cell) => definition.styles[cell.style]?.fillColor !== "#4abdec"));
    const bulletinText = definition.content.flatMap((item) => item.text ? [item.text] : item.table?.body?.flatMap((row) => row.flatMap((cell) => [cell.text, ...(cell.stack || []).map((entry) => entry.text)].filter((value) => typeof value === "string"))) || [] ).join(" ");
    assert.ok(!forbiddenFrenchLabels.test(bulletinText));
  }

  await listeners.get("#btnDownloadSequenceAll:click")({ currentTarget: controls.get("#btnDownloadSequenceAll") });
  const classDefinition = definitions.at(-1);
  const classIdentityTables = classDefinition.content
    .filter((item) => item.table?.body?.[0]?.[0]?.text === "STUDENT NAME")
    .map((item) => item.table.body);
  assert.equal(classIdentityTables.length, 3, "one identity table per student bulletin");
  const classPhotoCells = classIdentityTables.map((table) => table[0][4]);
  assert.equal(classPhotoCells[0].image, "studentPhoto1");
  assert.equal(classPhotoCells[1].image, "studentPhoto2");
  assert.notEqual(classPhotoCells[0].image, classPhotoCells[1].image, "PDFMake photo keys are student-specific");
  assert.equal(classDefinition.images.studentPhoto1, "data:image/png;base64,cropped-school-logo");
  assert.equal(classDefinition.images.studentPhoto2, "data:image/png;base64,c2Vjb25kLXN0dWRlbnQtcGhvdG8=");
  assert.ok(classPhotoCells[2].svg, "student without a photo keeps only the placeholder");
  assert.equal(classPhotoCells[2].image, undefined, "student without a photo has no image reference");

  const firstTermSummary = definitions[1].content[5].table.body;
  assert.deepEqual(JSON.parse(JSON.stringify(firstTermSummary[2].slice(2, 5))), ["-", "-", "-"]);
  assert.deepEqual(JSON.parse(JSON.stringify(firstTermSummary[3].slice(2, 5))), ["-", "-", "-"]);
  assert.equal(firstTermSummary[1][8], "No");
  assert.equal(firstTermSummary[2][8], "No");
  assert.equal(firstTermSummary[3][8], "No");

  for (const formNumber of [2, 3, 4]) {
    const classId = `form${formNumber}`;
    const student = { id: `student-${classId}`, classId, firstName: "Test", lastName: classId };
    data.classes.push({ id: classId, name: `Form ${formNumber}`, subjectTeachers: data.classes[0].subjectTeachers });
    data.students.push(student);
    controls.get("#bClass").value = classId;
    controls.get("#bStudent").value = student.id;
    await listeners.get("#btnGenerate:click")({ currentTarget: controls.get("#btnGenerate") });
    await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
    await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
    assert.ok(preview.innerHTML.includes("STUDENT REPORT"), `${classId}: English report title`);
    assert.ok(preview.innerHTML.includes("Student average"), `${classId}: English summary`);
    assert.ok(preview.innerHTML.includes("data:image/svg+xml"), `${classId}: preview avatar fallback`);
    const definition = definitions.at(-1);
    assert.equal(definition.content.find((item) => item.table?.body?.[0]?.[0]?.text === "Subject").table.body[0][0].text, "Subject");
    assert.ok(pdfText(definition).includes("Student average"), `${classId}: English PDF summary`);
    const identityTable = definition.content.find((item) => item.table?.body?.[0]?.[0]?.text === "STUDENT NAME").table.body;
    assert.ok(identityTable[0][4].svg, `${classId}: avatar fallback when photo is missing`);
    assert.equal(identityTable[0][4].rowSpan, 4);
    if (formNumber === 2) {
      const table = definition.content.find((item) => item.table?.body?.[0]?.[0]?.text === "Subject").table.body;
      const humanRows = table.filter((row) => ["Citizenship", "Home Economics", "Geography", "History"].includes(row[0]?.text));
      assert.ok(humanRows.some((row) => row[0].text === "Home Economics"), "Form 2: Home Economics is present");
      const manualRow = table.find((row) => row[0]?.text === "Manual Labor");
      const sportsRow = table.find((row) => row[0]?.text === "SPORTS-PES");
      assert.ok(manualRow && sportsRow, "Form 2: other subjects remain in other subjects");
      const categoryRows = table.filter((row) => typeof row[0]?.text === "string" && row[0].text.startsWith("TOTAL OF"));
      assert.ok(categoryRows.some((row) => row[0].text === "TOTAL OF HUMAN AND SOCIAL SCIENCES"), "Form 2: human/social category");
    }
  }

  const middleSubjects = [
    ["ms-english", "Anglais"], ["ms-spelling", "Correction orthographique"],
    ["ms-writing", "Expression écrite"], ["ms-text", "Étude de texte"],
    ["ms-speaking", "Expression orale"], ["ms-history", "Histoire"],
    ["ms-geography", "Géographie"], ["ms-ecm", "ECM"],
    ["ms-math", "Mathématiques"], ["ms-svt", "SVT"], ["ms-computing", "Informatique"],
    ["ms-pe", "EPS"], ["ms-manual", "Travail manuel"],
    ["ms-spanish", "Espagnol"], ["ms-german", "Allemand"],
  ].map(([id, name]) => ({ id, name }));
  data.subjects.push(...middleSubjects);

  const middleClasses = [
    { id: "class-6e", name: "6ème", language: null },
    { id: "class-5e", name: "5ème", language: null },
    { id: "class-4e-all", name: "4ème All", language: "Allemand" },
    { id: "class-4e-esp", name: "4ème Esp", language: "Espagnol" },
    { id: "class-3e-all", name: "3ème All", language: "Allemand" },
    { id: "class-3e-esp", name: "3ème Esp", language: "Espagnol" },
  ];
  const expectedMiddleGroups = [
    "TOTAL LITTERATURE ET CULTURE GENERALE",
    "TOTAL SCIENCE UNIVERSELLE",
    "TOTAL ENSEIGNEMENT DIVERS",
  ];
  for (const classCase of middleClasses) {
    const assignedSubjects = middleSubjects.filter((subject) => !["Espagnol", "Allemand"].includes(subject.name) || subject.name === classCase.language);
    data.classes.push({ id: classCase.id, name: classCase.name, subjectTeachers: assignedSubjects.map((subject) => ({ subjectId: subject.id })) });
    const student = { id: `student-${classCase.id}`, classId: classCase.id, firstName: "Test", lastName: classCase.name };
    data.students.push(student);
    controls.get("#bClass").value = classCase.id;
    controls.get("#bStudent").value = student.id;

    await listeners.get("#btnGenerate:click")({ currentTarget: controls.get("#btnGenerate") });
    await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
    await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
    assert.ok(expectedMiddleGroups.every((label) => preview.innerHTML.includes(label)), `${classCase.name}: preview categories`);
    assert.ok(preview.innerHTML.includes("BULLETIN DE NOTES"), `${classCase.name}: French report title`);
    assert.ok(preview.innerHTML.includes("Moyenne de l&#39;élève") || preview.innerHTML.includes("Moyenne de l'élève"), `${classCase.name}: French summary`);
    assert.ok(!preview.innerHTML.includes("Student report"), `${classCase.name}: no English report title`);
    assert.equal(preview.innerHTML.includes("Espagnol"), classCase.language === "Espagnol", `${classCase.name}: Spanish assignment`);
    assert.equal(preview.innerHTML.includes("Allemand"), classCase.language === "Allemand", `${classCase.name}: German assignment`);

    const definition = definitions.at(-1);
    const middlePdfText = pdfText(definition);
    assert.ok(middlePdfText.includes("MATRICULE"), `${classCase.name}: French identity labels`);
    assert.ok(middlePdfText.includes("Moyenne de l'élève"), `${classCase.name}: French PDF summary`);
    assert.ok(middlePdfText.includes("BULLETIN DE NOTES"), `${classCase.name}: French PDF title`);
    assert.ok(!middlePdfText.includes("Student average"), `${classCase.name}: no English PDF summary`);
    assert.ok(!middlePdfText.includes("Class rank"), `${classCase.name}: no English PDF rank label`);
    const identityTable = definition.content.find((item) => ["STUDENT NAME", "NOM ET PRENOM"].includes(item.table?.body?.[0]?.[0]?.text)).table.body;
    assert.ok(identityTable[0][4].svg, `${classCase.name}: avatar fallback when photo is missing`);
    const frenchHeaderColumns = definition.content[0].table.body[0];
    assert.match(frenchHeaderColumns[0].stack.map((line) => line.text).join(" "), /REPUBLIQUE DU CAMEROUN/);
    assert.match(frenchHeaderColumns[2].stack.map((line) => line.text).join(" "), /REPUBLIC OF CAMER\x4f{2}N/);
    const table = definition.content.find((item) => ["Subject", "Matière"].includes(item.table?.body?.[0]?.[0]?.text)).table.body;
    assert.equal(table[0][0].text, "Matière", `${classCase.name}: French PDF table header`);
    assert.ok(table[0].some((cell) => cell.text === "Moyenne trimestrielle /20"), `${classCase.name}: French quarterly average column`);
    const actualByGroup = Object.fromEntries(expectedMiddleGroups.map((label) => [label, []]));
    let activeGroupIndex = 0;
    for (const row of table.slice(1)) {
      const label = row[0]?.text;
      if (expectedMiddleGroups.includes(label)) {
        activeGroupIndex++;
      } else if (middleSubjects.some((subject) => subject.name === label)) {
        actualByGroup[expectedMiddleGroups[activeGroupIndex]].push(label);
      }
    }
    assert.deepEqual(JSON.parse(JSON.stringify(actualByGroup)), {
      [expectedMiddleGroups[0]]: ["Anglais", ...(classCase.language ? [classCase.language] : []), "Correction orthographique", "Expression écrite", "Étude de texte", "Expression orale", "Histoire", "Géographie", "ECM"],
      [expectedMiddleGroups[1]]: ["Mathématiques", "SVT", "Informatique"],
      [expectedMiddleGroups[2]]: ["EPS", "Travail manuel"],
    }, `${classCase.name}: subject categories`);
  }

  const secondSubjects = [
    ["2nd-english", "Anglais"], ["2nd-literature", "Littérature"],
    ["2nd-french", "Langue française"], ["2nd-spanish", "Espagnol"],
    ["2nd-german", "Allemand"], ["2nd-history", "Histoire"],
    ["2nd-geography", "Géographie"], ["2nd-ecm", "ECM"],
    ["2nd-math", "Mathématiques"], ["2nd-svt", "SVT"],
    ["2nd-computing", "Informatique"], ["2nd-pe", "EPS"],
    ["2nd-manual", "Travail manuel"],
  ].map(([id, name]) => ({ id, name }));
  data.subjects.push(...secondSubjects);

  const secondClasses = [
    { id: "class-2nd-a-esp", name: "2nde A Esp", language: "Espagnol" },
    { id: "class-2nd-a-all", name: "2nde A All", language: "Allemand" },
  ];
  for (const classCase of secondClasses) {
    const assignedSubjects = secondSubjects.filter((subject) => !["Espagnol", "Allemand"].includes(subject.name) || subject.name === classCase.language);
    data.classes.push({ id: classCase.id, name: classCase.name, subjectTeachers: assignedSubjects.map((subject) => ({ subjectId: subject.id })) });
    const student = { id: `student-${classCase.id}`, classId: classCase.id, firstName: "Test", lastName: classCase.name };
    data.students.push(student);
    controls.get("#bClass").value = classCase.id;
    controls.get("#bStudent").value = student.id;

    await listeners.get("#btnGenerate:click")({ currentTarget: controls.get("#btnGenerate") });
    await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
    await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });

    assert.ok(expectedMiddleGroups.every((label) => preview.innerHTML.includes(label)), `${classCase.name}: preview categories`);
    assert.equal(preview.innerHTML.includes("Espagnol"), classCase.language === "Espagnol", `${classCase.name}: Spanish assignment`);
    assert.equal(preview.innerHTML.includes("Allemand"), classCase.language === "Allemand", `${classCase.name}: German assignment`);

    const definition = definitions.at(-1);
    const table = definition.content.find((item) => item.table?.body?.[0]?.[0]?.text === "Matière").table.body;
    const actualByGroup = Object.fromEntries(expectedMiddleGroups.map((label) => [label, []]));
    let activeGroupIndex = 0;
    for (const row of table.slice(1)) {
      const label = row[0]?.text;
      if (expectedMiddleGroups.includes(label)) activeGroupIndex++;
      else if (secondSubjects.some((subject) => subject.name === label)) actualByGroup[expectedMiddleGroups[activeGroupIndex]].push(label);
    }
    assert.deepEqual(JSON.parse(JSON.stringify(actualByGroup)), {
      [expectedMiddleGroups[0]]: ["Anglais", "Littérature", "Langue française", classCase.language, "Histoire", "Géographie", "ECM"],
      [expectedMiddleGroups[1]]: ["Mathématiques", "SVT", "Informatique"],
      [expectedMiddleGroups[2]]: ["EPS", "Travail manuel"],
    }, `${classCase.name}: subject categories`);
  }

  data.grades.push(
    { studentId: "target", subjectId: "math", term: "Trimestre 2", sequence: "Séquence 3", type: "Évaluation harmonisée", value: 12, max: 20 },
    { studentId: "target", subjectId: "math", term: "Trimestre 2", sequence: "Séquence 4", type: "Évaluation harmonisée", value: 16, max: 20 },
    { studentId: "target", subjectId: "math", term: "Trimestre 3", sequence: "Séquence 5", type: "Évaluation harmonisée", value: 8, max: 20 },
  );
  controls.get("#bClass").value = "form1";
  controls.get("#bStudent").value = "target";
  controls.get("#bTerm").value = "Trimestre 2";
  await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
  let termTable = definitions.at(-1).content.find((item) => item.table?.body?.[0]?.[0]?.text === "Subject").table.body;
  assert.deepEqual(JSON.parse(JSON.stringify(termTable[0].slice(2, 5).map((cell) => cell.text))), ["Sequence 3 /20", "Sequence 4 /20", "Term average /20"]);
  let termMath = termTable.find((row) => row[0]?.text === "Mathematics");
  assert.deepEqual(JSON.parse(JSON.stringify(termMath.slice(2, 5))), ["12.00", "16.00", "14.00"]);
  let summary = definitions.at(-1).content[5].table.body;
  assert.deepEqual(JSON.parse(JSON.stringify(summary[2].slice(2, 5))), ["1", "2", "9.00"]);
  assert.deepEqual(JSON.parse(JSON.stringify(summary[3].slice(2, 5))), ["-", "-", "-"]);
  assert.equal(summary[1][8], "Yes");
  assert.equal(summary[2][8], "Yes");
  assert.equal(summary[3][8], "No");

  controls.get("#bTerm").value = "Trimestre 3";
  await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
  termTable = definitions.at(-1).content.find((item) => item.table?.body?.[0]?.[0]?.text === "Subject").table.body;
  assert.deepEqual(JSON.parse(JSON.stringify(termTable[0].slice(2, 4).map((cell) => cell.text))), ["Sequence 5 /20", "Term average /20"]);
  termMath = termTable.find((row) => row[0]?.text === "Mathematics");
  assert.deepEqual(JSON.parse(JSON.stringify(termMath.slice(2, 4))), ["8.00", "8.00"]);

  summary = definitions.at(-1).content[5].table.body;
  assert.deepEqual(Array.from(summary[0], (cell) => cell.colSpan).filter(Boolean), [2, 3, 2, 2, 2]);
  assert.equal(summary[1][1], "8.00 / 20");
  assert.equal(summary[2][2], "1");
  assert.equal(summary[2][4], "9.00");
  assert.equal(summary[3][2], "2");
  assert.equal(summary[3][4], "14.00");
  assert.equal(summary[3][1], "8.00 / 20.00");
  assert.equal(summary[4][1], "1.0");
  assert.equal(summary[1][8], "No");
  assert.equal(summary[2][8], "No");
  assert.equal(summary[3][8], "No");
  assert.equal(summary[1][10], "-");
  assert.equal(definitions.at(-1).content[6].table.body[0][0].text, "Dorénavant, consultez les bulletins de notes de vos enfants sur l'application ScolaGest");
  assert.equal(definitions.at(-1).content[7].table.widths.length, 3);
  assert.equal(definitions.at(-1).content[7].table.body[1][1].stack[0].text, "AVERAGE OBTAINED IN 0/1 SUBJECT(S)");
  assert.ok(definitions.at(-1).content.slice(3, 10).every((item) => item.fontSize >= 6), "bulletin body and footer remain readable");

  scopedStudentIds = ["target"];
  await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
  const scopedSummary = definitions.at(-1).content[5].table.body;
  assert.equal(scopedSummary[2][1], "-");
  assert.equal(scopedSummary[2][3], "-");
  assert.equal(scopedSummary[2][4], "9.00");
  assert.ok(scopedSummary.slice(1).every((row) => row[6] === "-"));
  scopedStudentIds = null;

  const stressSubjects = [...middleSubjects, secondSubjects[1]];
  data.classes.push({ id: "stress", name: "4ème Esp", subjectTeachers: stressSubjects.map((subject) => ({ subjectId: subject.id })) });
  data.students.push({ id: "stress-student", classId: "stress", firstName: "Test", lastName: "Eleve" });
  data.grades.push(...stressSubjects.map((subject) => ({ studentId: "stress-student", subjectId: subject.id, term: "Trimestre 3", sequence: "Séquence 5", type: "Évaluation harmonisée", value: 8, max: 20 })));
  controls.get("#bClass").value = "stress";
  controls.get("#bStudent").value = "stress-student";
  await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
  assert.equal(definitions.at(-1).content[7].table.body[1][1].stack[0].text, "A LA MOYENNE DANS 0/16 MATIERE(S)");
  assert.ok(definitions.at(-1).content[7].table.body[1][1].stack[1].text.includes("Correction orthographique"));

  const missingSubjects = [
    { id: "missing-harmonized", name: "Mathematics Missing", coefficient: 2 },
    { id: "missing-weekly", name: "Biology Missing", coefficient: 3 },
    { id: "missing-all", name: "Chemistry Missing", coefficient: 9 },
  ];
  data.subjects.push(...missingSubjects);
  data.classes.push({ id: "missing-class", name: "Form 1 Missing", subjectTeachers: missingSubjects.map((subject) => ({ subjectId: subject.id })) });
  data.students.push({ id: "missing-student", classId: "missing-class", firstName: "Missing", lastName: "Notes" });
  data.grades.push(
    { studentId: "missing-student", subjectId: "missing-harmonized", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value: 12, max: 20 },
    { studentId: "missing-student", subjectId: "missing-harmonized", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation hebdomadaire", value: "", max: 20 },
    { studentId: "missing-student", subjectId: "missing-weekly", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation hebdomadaire", value: 18, max: 20 },
    { studentId: "missing-student", subjectId: "missing-all", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value: null, max: 20 },
  );
  controls.get("#bClass").value = "missing-class";
  controls.get("#bStudent").value = "missing-student";
  controls.get("#bTerm").value = "Trimestre 1";
  controls.get("#bSequence").value = "Séquence 1";

  await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
  let missingTable = definitions.at(-1).content.find((item) => item.table?.body?.[0]?.[0]?.text === "Subject").table.body;
  let harmonizedRow = missingTable.find((row) => row[0]?.text === "Mathematics Missing");
  let weeklyRow = missingTable.find((row) => row[0]?.text === "Biology Missing");
  let absentRow = missingTable.find((row) => row[0]?.text === "Chemistry Missing");
  assert.deepEqual(JSON.parse(JSON.stringify(harmonizedRow.slice(2, 5))), ["12.00", "-", "12.00"]);
  assert.deepEqual(JSON.parse(JSON.stringify(weeklyRow.slice(2, 5))), ["-", "18.00", "18.00"]);
  assert.deepEqual(JSON.parse(JSON.stringify(absentRow.slice(2, 5))), ["-", "-", "-"]);
  assert.equal(absentRow[6], "-", "la matière absente n’a ni points pondérés ni zéro");
  let missingGroup = missingTable.find((row) => row[0]?.text === "TOTAL OF OTHER SUBJECTS");
  assert.equal(missingGroup[5].text, "5.0", "le coefficient de la matière absente est exclu du groupe");
  assert.equal(missingGroup[6].text, "78.00");
  assert.equal(missingGroup[9].text, "15.60 / 20");
  let missingSummary = definitions.at(-1).content[5].table.body;
  assert.equal(missingSummary[1][1], "15.60 / 20");
  assert.equal(missingSummary[3][1], "78.00 / 100.00");
  assert.equal(missingSummary[4][1], "5.0");

  await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
  missingTable = definitions.at(-1).content.find((item) => item.table?.body?.[0]?.[0]?.text === "Subject").table.body;
  harmonizedRow = missingTable.find((row) => row[0]?.text === "Mathematics Missing");
  weeklyRow = missingTable.find((row) => row[0]?.text === "Biology Missing");
  absentRow = missingTable.find((row) => row[0]?.text === "Chemistry Missing");
  assert.deepEqual(JSON.parse(JSON.stringify(harmonizedRow.slice(2, 5))), ["12.00", "-", "12.00"]);
  assert.deepEqual(JSON.parse(JSON.stringify(weeklyRow.slice(2, 5))), ["18.00", "-", "18.00"]);
  assert.deepEqual(JSON.parse(JSON.stringify(absentRow.slice(2, 5))), ["-", "-", "-"]);
  missingSummary = definitions.at(-1).content[5].table.body;
  assert.equal(missingSummary[1][1], "15.60 / 20");
  assert.equal(definitions.at(-1).content[7].table.body[1][1].stack[0].text, "AVERAGE OBTAINED IN 2/2 SUBJECT(S)");

  const esfSubjects = [
    "Anglais", "Correction orthographique", "Étude de texte", "Expression écrite", "Expression orale", "ECM",
    "Mathématiques", "Informatique",
    "EPS", "Travail manuel", "EAD", "Histoire / Géo", "Hygiène", "Législation", "Marketing", "Nutrition", "PGD", "SEL", "Technique culinaire",
  ].map((name, index) => ({ id: `esf-subject-${index}`, name }));
  data.subjects.push(...esfSubjects);
  const esfCategories = [
    esfSubjects.slice(0, 6).map((subject) => subject.name),
    esfSubjects.slice(6, 8).map((subject) => subject.name),
    esfSubjects.slice(8).map((subject) => subject.name),
  ];
  const esfClassCases = [
    { id: "esf-1", name: "1ère année ESF", omitted: new Set(["Expression écrite", "Marketing"]) },
    { id: "esf-2", name: "A2 ESF", omitted: new Set(["EAD", "PGD"]) },
    { id: "esf-3", name: "3ème année ESF", omitted: new Set() },
  ];
  for (const classCase of esfClassCases) {
    const assigned = esfSubjects.filter((subject) => !classCase.omitted.has(subject.name));
    const subjectTeachers = assigned.map((subject) => ({
      subjectId: subject.id,
      coefficient: ({ "Mathématiques": 3, "Informatique": 2, "Technique culinaire": 4 })[subject.name] || 1,
    }));
    const target = { id: `${classCase.id}-target`, classId: classCase.id, firstName: "ESF", lastName: "Cible" };
    const challenger = { id: `${classCase.id}-challenger`, classId: classCase.id, firstName: "ESF", lastName: "Concurrent" };
    data.classes.push({ id: classCase.id, name: classCase.name, subjectTeachers });
    data.students.push(target, challenger);
    assigned.forEach((subject) => {
      if (subject.name !== "Hygiène") {
        const value = subject.name === "Mathématiques" ? 18 : subject.name === "Informatique" ? 6 : subject.name === "Anglais" ? 12 : 10;
        data.grades.push({ studentId: target.id, subjectId: subject.id, term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value, max: 20 });
      }
      data.grades.push({ studentId: challenger.id, subjectId: subject.id, term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value: 14, max: 20 });
    });
    controls.get("#bClass").value = classCase.id;
    controls.get("#bStudent").value = target.id;
    controls.get("#bTerm").value = "Trimestre 1";
    controls.get("#bSequence").value = "Séquence 1";
    await listeners.get("#btnGenerate:click")({ currentTarget: controls.get("#btnGenerate") });
    assert.ok(expectedMiddleGroups.every((label) => preview.innerHTML.includes(label)), `${classCase.name}: catégories ESF dans l'aperçu`);
    assert.ok(!preview.innerHTML.includes("TOTAL DES AUTRES MATIERES"), `${classCase.name}: aucun groupe générique`);
    await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
    const table = definitions.at(-1).content.find((item) => item.table?.body?.[0]?.[0]?.text === "Matière").table.body;
    const categoryRows = table.filter((row) => expectedMiddleGroups.includes(row[0]?.text));
    assert.deepEqual(JSON.parse(JSON.stringify(categoryRows.map((row) => row[0].text))), expectedMiddleGroups, `${classCase.name}: ordre des catégories`);
    let categoryIndex = 0;
    const actualCategories = expectedMiddleGroups.map(() => []);
    table.slice(1).forEach((row) => {
      const label = row[0]?.text;
      if (expectedMiddleGroups.includes(label)) categoryIndex++;
      else if (esfSubjects.some((subject) => subject.name === label)) actualCategories[categoryIndex].push(label);
    });
    assert.deepEqual(JSON.parse(JSON.stringify(actualCategories)), esfCategories.map((category) => category.filter((name) => !classCase.omitted.has(name))), `${classCase.name}: matières propres par catégorie`);
    assert.deepEqual(JSON.parse(JSON.stringify(table.find((row) => row[0]?.text === "Hygiène").slice(2, 5))), ["-", "-", "-"], `${classCase.name}: note absente affichée avec tirets`);
    const assessed = assigned.filter((subject) => subject.name !== "Hygiène");
    const coefficientOf = (subject) => subjectTeachers.find((assignment) => assignment.subjectId === subject.id).coefficient;
    const valueOf = (subject) => subject.name === "Mathématiques" ? 18 : subject.name === "Informatique" ? 6 : subject.name === "Anglais" ? 12 : 10;
    const coefficientTotal = assessed.reduce((sum, subject) => sum + coefficientOf(subject), 0);
    const pointsTotal = assessed.reduce((sum, subject) => sum + valueOf(subject) * coefficientOf(subject), 0);
    const summary = definitions.at(-1).content[5].table.body;
    assert.equal(summary[1][1], `${(pointsTotal / coefficientTotal).toFixed(2)} / 20`, `${classCase.name}: moyenne générale pondérée`);
    assert.equal(summary[2][1], "2 / 2", `${classCase.name}: rang recalculé`);
    assert.equal(summary[3][1], `${pointsTotal.toFixed(2)} / ${(coefficientTotal * 20).toFixed(2)}`, `${classCase.name}: total des points`);
    assert.equal(summary[4][1], coefficientTotal.toFixed(1), `${classCase.name}: total des coefficients`);
    assert.ok(categoryRows.every((row) => row[9].text.endsWith(" / 20")), `${classCase.name}: sous-totaux des catégories`);
  }

  const technicalCases = [
    {
      id: "ih-1", name: "1ère année IH (come)",
      categories: [
        ["Anglais", "Correction orthographique", "Étude de texte", "Expression orale", "ECM"],
        ["Mathématiques", "Informatique"],
        ["EPS", "Travail manuel", "Coupe", "Couture", "Dessin de mode", "Dessin technique", "Hygiène", "PCT", "Technologie"],
      ],
    },
    {
      id: "ih-2", name: "2ème année IH (come)",
      categories: [
        ["Anglais", "Correction orthographique", "Étude de texte", "Expression écrite", "Expression orale", "ECM"],
        ["Mathématiques", "Informatique"],
        ["EPS", "Travail manuel", "Coupe", "Couture", "Dessin de mode", "Dessin technique", "Hygiène", "Mefor", "PCT", "Technologie"],
      ],
    },
    {
      id: "ih-3", name: "3ème année IH (come)",
      categories: [
        ["Anglais", "Correction orthographique", "Étude de texte", "Expression écrite", "Expression orale", "ECM"],
        ["Mathématiques", "Informatique"],
        ["EPS", "Travail manuel", "Coupe", "Couture", "Dessin de mode", "Dessin technique", "Hygiène", "Mefor", "PCT", "Technologie"],
      ],
    },
    {
      id: "elec-1", name: "1ère année Électricité",
      categories: [
        ["Anglais", "Correction orthographique", "Expression écrite", "Étude de texte", "Expression orale", "ECM"],
        ["Mathématiques", "Informatique"],
        ["EPS", "Travail manuel", "Circuit électrique", "Dessin technique", "Essaie et Mesure", "Hygiène", "PCT", "Schéma", "Technologie"],
      ],
    },
    {
      id: "elec-2", name: "2ème année Électricité",
      categories: [
        ["Anglais", "Correction orthographique", "Expression écrite", "Étude de texte", "Expression orale", "ECM"],
        ["Mathématiques", "Informatique"],
        ["EPS", "Travail manuel", "Circuit électrique", "Dessin technique", "Essaie et Mesure", "Hygiène", "IERC", "Machine", "Mefor", "PCT", "Schéma", "Technologie"],
      ],
    },
    {
      id: "elec-3", name: "3ème année Électricité",
      categories: [
        ["Anglais", "Correction orthographique", "Expression écrite", "Étude de texte", "Expression orale", "ECM"],
        ["Mathématiques", "Informatique"],
        ["EPS", "Travail manuel", "Circuit électrique", "Dessin technique", "Essaie et Mesure", "Hygiène", "IERC", "Machine", "Mefor", "PCT", "Schéma", "Technologie"],
      ],
    },
    {
      id: "escom-1", name: "1ère année ESCOM",
      categories: [
        ["Anglais", "Correction orthographique", "Étude de texte", "Expression écrite", "Expression orale", "ECM", "Histoire / Géo"],
        ["Mathématiques", "Informatique"],
        ["Bureautique", "Commerce", "Comptabilité", "EPS", "Hygiène", "OTA", "Prise rapide de parole", "Rédaction professionnelle", "Travail manuel"],
      ],
    },
  ];

  for (const technicalCase of technicalCases) {
    const names = technicalCase.categories.flat();
    const caseSubjects = names.map((name, index) => ({ id: `${technicalCase.id}-subject-${index}`, name }));
    const subjectTeachers = caseSubjects.map((subject) => ({
      subjectId: subject.id,
      coefficient: ({ "Mathématiques": 3, "Informatique": 2 })[subject.name] || 1,
    }));
    const target = { id: `${technicalCase.id}-target`, classId: technicalCase.id, firstName: "Technique", lastName: "Cible" };
    const challenger = { id: `${technicalCase.id}-challenger`, classId: technicalCase.id, firstName: "Technique", lastName: "Concurrent" };
    data.subjects.push(...caseSubjects);
    data.classes.push({ id: technicalCase.id, name: technicalCase.name, subjectTeachers });
    data.students.push(target, challenger);
    caseSubjects.forEach((subject) => {
      if (subject.name !== "Hygiène") {
        data.grades.push({ studentId: target.id, subjectId: subject.id, term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value: 12, max: 20 });
      }
      data.grades.push({ studentId: challenger.id, subjectId: subject.id, term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value: 10, max: 20 });
    });

    controls.get("#bClass").value = technicalCase.id;
    controls.get("#bStudent").value = target.id;
    controls.get("#bTerm").value = "Trimestre 1";
    controls.get("#bSequence").value = "Séquence 1";
    await listeners.get("#btnGenerate:click")({ currentTarget: controls.get("#btnGenerate") });
    assert.ok(expectedMiddleGroups.every((label) => preview.innerHTML.includes(label)), `${technicalCase.name}: catégories techniques dans l'aperçu`);
    assert.ok(!preview.innerHTML.includes("TOTAL DES AUTRES MATIERES"), `${technicalCase.name}: aucun groupe français générique`);
    await listeners.get("#btnDownloadSequence:click")({ currentTarget: controls.get("#btnDownloadSequence") });
    const table = definitions.at(-1).content.find((item) => item.table?.body?.[0]?.[0]?.text === "Matière").table.body;
    const categoryRows = table.filter((row) => expectedMiddleGroups.includes(row[0]?.text));
    assert.deepEqual(JSON.parse(JSON.stringify(categoryRows.map((row) => row[0].text))), expectedMiddleGroups, `${technicalCase.name}: ordre des catégories`);
    let categoryIndex = 0;
    const actualCategories = expectedMiddleGroups.map(() => []);
    table.slice(1).forEach((row) => {
      const label = row[0]?.text;
      if (expectedMiddleGroups.includes(label)) categoryIndex++;
      else if (names.includes(label)) actualCategories[categoryIndex].push(label);
    });
    assert.deepEqual(JSON.parse(JSON.stringify(actualCategories)), technicalCase.categories, `${technicalCase.name}: toutes les matières sont dans leur catégorie`);
    assert.equal(actualCategories.flat().length, names.length, `${technicalCase.name}: aucune matière existante omise`);
    assert.deepEqual(JSON.parse(JSON.stringify(table.find((row) => row[0]?.text === "Hygiène").slice(2, 5))), ["-", "-", "-"], `${technicalCase.name}: note absente conservée`);
    const assessed = caseSubjects.filter((subject) => subject.name !== "Hygiène");
    const coefficientOf = (subject) => subjectTeachers.find((assignment) => assignment.subjectId === subject.id).coefficient;
    const coefficientTotal = assessed.reduce((sum, subject) => sum + coefficientOf(subject), 0);
    const pointsTotal = assessed.reduce((sum, subject) => sum + 12 * coefficientOf(subject), 0);
    const summary = definitions.at(-1).content[5].table.body;
    assert.equal(summary[1][1], "12.00 / 20", `${technicalCase.name}: moyenne générale recalculée sans la note absente`);
    assert.equal(summary[2][1], "1 / 2", `${technicalCase.name}: rang recalculé`);
    assert.equal(summary[3][1], `${pointsTotal.toFixed(2)} / ${(coefficientTotal * 20).toFixed(2)}`, `${technicalCase.name}: points recalculés`);
    assert.equal(summary[4][1], coefficientTotal.toFixed(1), `${technicalCase.name}: coefficients recalculés`);
    assert.equal(summary[1][8], "Oui", `${technicalCase.name}: tableau d'honneur recalculé`);
    assert.equal(summary[2][8], "Non", `${technicalCase.name}: encouragement recalculé`);
    assert.equal(summary[3][8], "Non", `${technicalCase.name}: félicitations recalculées`);
    assert.ok(categoryRows.every((row) => row[9].text.endsWith(" / 20")), `${technicalCase.name}: sous-totaux calculés`);
  }

  const distinctionSubject = { id: "distinction-subject", name: "Distinction" };
  data.subjects.push(distinctionSubject);
  data.classes.push({ id: "distinction-class", name: "Form 1 Distinctions", subjectTeachers: [{ subjectId: distinctionSubject.id }] });
  controls.get("#bClass").value = "distinction-class";
  controls.get("#bTerm").value = "Trimestre 3";
  controls.get("#bSequence").value = "Séquence 5";
  for (const [average, expected] of [[11.99, ["No", "No", "No"]], [12, ["Yes", "No", "No"]], [14, ["Yes", "Yes", "No"]], [16, ["Yes", "Yes", "Yes"]]]) {
    const studentId = `distinction-${String(average).replace(".", "-")}`;
    data.students.push({ id: studentId, classId: "distinction-class", firstName: "Test", lastName: String(average) });
    data.grades.push({ studentId, subjectId: distinctionSubject.id, term: "Trimestre 3", sequence: "Séquence 5", type: "Évaluation harmonisée", value: average, max: 20 });
    controls.get("#bStudent").value = studentId;
    await listeners.get("#btnDownloadTerm:click")({ currentTarget: controls.get("#btnDownloadTerm") });
    const distinctionSummary = definitions.at(-1).content[5].table.body;
    assert.deepEqual(JSON.parse(JSON.stringify([distinctionSummary[1][8], distinctionSummary[2][8], distinctionSummary[3][8]])), expected, `Distinctions à ${average}/20`);
  }

  if (process.env.PDFMAKE_PATH) {
    const pdfMake = require(path.join(process.env.PDFMAKE_PATH, "build/pdfmake.js"));
    pdfMake.vfs = require(path.join(process.env.PDFMAKE_PATH, "build/vfs_fonts.js")).pdfMake.vfs;
    for (const [index, definition] of definitions.entries()) {
      definition.content[0].table.body[0][1] = { text: "" };
      const photo = definition.content[3].table.body[0][4];
      if (photo.image) definition.content[3].table.body[0][4] = { text: "", rowSpan: 4 };
      delete definition.images;
      const pages = await new Promise((resolve) => pdfMake.createPdf(definition)._getPages({}, resolve));
      assert.equal(pages.length, 1, `bulletin ${index + 1}: single page`);
      for (const entry of pages[0].items.filter((item) => item.type === "line")) {
        assert.ok(entry.item.x >= 0 && entry.item.x + entry.item.getWidth() <= pages[0].pageSize.width, `bulletin ${index + 1}: text stays within the page`);
        assert.ok(entry.item.y >= 0 && entry.item.y + entry.item.getHeight() <= pages[0].pageSize.height, `bulletin ${index + 1}: text stays within the page vertically`);
      }
    }
  }

  console.log("Form 1, ESF and middle-school categories, requested language streams, and bulletin output: OK");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });