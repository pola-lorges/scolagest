const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const data = {
  settings: { bulletin: {} },
  classes: [{ id: "class1", name: "5ème", subjectTeachers: [{ subjectId: "math", teacherId: "teacher1", coefficient: 4 }] }],
  subjects: [{ id: "math", name: "Mathématiques", coefficient: 4 }],
  students: [
    { id: "student1", classId: "class1", firstName: "ATENGA", lastName: "Nicolas" },
    { id: "student2", classId: "class1", firstName: "FOKA", lastName: "Fossi" },
  ],
  teachers: [{ id: "teacher1", firstName: "Prof", lastName: "esseur" }],
  grades: [
    { id: "grade1", studentId: "student1", classId: "class1", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation harmonisée", value: 10, max: 20, history: [] },
    { id: "grade2", studentId: "student1", classId: "class1", subjectId: "math", term: "Trimestre 1", sequence: "Séquence 1", type: "Évaluation hebdomadaire", value: 12, max: 20, history: [] },
  ],
};

const listeners = new Map();
const controls = new Map();
for (const selector of ["#gClass", "#gTerm", "#gEntryView", "#gSequence", "#gSubject", "#gCategory", "#gType", "#gMax", "#gStudent", "#gListType"]) {
  controls.set(selector, { value: "", addEventListener: (event, callback) => listeners.set(`${selector}:${event}`, callback) });
}
const area = {
  innerHTML: "",
  inputs: [],
  querySelectorAll(selector) {
    if (selector !== ".matrix-grade-input") return [];
    this.inputs = [...this.innerHTML.matchAll(/<input type="number" class="matrix-grade-input"([^>]*)>/g)].map((match) => {
      const attributes = Object.fromEntries([...match[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((attribute) => [attribute[1], attribute[2]]));
      return {
        dataset: { student: attributes["data-student"], sequence: attributes["data-sequence"], type: attributes["data-type"], max: attributes["data-max"] },
        value: attributes.value,
        style: {},
        listeners: {},
        addEventListener(event, callback) { this.listeners[event] = callback; },
        focus() {},
        select() {},
      };
    });
    return this.inputs;
  },
  querySelector(selector) {
    if (selector === "#matrixEntryStats") return { textContent: "" };
    if (selector === "#btnSaveMatrix") return { addEventListener: (event, callback) => listeners.set(`${selector}:${event}`, callback) };
    return null;
  },
};
const container = { innerHTML: "", querySelector: (selector) => controls.get(selector) || { addEventListener() {} } };
const context = {
  Storage: {
    db: () => data,
    all: (collection) => data[collection] || [],
    get: (collection, id) => (data[collection] || []).find((item) => item.id === id) || null,
    subjectCoefficient: (_classId, subjectId) => data.subjects.find((subject) => subject.id === subjectId)?.coefficient || 1,
    insert: (collection, item) => { item.id ||= `grade${data.grades.length + 1}`; data[collection].push(item); return item; },
    update: (collection, id, patch) => Object.assign(data[collection].find((item) => item.id === id), patch),
  },
  Auth: { scopedStudentIds: () => null, getCurrentUser: () => ({ role: "ADMIN" }) },
  Permissions: { canEdit: () => true },
  Utils: {
    compareFrenchNames: (left, right) => String(left).localeCompare(String(right), "fr", { sensitivity: "base", numeric: true }),
    comparePeople: (left, right) => String(`${left?.firstName || ""} ${left?.lastName || ""}`).localeCompare(`${right?.firstName || ""} ${right?.lastName || ""}`, "fr", { sensitivity: "base", numeric: true }),
    escapeHtml: (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/"/g, "&quot;"),
    withButtonLoading: (_button, _message, callback) => callback(),
    toast: (message) => { context.lastToast = message; },
    today: () => "2026-12-13",
  },
  document: { getElementById: (id) => id === "gradesArea" ? area : null },
  console,
};

async function main() {
  vm.createContext(context);
  vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/modules/grades.js"), "utf8")}\nglobalThis.Grades = Grades;`, context);
  context.Grades.render(container);

  assert.match(container.innerHTML, /value="term" selected>Toutes les séquences du trimestre/);
  assert.match(area.innerHTML, /Séquence 1/);
  assert.match(area.innerHTML, /Séquence 2/);
  assert.match(area.innerHTML, /Ev\. hebd\./);
  assert.match(area.innerHTML, /Ev\. harm\./);
  assert.equal(area.inputs.length, 8);
  assert.deepEqual(area.inputs.map((input) => input.dataset.student).filter((value, index, list) => list.indexOf(value) === index), ["student1", "student2"]);
  assert.equal(area.inputs.find((input) => input.dataset.student === "student1" && input.dataset.sequence === "Séquence 1" && input.dataset.type === "Évaluation harmonisée").value, "10");

  const existingCell = area.inputs.find((input) => input.dataset.student === "student1" && input.dataset.sequence === "Séquence 1" && input.dataset.type === "Évaluation harmonisée");
  const newCell = area.inputs.find((input) => input.dataset.student === "student2" && input.dataset.sequence === "Séquence 2" && input.dataset.type === "Évaluation hebdomadaire");
  existingCell.value = "15";
  newCell.value = "8.5";
  await listeners.get("#btnSaveMatrix:click")({ currentTarget: {} });

  const updated = data.grades.find((grade) => grade.id === "grade1");
  assert.equal(updated.value, 15);
  assert.equal(updated.sequence, "Séquence 1");
  assert.deepEqual(JSON.parse(JSON.stringify(updated.history)), [{ date: "2026-12-13", oldValue: 10, newValue: 15 }]);
  const inserted = data.grades.find((grade) => grade.studentId === "student2");
  assert.equal(inserted.value, 8.5);
  assert.equal(inserted.sequence, "Séquence 2");
  assert.equal(inserted.type, "Évaluation hebdomadaire");
  assert.equal(inserted.max, 20);
  assert.equal(inserted.classId, "class1");
  console.log("Term-wide sequence matrix renders, updates, and saves each sequence/type correctly: OK");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });