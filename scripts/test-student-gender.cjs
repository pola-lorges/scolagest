const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const context = {
  console,
  document: { getElementById: () => null, createElement: () => null, body: { appendChild: () => {} } },
  window: {},
  setTimeout,
  clearTimeout,
};
vm.createContext(context);
vm.runInContext(`${fs.readFileSync(path.join(__dirname, "../js/utils.js"), "utf8")}\nglobalThis.Utils = Utils;`, context);
const { inferGenderFromPersonNames, auditStudentGender, correctObviousStudentGenders } = context.Utils;

for (const name of ["Virginie", "Anastasie", "Gaelle Eloise", "Kevine Karrelle"]) {
  assert.equal(inferGenderFromPersonNames(name, "NANA").gender, "F", name);
}
assert.equal(inferGenderFromPersonNames("JEAN PAUL", "NGONO").gender, "M");
assert.equal(inferGenderFromPersonNames("NANA", "VIRGINIE").gender, "F", "Le prénom doit aussi être reconnu dans le champ nom");
assert.equal(inferGenderFromPersonNames("Jean-Marie", "MBALLA").gender, null, "nom composé masculin/féminin ambigu");
assert.equal(inferGenderFromPersonNames("Camille", "MBALLA").gender, null, "prénom mixte ambigu");
assert.equal(inferGenderFromPersonNames("Dominique", "MBALLA").gender, null, "prénom mixte ambigu");
assert.equal(inferGenderFromPersonNames("Nom", "Inconnu").gender, null);

const students = [
  { id: "v", matricule: "V-1", firstName: "Virginie", lastName: "NANA", gender: "M" },
  { id: "a", matricule: "A-1", firstName: "Anastasie", lastName: "MFOU", gender: "Masculin" },
  { id: "k", matricule: "K-1", firstName: "Kevin", lastName: "MBI", gender: "F" },
  { id: "c", matricule: "C-1", firstName: "Camille", lastName: "NDO", gender: "M" },
  { id: "x", matricule: "X-1", firstName: "Nom", lastName: "Inconnu", gender: "F" },
];
const report = correctObviousStudentGenders(students);
assert.deepEqual(JSON.parse(JSON.stringify(report.corrected.map(({ id, previousGender, newGender }) => ({ id, previousGender, newGender })))), [
  { id: "v", previousGender: "M", newGender: "F" },
  { id: "a", previousGender: "Masculin", newGender: "F" },
  { id: "k", previousGender: "F", newGender: "M" },
]);
assert.equal(report.doubtful.length, 1);
assert.equal(report.doubtful[0].id, "c");
assert.equal(students[3].gender, "M", "le cas ambigu ne doit pas être modifié");
assert.equal(students[4].gender, "F", "le cas inconnu ne doit pas être modifié");
assert.equal(auditStudentGender(students[0]).shouldCorrect, false, "aucune seconde correction après migration");

console.log("Student gender detection and safe correction: OK");
