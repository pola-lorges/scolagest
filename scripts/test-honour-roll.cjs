const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const data = {
  settings: {
    schoolName: "FONDATION SCOLAIRE TEST",
    currentYear: "2026-2027",
    bulletin: { institution: "FONDATION SCOLAIRE TEST", address: "1234 YDE", phone: "699 00 00 00" },
  },
  classes: [{ id: "class1", name: "Form 1 A", mainTeacherId: "teacher1", subjectTeachers: [{ subjectId: "math", coefficient: 1 }] }],
  subjects: [{ id: "math", name: "Mathematics", coefficient: 1 }],
  teachers: [{ id: "teacher1", firstName: "Ada", lastName: "Teacher" }],
  students: [
    { id: "below", classId: "class1", firstName: "Below", lastName: "Student", matricule: "B-01", dob: "2010-01-01", pob: "Yaoundé" },
    { id: "twelve", classId: "class1", firstName: "Twelve", lastName: "Student", matricule: "T-12", dob: "2010-01-02", pob: "Douala" },
    { id: "fourteen", classId: "class1", firstName: "Fourteen", lastName: "Student", matricule: "F-14", dob: "2010-01-03", pob: "Bafoussam" },
    { id: "sixteen", classId: "class1", firstName: "Sixteen", lastName: "Student", matricule: "S-16", dob: "2010-01-04", pob: "Kribi" },
  ],
  grades: [
    ["below", 11.99], ["twelve", 12], ["fourteen", 14], ["sixteen", 16],
  ].map(([studentId, value]) => ({
    studentId, classId: "class1", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 1",
    type: "Évaluation harmonisée", value, max: 20,
  })),
};

const listeners = new Map();
const controls = new Map([
  ["#bClass", { value: "class1", addEventListener() {} }],
  ["#bTerm", { value: "Trimestre 1", addEventListener() {} }],
  ["#bSequence", { value: "Séquence 1", addEventListener() {} }],
  ["#bStudent", { value: "twelve", addEventListener() {} }],
]);
for (const selector of ["#btnHonorRoll", "#btnHonorAll"]) {
  controls.set(selector, { addEventListener: (event, callback) => listeners.set(`${selector}:${event}`, callback) });
}
const container = {
  innerHTML: "",
  querySelector: (selector) => controls.get(selector) || { addEventListener() {} },
};
const downloads = [];
const toasts = [];
const context = {
  Storage: {
    db: () => data,
    all: (name) => data[name] || [],
    get: (name, id) => (data[name] || []).find((item) => item.id === id) || null,
    subjectCoefficient: (_classId, subjectId) => data.subjects.find((subject) => subject.id === subjectId)?.coefficient || 1,
    logAction: async () => {},
  },
  Auth: { scopedStudentIds: () => null },
  Permissions: { canEdit: () => true },
  Utils: {
    compareFrenchNames: (left, right) => String(left).localeCompare(String(right)),
    comparePeople: (left, right) => `${left.firstName} ${left.lastName}`.localeCompare(`${right.firstName} ${right.lastName}`),
    escapeHtml: (value) => String(value ?? ""),
    withButtonLoading: (_button, _label, callback) => callback(),
    downloadPdfMake: async (definition, filename) => downloads.push({ definition, filename }),
    toast: (message, type) => toasts.push({ message, type }),
    formatDate: (value) => value || "-",
    safeImageSrc: (value) => value || "",
  },
  pdfMake: { createPdf: () => {} },
  Students: { placeholderPhoto: () => "" },
  document: { getElementById: () => null, createElement: () => null },
};

function visit(value, visitor) {
  if (Array.isArray(value)) value.forEach((entry) => visit(entry, visitor));
  else if (value && typeof value === "object") {
    visitor(value);
    Object.values(value).forEach((entry) => visit(entry, visitor));
  }
}

function stringsIn(definition) {
  const values = [];
  visit(definition.content, (value) => {
    if (typeof value.text === "string") values.push(value.text);
  });
  return values.join(" ");
}

function checkboxStates(definition) {
  const result = {};
  visit(definition.content, (value) => {
    if (!Array.isArray(value.columns) || value.columns.length !== 2) return;
    const label = value.columns[0]?.text;
    if (label !== "Avec encouragements" && label !== "Avec félicitations") return;
    result[label] = Array.isArray(value.columns[1]?.canvas) && value.columns[1].canvas.some((shape) => shape.type === "line");
  });
  return result;
}

async function downloadStudent(studentId) {
  controls.get("#bStudent").value = studentId;
  await listeners.get("#btnHonorRoll:click")({ currentTarget: controls.get("#btnHonorRoll") });
  return downloads.at(-1)?.definition;
}

