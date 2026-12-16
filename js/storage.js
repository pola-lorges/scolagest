/**
 * Couche de données — persistance via localStorage.
 * Toutes les collections sont des tableaux d'objets identifiés par un champ `id`.
 */
const DB_KEY = "scolagest_db_v2";
const SCHOOLS_KEY = "scolagest_schools";
const ACTIVE_SCHOOL_KEY = "scolagest_active_school";

const DEFAULT_DB = {
  settings: {
    schoolName: "Établissement Scolaire ScolaGest",
    currentYear: "2025-2026",
    currentTerm: "Trimestre 3",
    bulletin: {
      institution: "FONDATION SCOLAIRE IRENE PATRINI RENATO",
      ministry: "MINISTERE DES ENSEIGNEMENTS SECONDAIRES",
      address: "B.P : YDE",
      phone: "699967704 / 696317697",
      logo: "assets/logo-etablissement.jpg",
      evaluationTypes: [],
      format: "cameroun-annuel-trimestriel",
    },
  },
  students: [],
  classes: [],
  teachers: [],
  subjects: [],
  grades: [],
  attendance: [],
  timetable: [],
  payments: [],
  messages: [],
  documents: [],
  users: [],
};

const Storage = (() => {
  let db = null;
  let schools = [];
  let activeId = null;
  let activeSchool = null;
  let remoteRole = null;
  let remoteReady = false;
  let remoteReadOnly = false;
  let saveTimer = null;
  let genderCorrectionReport = { corrected: [], doubtful: [] };
  const listeners = new Set();

  const COLLECTION_LABELS = {
    students: "élève", classes: "classe", teachers: "enseignant", subjects: "matière",
    grades: "note", attendance: "présence", timetable: "cours", payments: "paiement",
    messages: "message", documents: "document", users: "compte utilisateur",
  };

  function itemLabel(collection, item) {
    if (!item) return "";
    if (item.firstName || item.lastName) return `${item.firstName || ""} ${item.lastName || ""}`.trim();
    if (collection === "grades") {
      const student = get("students", item.studentId);
      const subject = get("subjects", item.subjectId);
      return [student && `${student.firstName} ${student.lastName}`.trim(), subject?.name, item.type].filter(Boolean).join(" · ");
    }
    if (collection === "payments") {
      const student = get("students", item.studentId);
      return student ? `${student.firstName} ${student.lastName}`.trim() : "";
    }
    if (item.name || item.title || item.type) return item.name || item.title || item.type;
    return item.id || "";
  }

  function deviceSummary() {
    if (typeof navigator === "undefined") return "Appareil inconnu";
    const userAgent = navigator.userAgent || "";
    const platform = navigator.userAgentData?.platform || navigator.platform || "";
    const device = /ipad|tablet/i.test(userAgent) ? "Tablette" : /mobile|iphone|android/i.test(userAgent) ? "Mobile" : "Ordinateur";
    const operatingSystem = /windows/i.test(platform + userAgent) ? "Windows"
      : /macintosh|mac os|macos/i.test(platform + userAgent) ? "macOS"
        : /android/i.test(platform + userAgent) ? "Android"
          : /iphone|ipad|ios/i.test(platform + userAgent) ? "iOS"
            : /linux/i.test(platform + userAgent) ? "Linux" : "Système inconnu";
    const browser = /edg\//i.test(userAgent) ? "Edge"
      : /opr\//i.test(userAgent) ? "Opera"
        : /firefox\//i.test(userAgent) ? "Firefox"
          : /chrome\//i.test(userAgent) && !/edg\//i.test(userAgent) ? "Chrome"
            : /safari\//i.test(userAgent) && !/chrome\//i.test(userAgent) ? "Safari" : "Navigateur inconnu";
    return `${device}, ${operatingSystem}, ${browser}`;
  }

  function auditValue(value, field) {
    if (value === null || value === undefined || value === "") return "vide";
    const referenceLabels = { classes: "classes", classId: "classes", subjects: "subjects", subjectId: "subjects", teacherId: "teachers", studentId: "students", studentIds: "students" };
    const referenceName = (collection, id) => {
      const item = get(collection, id);
      return item ? item.name || [item.firstName, item.lastName].filter(Boolean).join(" ") || String(id) : String(id);
    };
    if (Array.isArray(value)) {
      if (!value.length) return "aucun";
      if (field === "subjectTeachers") return value.slice(0, 3).map((assignment) => `${referenceName("subjects", assignment.subjectId)} : ${referenceName("teachers", assignment.teacherId)}`).join(", ").slice(0, 160);
      if (referenceLabels[field]) return value.slice(0, 3).map((id) => referenceName(referenceLabels[field], id)).join(", ").slice(0, 160);
      if (value.every((item) => item === null || ["string", "number", "boolean"].includes(typeof item))) return value.slice(0, 4).map(String).join(", ").slice(0, 120);
      return value.slice(0, 8).map((item) => {
        if (!item || typeof item !== "object") return String(item);
        const label = item.type || item.feeType || item.name || item.date || "";
        const amount = item.amount ?? item.value;
        return [label, amount].filter((part) => part !== undefined && part !== "").join(" ");
      }).join(", ").slice(0, 200) || `[${value.length} élément(s)]`;
    }
    if (referenceLabels[field]) return referenceName(referenceLabels[field], value);
    if (typeof value === "object") return "[détails associés]";
    return String(value).slice(0, 50);
  }

  function fieldLabel(field) {
    const labels = {
      firstName: "Prénom", lastName: "Nom", fullName: "Nom complet", name: "Nom",
      matricule: "Matricule", classId: "Classe", subjectId: "Matière", teacherId: "Enseignant",
      role: "Rôle", active: "Actif", phone: "Téléphone", email: "E-mail", address: "Adresse",
      level: "Niveau", coefficient: "Coefficient", capacity: "Capacité", year: "Année",
      currentYear: "Année scolaire", currentTerm: "Période en cours", value: "Note", max: "Barème",
      term: "Trimestre", sequence: "Séquence", type: "Évaluation", status: "Statut",
      "bulletin.institution": "Établissement sur les bulletins", "bulletin.ministry": "Ministère sur les bulletins",
      "bulletin.address": "Adresse des bulletins", "bulletin.phone": "Téléphone des bulletins",
      "bulletin.evaluationTypes": "Types d’évaluation", "bulletin.evaluationCategories": "Catégories d’évaluation",
    };
    return labels[field] || field.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
  }

  function mutationDetails(operation, before, after) {
    const sensitiveFields = /password|mot.?de.?passe|secret|token|photo|image|logo/i;
    const changedFields = [];
    const collectChanges = (oldObject, newObject, prefix = "", depth = 0) => {
      const fields = [...new Set([...Object.keys(oldObject || {}), ...Object.keys(newObject || {})])];
      fields.forEach((field) => {
        const path = prefix ? `${prefix}.${field}` : field;
        const oldValue = oldObject?.[field];
        const newValue = newObject?.[field];
        const nestedObjects = depth < 2 && oldValue && newValue && typeof oldValue === "object" && typeof newValue === "object" && !Array.isArray(oldValue) && !Array.isArray(newValue);
        if (nestedObjects) collectChanges(oldValue, newValue, path, depth + 1);
        else if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) changedFields.push({ field: path, before: oldValue, after: newValue });
      });
    };
    if (operation === "update") collectChanges(before, after);
    else (operation === "insert" ? Object.keys(after || {}) : Object.keys(before || {})).forEach((field) => {
      changedFields.push({ field, before: before?.[field], after: after?.[field] });
    });
    const changes = changedFields.filter(({ field }) => !sensitiveFields.test(field)).slice(0, 5).map(({ field, before: oldValue, after: newValue }) => {
      const valueField = field.split(".").pop();
      const oldLabel = operation === "insert" ? "absent" : auditValue(oldValue, valueField);
      const newLabel = operation === "remove" ? "supprimé" : auditValue(newValue, valueField);
      return `${fieldLabel(field)} : ${oldLabel} → ${newLabel}`;
    });
    return changes.length ? ` | Détails : ${changes.join("; ")}` : "";
  }

  function logAction(action) {
    const user = Auth.getCurrentUser();
    if (!user || !activeId || getActiveSchool()?.demo) return Promise.resolve();
    const device = ` | Appareil : ${deviceSummary()}`;
    const description = `${String(action).slice(0, Math.max(0, 500 - device.length))}${device}`;
    if (remoteReady) {
      return supabaseClient.rpc("log_audit_event", {
        target_code: activeSchool?.code,
        action_description: description,
      }).then(({ error }) => {
        if (error) console.warn("Écriture de l’historique impossible", error);
      }).catch((error) => {
        console.warn("Écriture de l’historique impossible", error);
      });
    }
    const key = `scolagest_audit_logs_${activeId}`;
    let entries = [];
    try { entries = JSON.parse(localStorage.getItem(key)) || []; } catch { /* historique local illisible */ }
    entries.unshift({
      id: Utils.uid(),
      createdAt: new Date().toISOString(),
      userName: user.fullName || user.username || user.email || "Utilisateur",
      userRole: user.role,
      action: description,
    });
    try { localStorage.setItem(key, JSON.stringify(entries.slice(0, 5000))); }
    catch (error) { console.warn("Stockage local de l’historique impossible", error); }
    return Promise.resolve();
  }

  async function getAuditLogs(page = 0, pageSize = 100) {
    if (remoteReady) {
      const { data, error } = await supabaseClient.rpc("get_audit_logs", {
        target_code: activeSchool?.code,
        page_limit: pageSize,
        page_offset: page * pageSize,
      });
      if (error) throw error;
      return data || { items: [], total: 0 };
    }
    let entries = [];
    try { entries = JSON.parse(localStorage.getItem(`scolagest_audit_logs_${activeId}`)) || []; } catch { /* historique local illisible */ }
    return { items: entries.slice(page * pageSize, (page + 1) * pageSize), total: entries.length };
  }

  function logMutation(collection, operation, before, after) {
    const labels = { insert: "Création", update: "Modification", remove: "Suppression" };
    const item = operation === "remove" ? before : after;
    const name = itemLabel(collection, item);
    const subject = COLLECTION_LABELS[collection] || collection;
    logAction(`${labels[operation]} : ${subject}${name ? ` « ${name} »` : ""}${mutationDetails(operation, before, after)}`);
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  function notify(collection, operation, id = null) {
    const change = { collection, operation, id, schoolId: activeId };
    listeners.forEach((listener) => {
      try { listener(change); } catch (error) { console.error("Erreur dans un abonné Storage", error); }
    });
  }

  const dbKey = (id) => `${DB_KEY}_${id}`;

  // Supprime les anciens mots de passe en clair des comptes (non utilisés par l'authentification).
  function stripStoredPasswords() {
    let changed = false;
    (db?.users || []).forEach((user) => {
      if (Object.hasOwn(user, "password")) {
        delete user.password;
        changed = true;
      }
    });
    return changed;
  }

  function subjectNameKey(name) {
    return String(name || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("fr");
  }

  function findSubjectByName(name) {
    const key = subjectNameKey(name);
    return key ? (db?.subjects || []).find((subject) => subjectNameKey(subject.name) === key) || null : null;
  }

  function normalizeSubjectDuplicates() {
    if (!db || !Array.isArray(db.subjects)) return false;
    const uniqueSubjects = [];
    const subjectsByName = new Map();
    const subjectIdMap = new Map();
    let changed = false;

    db.subjects.forEach((subject) => {
      const key = subjectNameKey(subject.name);
      const canonical = key ? subjectsByName.get(key) : null;
      if (!canonical) {
        uniqueSubjects.push(subject);
        if (key) subjectsByName.set(key, subject);
        return;
      }
      if (subject.id && canonical.id) subjectIdMap.set(subject.id, canonical.id);
      changed = true;
      if (!canonical.teacherId) canonical.teacherId = subject.teacherId || null;
      if (!canonical.coefficient) canonical.coefficient = subject.coefficient;
      if (!canonical.level) canonical.level = subject.level || "";
      if (!canonical.program) canonical.program = subject.program || "";
    });

    const canonicalId = (id) => subjectIdMap.get(id) || id;
    if (subjectIdMap.size) db.subjects = uniqueSubjects;
    (db.classes || []).forEach((classItem) => {
      const seenSubjects = new Set();
      classItem.subjectTeachers = (classItem.subjectTeachers || []).map((assignment) => {
        const subjectId = canonicalId(assignment.subjectId);
        if (subjectId !== assignment.subjectId) changed = true;
        return { ...assignment, subjectId };
      }).filter((assignment) => {
        if (seenSubjects.has(assignment.subjectId)) {
          changed = true;
          return false;
        }
        seenSubjects.add(assignment.subjectId);
        return true;
      });
    });
    ["grades", "timetable"].forEach((collection) => {
      (db[collection] || []).forEach((item) => { item.subjectId = canonicalId(item.subjectId); });
    });
    (db.teachers || []).forEach((teacher) => {
      teacher.subjects = [...new Set((teacher.subjects || []).map(canonicalId))];
    });
    return true;
  }

  function loadSchools() {
    try { schools = JSON.parse(localStorage.getItem(SCHOOLS_KEY)) || []; } catch (e) { schools = []; }
    // Migration de l'ancienne base mono-établissement vers l'établissement de démonstration
    const legacy = localStorage.getItem(DB_KEY);
    if (legacy && !schools.length) {
      localStorage.setItem(dbKey("demo"), legacy);
      localStorage.removeItem(DB_KEY);
      schools = [{ id: "demo", code: "DEMO", name: "Établissement de démonstration", demo: true }];
    } else if (!schools.length) {
      schools = [{ id: "demo", code: "DEMO", name: "Établissement de démonstration", demo: true }];
    }
    localStorage.setItem(SCHOOLS_KEY, JSON.stringify(schools));
  }

  function listSchools() { return schools; }

  function findSchoolByCode(code) {
    const c = String(code || "").trim().toLowerCase();
    return schools.find((s) => s.code.toLowerCase() === c) || null;
  }

  function getActiveSchool() { return activeSchool || schools.find((s) => s.id === activeId) || null; }

  function activateDemoSchool() {
    const name = DEFAULT_DB.settings.bulletin.institution || DEFAULT_DB.settings.schoolName;
    activeId = "demo";
    activeSchool = { id: activeId, code: "DEMO", name, demo: true };
    remoteRole = "ADMIN";
    remoteReady = false;
    remoteReadOnly = true;
    sessionStorage.setItem(ACTIVE_SCHOOL_KEY, activeId);
    db = JSON.parse(JSON.stringify(DEFAULT_DB));
    db.settings.schoolName = name;
    db.settings.bulletin.institution = name;
    seed();
    genderCorrectionReport = typeof Utils.correctObviousStudentGenders === "function" ? Utils.correctObviousStudentGenders(db.students) : { corrected: [], doubtful: [] };
    notify("*", "reload");
    return db;
  }

  async function activateRemoteSchool(school, role = "ADMIN") {
    activeId = school.id;
    activeSchool = school;
    remoteRole = role;
    remoteReadOnly = role === "PARENT" || role === "ELEVE" || role === "ENSEIGNANT";
    sessionStorage.setItem(ACTIVE_SCHOOL_KEY, school.id);
    const { data, error } = role !== "ADMIN"
      ? await supabaseClient.rpc("get_my_school_data", { target_code: school.code })
      : await supabaseClient.from("school_data").select("data").eq("school_id", school.id).maybeSingle();
    if (error) throw error;
    let passwordsRemoved = false;
    if (role !== "ADMIN") {
      db = data;
    } else if (data) {
      db = data.data;
      Object.keys(DEFAULT_DB).forEach((key) => {
        if (db[key] === undefined) db[key] = DEFAULT_DB[key];
      });
      db.settings = { ...DEFAULT_DB.settings, ...db.settings, bulletin: { ...DEFAULT_DB.settings.bulletin, ...(db.settings?.bulletin || {}) } };
      passwordsRemoved = stripStoredPasswords();
    } else {
      db = JSON.parse(JSON.stringify(DEFAULT_DB));
      db.settings.schoolName = school.name;
      db.settings.bulletin.institution = school.name.toUpperCase();
      const { error: insertError } = await supabaseClient.from("school_data").insert({ school_id: school.id, data: db });
      if (insertError) throw insertError;
    }
    const subjectsNormalized = normalizeSubjectDuplicates();
    const genderReport = remoteReadOnly || typeof Utils.correctObviousStudentGenders !== "function"
      ? { corrected: [], doubtful: [] }
      : Utils.correctObviousStudentGenders(db.students);
    genderCorrectionReport = genderReport;
    remoteReady = true;
    if (passwordsRemoved || ((subjectsNormalized || genderReport.corrected.length) && !remoteReadOnly)) await flushRemoteSave();
    return db;
  }

  function setActiveSchool(id) {
    if (!schools.some((s) => s.id === id)) return false;
    activeId = id;
    sessionStorage.setItem(ACTIVE_SCHOOL_KEY, id);
    load();
    return true;
  }

  function clearActiveSchool() {
    remoteReady = false;
    remoteReadOnly = false;
    remoteRole = null;
    activeSchool = null;
    activeId = null;
    db = null;
    sessionStorage.removeItem(ACTIVE_SCHOOL_KEY);
  }

  // Crée un établissement vide avec son compte administrateur ; ne change pas l'établissement actif.
  function createSchool({ name, code, adminUsername, adminFullName }) {
    const id = Utils.uid();
    const data = JSON.parse(JSON.stringify(DEFAULT_DB));
    data.settings.schoolName = name;
    data.settings.bulletin.institution = name.toUpperCase();
    data.settings.bulletin.address = "";
    data.settings.bulletin.phone = "";
    data.settings.bulletin.logo = "";
    data.users = [{ id: Utils.uid(), username: adminUsername, role: "ADMIN", fullName: adminFullName || "Administrateur", active: true }];
    schools.push({ id, code, name });
    localStorage.setItem(SCHOOLS_KEY, JSON.stringify(schools));
    localStorage.setItem(dbKey(id), JSON.stringify(data));
    return id;
  }

  function load() {
    if (!activeId) { db = null; return null; }
    const raw = localStorage.getItem(dbKey(activeId));
    if (raw) {
      try {
        db = JSON.parse(raw);
        // ensure all collections exist (in case of future additions)
        Object.keys(DEFAULT_DB).forEach((k) => {
          if (db[k] === undefined) db[k] = DEFAULT_DB[k];
        });
        db.settings = { ...DEFAULT_DB.settings, ...db.settings, bulletin: { ...DEFAULT_DB.settings.bulletin, ...(db.settings.bulletin || {}) } };
        const passwordsRemoved = stripStoredPasswords();
        const subjectsNormalized = normalizeSubjectDuplicates();
        genderCorrectionReport = typeof Utils.correctObviousStudentGenders === "function"
          ? Utils.correctObviousStudentGenders(db.students)
          : { corrected: [], doubtful: [] };
        if ((passwordsRemoved || subjectsNormalized || genderCorrectionReport.corrected.length) && !getActiveSchool()?.demo) localStorage.setItem(dbKey(activeId), JSON.stringify(db));
      } catch (e) {
        console.error("Erreur de lecture de la base locale, réinitialisation.", e);
        db = JSON.parse(JSON.stringify(DEFAULT_DB));
      }
    } else {
      db = JSON.parse(JSON.stringify(DEFAULT_DB));
      if (getActiveSchool()?.demo) {
        seed();
        genderCorrectionReport = typeof Utils.correctObviousStudentGenders === "function"
          ? Utils.correctObviousStudentGenders(db.students)
          : { corrected: [], doubtful: [] };
      }
    }
    notify("*", "reload");
    return db;
  }

  function save() {
    if (!activeId || !db || remoteReadOnly || getActiveSchool()?.demo) return;
    if (remoteReady) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => flushRemoteSave().catch(() => Utils.toast("Erreur de synchronisation avec Supabase", "error")), 350);
      return;
    }
    localStorage.setItem(dbKey(activeId), JSON.stringify(db));
  }

  async function flushRemoteSave() {
    clearTimeout(saveTimer);
    if (!remoteReady || remoteReadOnly || !activeId || !db || getActiveSchool()?.demo) return;
    return Utils.withLoading("Synchronisation des données…", async () => {
      const data = JSON.parse(JSON.stringify(db));
      const { error } = remoteRole === "ADMIN"
        ? await supabaseClient.from("school_data").upsert({
            school_id: activeId,
            data,
            updated_at: new Date().toISOString(),
          }, { onConflict: "school_id" })
        : await supabaseClient.rpc("save_my_school_data", {
            target_code: activeSchool.code,
            new_data: data,
          });
      if (error) throw error;
    });
  }

  function all(collection) {
    return db ? db[collection] : [];
  }

  function getGenderCorrectionReport() {
    return JSON.parse(JSON.stringify(genderCorrectionReport));
  }

  function correctStudentGenders() {
    genderCorrectionReport = typeof Utils.correctObviousStudentGenders === "function"
      ? Utils.correctObviousStudentGenders(all("students"))
      : { corrected: [], doubtful: [] };
    if (genderCorrectionReport.corrected.length) save();
    return getGenderCorrectionReport();
  }

  function get(collection, id) {
    return all(collection).find((x) => x.id === id) || null;
  }

  function subjectCoefficient(classId, subjectId) {
    const assignment = (get("classes", classId)?.subjectTeachers || []).find((item) => item.subjectId === subjectId);
    const subject = get("subjects", subjectId);
    return Number(assignment?.coefficient ?? subject?.coefficient) || 1;
  }

  function insert(collection, item) {
    if (collection === "subjects") {
      const existing = findSubjectByName(item.name);
      if (existing) return existing;
    }
    if (!item.id) item.id = Utils.uid();
    db[collection].push(item);
    save();
    notify(collection, "insert", item.id);
    logMutation(collection, "insert", null, item);
    return item;
  }

  function update(collection, id, patch, { silent = false } = {}) {
    const idx = db[collection].findIndex((x) => x.id === id);
    if (idx === -1) return null;
    const before = JSON.parse(JSON.stringify(db[collection][idx]));
    db[collection][idx] = { ...db[collection][idx], ...patch };
    save();
    notify(collection, "update", id);
    if (!silent) logMutation(collection, "update", before, db[collection][idx]);
    return db[collection][idx];
  }

  function remove(collection, id) {
    const item = db[collection].find((entry) => entry.id === id);
    db[collection] = db[collection].filter((x) => x.id !== id);
    save();
    notify(collection, "remove", id);
    logMutation(collection, "remove", item, null);
  }

  function setSettings(patch) {
    const before = JSON.parse(JSON.stringify(db.settings));
    db.settings = { ...db.settings, ...patch };
    save();
    notify("settings", "update");
    logAction(`Modification des paramètres de l’établissement${mutationDetails("update", before, db.settings)}`);
  }

  function resetAll() {
    const keepUsers = db.users.filter((u) => u.role === "ADMIN");
    const keepSettings = db.settings;
    db = JSON.parse(JSON.stringify(DEFAULT_DB));
    if (getActiveSchool()?.demo) {
      db.settings.schoolName = getActiveSchool().name;
      db.settings.bulletin.institution = getActiveSchool().name;
      seed();
    } else {
      db.settings = keepSettings;
      db.users = keepUsers;
    }
    save();
    notify("*", "reset");
    logAction("Réinitialisation des données de l’établissement");
  }

  function seed() {
    const yr = db.settings.currentYear;
    const schoolStartYear = Number(String(yr).slice(0, 4)) || new Date().getFullYear();
    db.settings.bulletin.evaluationTypes = ["DEV1", "DEV2", "DEV3", "DEV4", "DEV5", "DEV6"];
    const subjectNames = [
      ["ANGLAIS", 2], ["ECM", 1], ["ETUDE DE TEXTE", 1], ["EXPRESSION ECRITE", 2],
      ["EXPRESSION ORALE", 1], ["CORRECTION ORTHOGRAPHIQUE", 1], ["HISTOIRE/GEO", 2],
      ["MATHEMATIQUES", 3], ["INFORMATIQUE", 2], ["PCT", 1], ["LEGISLATION", 1],
      ["BIOLOGIE/HYGIENE", 1], ["DESSIN TECHNIQUE", 2], ["TECHNOLOGIE", 2],
      ["EPS", 1], ["TRAVAIL MANUEL", 1], ["COUTURE", 5], ["TECHNIQUES CULINAIRES", 4],
    ];
    const subjects = subjectNames.map(([name, coefficient]) => ({ id: Utils.uid(), name, coefficient, level: "", teacherId: null, program: "" }));
    db.subjects = subjects;
    const teacherNames = [
      "NADIA MARTIN", "PAUL NGUYEN", "CLAIRE DUBOIS", "MARCELLE FOKOU", "JULIEN MOREAU", "SARAH KAMDEM",
      "THOMAS BERNARD", "AMINA DIALLO", "LOUIS PETIT", "CHLOE ROBERT", "ERIC MANGA", "MAYA LEROY",
      "ADRIEN GARCIA", "FATIMA NDIAYE", "HUGO ROUX", "ESTELLE SIMON", "KEVIN LAURENT", "INES MICHEL",
      "EMMA ANDRE", "DAVID FRANCOIS", "ROSE NGONO", "NOAH GARNIER", "LEA FAURE", "ARTHUR CHEVALIER",
      "SOPHIE MERCIER", "MALIK DUPONT", "ELISE LAMBERT", "MATHIS BONNET", "JULIA MASSON", "SAMUEL FERNANDES",
    ];
    const teachers = teacherNames.map((fullName, index) => {
      const parts = fullName.split(" ");
      return { id: Utils.uid(), matricule: "ENS-" + Utils.pad(index + 1, 3), photo: "", address: "", classes: [], firstName: parts.shift(), lastName: parts.join(" "), subjects: [], phone: "", email: "" };
    });
    db.teachers = teachers;
    subjects.forEach((subject, index) => { subject.teacherId = teachers[index % teachers.length].id; teachers[index % teachers.length].subjects.push(subject.id); });
    const classNames = ["3IEME ALL", "3IEME ESP", "4IEME ESP", "5IEME", "6IEME", "A1 COME", "A1 ELEC", "A1 ESF", "A2 COME", "A2 ELEC", "A2 ESF", "A3 ESF", "FORM 1", "FORM 2", "FORM 3"];
    const classDefinitions = classNames.map((name, index) => ({ name, level: name.split(" ")[0], mainTeacher: index % teachers.length, subjectIndexes: subjects.map((_, subjectIndex) => subjectIndex).filter((subjectIndex) => subjectIndex % 3 !== 1 || index < 5) }));
    db.classes = classDefinitions.map((definition) => ({ id: Utils.uid(), name: definition.name, level: definition.level, capacity: 40, year: yr, mainTeacherId: teachers[definition.mainTeacher].id, subjectTeachers: definition.subjectIndexes.map((index) => ({ subjectId: subjects[index].id, teacherId: subjects[index].teacherId })) }));
    db.classes.forEach((classItem) => { const teacher = teachers.find((item) => item.id === classItem.mainTeacherId); if (teacher) teacher.classes.push(classItem.id); });
    const firstNames = [
      "LUCAS", "EMMA", "NOAH", "SARAH", "LEO", "AMINA", "HUGO", "CHLOE", "INES", "ADAM",
      "MAYA", "JULIA", "MALIK", "ELISE", "ARTHUR", "LEA", "MATHIS", "ROSE", "CAMILLE", "YOUSSEF",
      "ALICE", "NATHAN", "FATOU", "GABIN", "LILA", "SAMI", "MANON", "ENZO", "AYA", "PAUL",
    ];
    const lastNames = [
      "MARTIN", "NGUYEN", "DUBOIS", "KAMDEM", "MOREAU", "DIALLO", "BERNARD", "PETIT", "ROBERT", "MANGA",
      "LEROY", "GARCIA", "NDIAYE", "ROUX", "SIMON", "FAURE", "MICHEL", "ANDRE", "LAURENT", "FOKOU",
      "MERCIER", "DUPONT", "LAMBERT", "BONNET", "MASSON", "FERNANDES", "NGONO", "GARNIER", "CHEVALIER", "MBARGA",
    ];
    const classAges = [15, 15, 14, 13, 12, 16, 16, 16, 17, 17, 17, 18, 12, 13, 14];
    const studentProfiles = db.classes.flatMap((classItem, classIndex) => Array.from({ length: 12 }, (_, classStudentIndex) => {
      const studentIndex = classIndex * 12 + classStudentIndex;
      const firstNameIndex = studentIndex % firstNames.length;
      const surnameGroup = Math.floor(studentIndex / firstNames.length);
      const lastName = lastNames[(firstNameIndex + surnameGroup) % lastNames.length];
      const age = classAges[classIndex] + (classStudentIndex % 3) - 1;
      const birthYear = schoolStartYear - age;
      const month = Utils.pad((studentIndex % 12) + 1, 2);
      const day = Utils.pad((studentIndex % 27) + 1, 2);
      const average = Math.round((8.5 + ((studentIndex * 17) % 101) / 10) * 100) / 100;
      return [lastName, firstNames[firstNameIndex], studentIndex % 2 ? "F" : "M", `${birthYear}-${month}-${day}`, classIndex, `DEMO-${Utils.pad(studentIndex + 1, 4)}`, average];
    }));
    db.students = studentProfiles.map((profile, index) => {
      const classItem = db.classes[profile[4]];
      const student = {
        id: Utils.uid(), matricule: profile[5], firstName: profile[0], lastName: profile[1],
        photo: "", gender: profile[2], dob: profile[3], pob: "Yaoundé", address: "Yaoundé",
        classId: classItem.id, year: yr, status: "actif",
        parent: { name: `Parent de ${profile[1]}`, phone: `000000${Utils.pad(index + 1, 4)}`, email: `parent${index + 1}@example.test`, address: "Yaoundé" },
        classHistory: [{ year: yr, classId: classItem.id, className: classItem.name }],
      };
      return student;
    });

    const sequencesByTerm = [
      { term: "Trimestre 1", sequences: ["Séquence 1", "Séquence 2"] },
      { term: "Trimestre 2", sequences: ["Séquence 3", "Séquence 4"] },
      { term: "Trimestre 3", sequences: ["Séquence 5"] },
    ];
    const sequenceDates = [
      `${schoolStartYear}-10-15`, `${schoolStartYear}-12-01`, `${schoolStartYear + 1}-02-01`,
      `${schoolStartYear + 1}-03-15`, `${schoolStartYear + 1}-05-15`,
    ];
    db.grades = [];
    db.students.forEach((student, studentIndex) => {
      const classItem = db.classes.find((item) => item.id === student.classId);
      classItem.subjectTeachers.forEach((assignment, subjectIndex) => {
        const average = studentProfiles[studentIndex][6];
        sequencesByTerm.forEach(({ term, sequences }) => {
          sequences.forEach((sequence) => {
            const sequenceIndex = Number(sequence.match(/\d+/)?.[0] || 1) - 1;
            const variation = ((studentIndex * 3 + subjectIndex * 5 + sequenceIndex * 7) % 9 - 4) * 0.35;
            const harmonized = Math.max(0, Math.min(20, Math.round((average + variation) * 100) / 100));
            const weeklyVariation = ((studentIndex + subjectIndex * 2 + sequenceIndex) % 5 - 2) * 0.3;
            const weekly = Math.max(0, Math.min(20, Math.round((average - variation / 2 + weeklyVariation) * 100) / 100));
            [
              { type: "DEV1", value: harmonized },
              { type: "Évaluation hebdomadaire", value: weekly },
            ].forEach(({ type, value }) => {
              db.grades.push({ id: Utils.uid(), studentId: student.id, subjectId: assignment.subjectId, classId: classItem.id, term, sequence, type, value, max: 20, date: sequenceDates[sequenceIndex], teacherId: assignment.teacherId, history: [] });
            });
          });
        });
      });
    });

    db.timetable = db.classes.flatMap((classItem, classIndex) => {
      const assignments = classItem.subjectTeachers;
      return assignments.slice(0, 4).map((assignment, slotIndex) => ({
        id: Utils.uid(), classId: classItem.id, day: ["Lundi", "Mardi", "Jeudi", "Vendredi"][slotIndex],
        start: "08:00", end: "10:00", subjectId: assignment.subjectId, teacherId: assignment.teacherId, room: `Salle ${classIndex + 1}`,
      }));
    });

    const paymentDates = [
      `${schoolStartYear}-09-15`, `${schoolStartYear}-10-15`, `${schoolStartYear}-12-10`,
      `${schoolStartYear + 1}-02-15`, `${schoolStartYear + 1}-04-15`,
    ];
    db.payments = db.students.map((student, index) => {
      const classItem = db.classes.find((item) => item.id === student.classId);
      const isTechnical = /^A[1-3]\s+(?:COME|ELEC|ESF)$/.test(classItem?.name || "");
      const items = isTechnical
        ? [
            { type: "Inscription", amount: 20000 }, { type: "Matière d'oeuvre", amount: 20000 },
            { type: "1ère tranche", amount: 30000 }, { type: "2ème tranche", amount: 25000 }, { type: "3ème tranche", amount: 20000 },
          ]
        : [
            { type: "Inscription", amount: 20000 }, { type: "1ère tranche", amount: 30000 },
            { type: "2ème tranche", amount: 25000 }, { type: "3ème tranche", amount: 20000 },
          ];
      const scenario = index % 4;
      const paidFeeCount = scenario === 0 ? items.length : scenario === 1 ? 2 : scenario === 2 ? 3 : 0;
      const transactions = items.slice(0, paidFeeCount).map((item, feeIndex) => {
        const partial = (scenario === 1 && feeIndex === 1) || (scenario === 2 && feeIndex === 2);
        return {
          id: Utils.uid(), date: paymentDates[feeIndex], amount: partial ? item.amount / 2 : item.amount,
          mode: ["Espèces", "Mobile Money", "Virement"][feeIndex % 3], receiptNo: `REC-${Utils.pad(index * 5 + feeIndex + 1, 4)}`,
          feeType: item.type,
        };
      });
      return { id: Utils.uid(), studentId: student.id, year: yr, items: items.map((item) => ({ ...item, required: true })), transactions };
    });

    const student = db.students[0];

    // Comptes de démonstration — aucun mot de passe stocké (l'authentification passe par Supabase).
    db.users = [
      { id: Utils.uid(), username: "admin", role: "ADMIN", fullName: "Administrateur Système", active: true },
      { id: Utils.uid(), username: "directeur", role: "DIRECTEUR", fullName: "Directeur de l'établissement", active: true },
      { id: Utils.uid(), username: "administration", role: "ADMINISTRATION", fullName: "Agent d'administration", active: true },
      { id: Utils.uid(), username: "prof", role: "ENSEIGNANT", fullName: teachers[0].firstName + " " + teachers[0].lastName, teacherId: teachers[0].id, active: true },
      { id: Utils.uid(), username: "parent", role: "PARENT", fullName: student.parent.name, studentIds: [student.id, db.students[1].id], active: true },
      { id: Utils.uid(), username: "eleve", role: "ELEVE", fullName: student.firstName + " " + student.lastName, studentId: student.id, active: true },
    ];
  }

  loadSchools();
  activeId = sessionStorage.getItem(ACTIVE_SCHOOL_KEY);
  if (!schools.some((s) => s.id === activeId)) activeId = null;
  load();

  return { db: () => db, load, save, flushRemoteSave, all, get, subjectCoefficient, findSubjectByName, insert, update, remove, setSettings, resetAll, logAction, getAuditLogs, subscribe, listSchools, findSchoolByCode, getActiveSchool, setActiveSchool, activateDemoSchool, activateRemoteSchool, clearActiveSchool, createSchool, getGenderCorrectionReport, correctStudentGenders };
})();