async function main() {
  vm.createContext(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/grades.js"), "utf8")}\nglobalThis.Grades = Grades;`, context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/bulletins.js"), "utf8")}\nglobalThis.Bulletins = Bulletins;`, context);
  context.Bulletins.render(container);

  const beforeBelow = downloads.length;
  await downloadStudent("below");
  assert.equal(downloads.length, beforeBelow, "11.99 must not generate an honour roll");
  assert.match(toasts.at(-1).message, /12\/20/);

  const expected = new Map([
    ["twelve", [false, false]],
    ["fourteen", [true, false]],
    ["sixteen", [true, true]],
  ]);
  for (const [studentId, [encouragement, congratulations]] of expected) {
    const definition = await downloadStudent(studentId);
    assert.equal(definition.pageSize, "A4");
    assert.equal(definition.pageOrientation, "landscape");
    assert.deepEqual(checkboxStates(definition), {
      "Avec encouragements": encouragement,
      "Avec félicitations": congratulations,
    });
    const border = definition.background().canvas;
    assert.deepEqual(Array.from(border.filter((shape) => shape.type === "rect"), (shape) => shape.lineColor), ["#007A5E", "#CE1126", "#FCD116"]);
    assert.deepEqual(Array.from(border.filter((shape) => shape.type === "rect"), (shape) => shape.color), ["#007A5E", "#CE1126", "#FCD116"]);
    assert.ok(border.filter((shape) => shape.type === "rect").every((shape) => shape.fillOpacity === 0), "tricolor page border rectangles preserve a white interior");
    assert.equal(border.filter((shape) => shape.type === "polyline").length, 1, "only the centered yellow star may use a closed polyline");
    const star = border.find((shape) => shape.type === "polyline");
    assert.ok(star.closePath && star.points.length >= 10, "yellow star is centered in the border");
    assert.equal(star.color, "#FCD116", "star fill uses the explicit Cameroon yellow");
    assert.equal(star.lineColor, "#FCD116", "star outline uses the same explicit yellow");
    assert.equal(star.fillOpacity, 1, "star fill is opaque yellow");
    let scriptTitle = false;
    visit(definition.content, (value) => {
      if (value.text === "Tableau d’Honneur" && value.font === "Roboto" && value.bold && value.italics) scriptTitle = true;
      if (Object.prototype.hasOwnProperty.call(value, "text")) {
        const expectedColor = value.text === "Tableau d’Honneur" ? "#0B4F9F" : "#000000";
        assert.equal(value.color, expectedColor, `content text color: ${JSON.stringify(value.text)}`);
      }
      if ((value.type === "line" || value.type === "rect") && value.lineColor) {
        assert.equal(value.lineColor, "#000000", "honour roll interior strokes are black");
      }
    });
    assert.ok(scriptTitle, "French title uses an elegant script-like serif style");
    assert.equal(definition.defaultStyle.color, "#000000", "interior default text color is black");
    assert.equal(definition.content[0].table.widths[1], 104, "central logo column separates bilingual headers");
  }

  const beforeClass = downloads.length;
  await listeners.get("#btnHonorAll:click")({ currentTarget: controls.get("#btnHonorAll") });
  assert.equal(downloads.length, beforeClass + 1);
  const combined = downloads.at(-1).definition;
  assert.equal(combined.content.filter((item) => item.pageBreak === "before").length, 2, "class PDF contains only three eligible students");
  assert.match(downloads.at(-1).filename, /Trimestre 1/);

  if (process.env.PDFMAKE_PATH) {
    const pdfMake = require(path.join(process.env.PDFMAKE_PATH, "build/pdfmake.js"));
    pdfMake.vfs = require(path.join(process.env.PDFMAKE_PATH, "build/vfs_fonts.js")).pdfMake.vfs;
    for (const { definition, filename } of downloads) {
      const pages = await new Promise((resolve) => pdfMake.createPdf(definition)._getPages({}, resolve));
      const expectedPages = filename.startsWith("Tableaux-") ? 3 : 1;
      assert.equal(pages.length, expectedPages, `${filename}: correct page count`);
      for (const page of pages) {
        assert.ok(page.pageSize.width > page.pageSize.height, `${filename}: landscape page`);
        for (const item of page.items.filter((entry) => entry.type === "line")) {
          assert.ok(item.item.x >= 0 && item.item.x + item.item.getWidth() <= page.pageSize.width, `${filename}: horizontal bounds`);
          assert.ok(item.item.y >= 0 && item.item.y + item.item.getHeight() <= page.pageSize.height, `${filename}: vertical bounds`);
        }
      }
    }
    if (process.env.HONOUR_ROLL_PDF_PATH) {
      const outputPath = path.resolve(process.env.HONOUR_ROLL_PDF_PATH);
      const firstDownload = downloads[0];
      const buffer = await new Promise((resolve, reject) => pdfMake.createPdf(firstDownload.definition).getBuffer((value) => value ? resolve(value) : reject(new Error("PDF buffer missing"))));
      fs.writeFileSync(outputPath, buffer);
    }
  }

  console.log("Bilingual landscape honour roll generation and cumulative distinctions: OK");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
