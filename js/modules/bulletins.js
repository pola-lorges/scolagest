/**
 * Module Bulletins : génération automatique des bulletins trimestriels/semestriels,
 * moyennes par matière et générale, rang, appréciations, décision de passage, impression PDF.
 */
const Bulletins = (() => {
  const BULLETIN_GROUPS = {
    languages: "TOTAL OF LANGUAGES AND LECTURE",
    humanSocial: "TOTAL OF HUMAN AND SOCIAL SCIENCES",
    sciencesTechnology: "TOTAL OF SCIENCES AND TECHNOLOGY",
    other: "TOTAL OF OTHER SUBJECTS",
  };
  const MIDDLE_SCHOOL_GROUPS = {
    literatureCulture: "TOTAL LITTERATURE ET CULTURE GENERALE",
    universalScience: "TOTAL SCIENCE UNIVERSELLE",
    diverseEducation: "TOTAL ENSEIGNEMENT DIVERS",
  };
  const FRENCH_BULLETIN_GROUPS = {
    languages: "TOTAL DES LANGUES ET DE LA LITTERATURE",
    humanSocial: "TOTAL DES SCIENCES HUMAINES ET SOCIALES",
    sciencesTechnology: "TOTAL DES SCIENCES ET DE LA TECHNOLOGIE",
    other: "TOTAL DES AUTRES MATIERES",
  };
  const ENGLISH_BULLETIN_TEXT = {
    academicYear: "ACADEMIC YEAR", report: "STUDENT REPORT", studentName: "STUDENT NAME", studentId: "STUDENT ID",
    class: "CLASS", gender: "GENDER", birth: "DATE AND PLACE OF BIRTH", repeating: "REPEATING",
    classTeacher: "CLASS TEACHER", classSize: "CLASS SIZE", subject: "Subject", teacher: "Teacher",
    harmonized: "Harmonized assessment", weekly: "Weekly assessment", average: "Average /20", termAverage: "Term average /20", coefficient: "Coef.",
    averageCoefficient: "Average x coef.", rank: "Rank", classAverage: "Class average", markCount: "Number of marks",
    appreciation: "Appreciation", groupAverage: "Average:", overallAverage: "Overall average", classRank: "Class rank",
    overallAssessment: "Overall assessment", studentConduct: "Student conduct", satisfactory: "Satisfactory work",
    needsImprovement: "Needs improvement", councilAssessment: "Class council assessment", promotionDecision: "Promotion decision",
    promoted: "Promoted to the next class", repeat: "Repeat the class / close monitoring",
    reportNotice: "This report card is issued without erasure or alteration.", classTeacherSignature: "The class teacher",
    principalSignature: "The principal", resultsFor: "RESULTS FOR", studentAverage: "Student average",
    totalPoints: "Total points", totalCoefficients: "Total coefficients", overallRating: "Overall rating",
    averageSummary: "AVERAGE SUMMARY", classProfile: "CLASS PROFILE", averageAtLeastTen: "Average >= 10",
    yes: "Yes", no: "No", studentAchievement: "Student achievement", encouraging: "Encouraging",
    councilDecision: "Council decision", studentWork: "STUDENT WORK", parentSignature: "PARENT'S SIGNATURE",
    averageObtainedIn: "AVERAGE OBTAINED IN", subjects: "SUBJECT(S)", principal: "The Principal",
    legend: "Key: N.A. = NOT ACQUIRED, E.C.A. = EMERGING, A = ACQUIRED, A+ = FULLY ACQUIRED",
  };
  const FRENCH_BULLETIN_TEXT = {
    academicYear: "ANNEE SCOLAIRE", report: "BULLETIN DE NOTES", studentName: "NOM ET PRENOM", studentId: "MATRICULE",
    class: "CLASSE", gender: "SEXE", birth: "DATE ET LIEU DE NAISSANCE", repeating: "REDOUBLANT",
    classTeacher: "PROFESSEUR PRINCIPAL", classSize: "EFFECTIF", subject: "Matière", teacher: "Enseignant",
    harmonized: "Evaluation harmonisée", weekly: "Evaluation hebdomadaire", average: "Moyenne /20", termAverage: "Moyenne trimestrielle /20", coefficient: "Coef.",
    averageCoefficient: "Moyenne x coef.", rank: "Rang", classAverage: "Moyenne de classe", markCount: "Nombre de notes",
    appreciation: "Appréciation", groupAverage: "Moyenne :", overallAverage: "Moyenne générale", classRank: "Rang de classe",
    overallAssessment: "Appréciation générale", studentConduct: "Conduite de l'élève", satisfactory: "Travail satisfaisant",
    needsImprovement: "Doit améliorer son travail", councilAssessment: "Appréciation du conseil de classe", promotionDecision: "Décision du conseil",
    promoted: "Admis(e) en classe supérieure", repeat: "Redoublement / à surveiller",
    reportNotice: "Ce bulletin est délivré sans rature ni surcharge.", classTeacherSignature: "Le professeur principal",
    principalSignature: "Le chef d'établissement", resultsFor: "RESULTATS DU", studentAverage: "Moyenne de l'élève",
    totalPoints: "Total des points", totalCoefficients: "Total des coefficients", overallRating: "Appréciation générale",
    averageSummary: "RAPPEL DES MOYENNES", classProfile: "PROFIL DE LA CLASSE", averageAtLeastTen: "Moyenne >= 10",
    yes: "Oui", no: "Non", studentAchievement: "Travail de l'élève", encouraging: "Encourageant",
    councilDecision: "Décision du conseil", studentWork: "TRAVAIL DE L'ELEVE", parentSignature: "SIGNATURE DU PARENT",
    averageObtainedIn: "A LA MOYENNE DANS", subjects: "MATIERE(S)", principal: "Le Principal",
    legend: "Légende : NA = NON ACQUIS, ECA = EN COURS D'ACQUISITION, A = ACQUIS, A+ = PARFAITEMENT ACQUIS",
  };
  const BULLETIN_SUBJECT_ORDER = [
    "ENGLISH LANGUAGE", "ENGLISH LITERATURE", "ENGLISH LITTERATURE", "FRENCH",
    "CITIZENSHIP", "CITYZENSHIP", "HOME ECONOMICS", "GEOGRAPHY", "HISTORY",
    "MATHEMATICS", "MATH", "MATHS", "BIOLOGY", "ICT COMPUTER SCIENCE", "ICT", "COMPUTER SCIENCE", "PHYSICS", "CHEMISTRY", "CHEMESTRY",
    "MANUAL LABOR", "MANUAL LABOUR", "SPORTS PES",
  ];
  const FORM3_BULLETIN_GROUPS = {
    competence: "TOTAL OF COMPETENCE GENERALE",
    languages: "TOTAL OF LANGUAGES AND LECTURE",
    humanSocial: "TOTAL OF HUMAN AND SOCIAL SCIENCES",
    sciencesTechnology: "TOTAL OF SCIENCES AND TECHNOLOGY",
    other: "TOTAL OF OTHER SUBJECTS",
  };

  function normalizedLabel(value) {
    return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  }

  function finiteAverage(value) {
    if (value === null || value === undefined || value === "") return null;
    const normalized = typeof value === "string" ? value.trim().replace(",", ".") : value;
    const number = Number(normalized);
    return Number.isFinite(number) ? number : null;
  }

  function formatAverage(value, withScale = false) {
    const number = finiteAverage(value);
    if (number === null) return "-";
    return number.toFixed(2).replace(".", ",") + (withScale ? " / 20" : "");
  }

  function postalAddress(value, fallback = "YDE", english = false) {
    const raw = String(value || fallback || "").trim();
    const cleaned = raw.replace(/^(?:B\.?\s*P\.?|P\.?\s*O\.?\s*BOX)\s*[:.-]?\s*/i, "").trim();
    return `${english ? "P.O. BOX" : "B.P."} : ${cleaned || fallback}`;
  }

  function isEnglishClass(className) {
    const words = normalizedLabel(className).split(" ");
    return words.some((word) => /^FORM[1-4]$/.test(word)) || (words.includes("FORM") && words.some((word) => ["1", "2", "3", "4"].includes(word)));
  }

  function isForm2Class(className) {
    const words = normalizedLabel(className).split(" ");
    return words.some((word) => /^FORM2$/.test(word)) || (words.includes("FORM") && words.includes("2"));
  }

  function isForm3Class(className) {
    const words = normalizedLabel(className).split(" ");
    return words.some((word) => /^FORM3$/.test(word)) || (words.includes("FORM") && words.includes("3"));
  }

  function esfProfile(className) {
    const words = normalizedLabel(className).split(" ");
    if (!words.includes("ESF")) return null;
    return { groups: MIDDLE_SCHOOL_GROUPS, language: null, level: words.find((word) => /^A[1-3]$/.test(word) || /^[1-3](ERE|EME)?$/.test(word))?.[1] || null };
  }

  function bulletinTextForClass(className) {
    return isEnglishClass(className) ? ENGLISH_BULLETIN_TEXT : FRENCH_BULLETIN_TEXT;
  }

  function middleSchoolProfile(className) {
    const classWords = normalizedLabel(className).split(" ");
    const grade = classWords.find((word) => /^(2ND(E)?|3|4|5|6)(E|EME)?$/.test(word));
    if (!grade) return null;
    const level = grade.startsWith("2") ? "2"
      : grade.startsWith("3") ? "3"
        : grade.startsWith("4") ? "4"
          : grade.startsWith("5") ? "5"
            : "6";
    const language = ["2", "3", "4"].includes(level) && classWords.includes("ESP")
      ? "SPANISH"
      : ["2", "3", "4"].includes(level) && classWords.includes("ALL")
        ? "GERMAN"
        : null;
    return { groups: MIDDLE_SCHOOL_GROUPS, language, level };
  }

  function form3Profile(className) {
    if (!isForm3Class(className)) return null;
    const classWords = normalizedLabel(className).split(" ");
    return { groups: FORM3_BULLETIN_GROUPS, language: null, level: "3" };
  }

  function technicalProfile(className) {
    const words = normalizedLabel(className).split(" ");
    if (words.includes("ESCOM")) return { groups: MIDDLE_SCHOOL_GROUPS, type: "escom" };
    if (words.includes("ELEC") || words.includes("ELECTRICITE")) return { groups: MIDDLE_SCHOOL_GROUPS, type: "electricity" };
    if (words.includes("COME") || words.includes("IH")) return { groups: MIDDLE_SCHOOL_GROUPS, type: "ih" };
    return null;
  }

  function technicalLiteratureSubject(normalized) {
    return [
      "ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE",
      "EXPRESSION ECRITE", "ETUDE DE TEXTE", "EXPRESSION ORALE", "ECM", "EDUCATION CIVIQUE ET MORALE",
    ].includes(normalized);
  }

  function technicalScienceSubject(normalized) {
    return ["MATHEMATIQUE", "MATHEMATIQUES", "MATHEMATICS", "MATH", "INFORMATIQUE", "ICT", "COMPUTER SCIENCE"].includes(normalized)
      || normalized.includes("COMPUTER SCIENCE");
  }

  function subjectGroup(name, className) {
    const normalized = normalizedLabel(name);
    const technical = technicalProfile(className);
    if (technical) {
      if (technicalLiteratureSubject(normalized)) return "literatureCulture";
      if (technical.type === "escom" && ["HISTOIRE GEO", "HISTOIRE GEOGRAPHIE", "HISTOIRE"].includes(normalized)) return "literatureCulture";
      if (technicalScienceSubject(normalized)) return "universalScience";
      return "diverseEducation";
    }
    if (esfProfile(className)) {
      if (["ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE", "EXPRESSION ECRITE", "ETUDE DE TEXTE", "EXPRESSION ORALE", "ECM", "EDUCATION CIVIQUE ET MORALE"].includes(normalized)) return "literatureCulture";
      if (["MATHEMATIQUE", "MATHEMATIQUES", "MATHEMATICS", "MATH", "INFORMATIQUE", "ICT", "COMPUTER SCIENCE"].includes(normalized) || normalized.includes("COMPUTER SCIENCE")) return "universalScience";
      return "diverseEducation";
    }
    if (isForm2Class(className)) {
      if (["ENGLISH LANGUAGE", "ENGLISH LITERATURE", "ENGLISH LITTERATURE", "FRENCH"].includes(normalized)) return "languages";
      if (["CITIZENSHIP", "CITYZENSHIP", "HOME ECONOMICS", "GEOGRAPHY", "HISTORY"].includes(normalized)) return "humanSocial";
      if (["MATH", "MATHS", "MATHEMATICS", "BIOLOGY", "PHYSICS", "CHEMISTRY", "CHEMESTRY"].includes(normalized) || normalized.includes("ICT") || normalized.includes("COMPUTER SCIENCE")) return "sciencesTechnology";
      return "other";
    }
    if (isForm3Class(className)) {
      if (["COMMERCE", "ECONOMICS", "ECONOMIC", "ECONOMIE"].includes(normalized)) return "competence";
      if (["ENGLISH LANGUAGE", "ENGLISH LITERATURE", "ENGLISH LITTERATURE", "FRENCH"].includes(normalized)) return "languages";
      if (["CITIZENSHIP", "CITYZENSHIP", "HOME ECONOMICS", "GEOGRAPHY", "HISTORY"].includes(normalized)) return "humanSocial";
      if (["MATH", "MATHS", "MATHEMATICS", "BIOLOGY", "PHYSICS", "CHEMISTRY", "CHEMESTRY"].includes(normalized) || normalized.includes("ICT") || normalized.includes("COMPUTER SCIENCE")) return "sciencesTechnology";
      return "other";
    }
    const profile = middleSchoolProfile(className);
    if (!profile) {
      if (["ENGLISH LANGUAGE", "ENGLISH LITERATURE", "ENGLISH LITTERATURE", "FRENCH"].includes(normalized)) return "languages";
      if (["CITIZENSHIP", "CITYZENSHIP", "HOME ECONOMICS", "GEOGRAPHY", "HISTORY"].includes(normalized)) return "humanSocial";
      if (["MATH", "MATHS", "MATHEMATICS", "BIOLOGY", "PHYSICS", "CHEMISTRY", "CHEMESTRY"].includes(normalized) || normalized.includes("ICT") || normalized.includes("COMPUTER SCIENCE")) return "sciencesTechnology";
      return "other";
    }
    if (profile.level === "2") {
      if (["ANGLAIS", "ENGLISH", "LITTERATURE", "LITERATURE", "LANGUE FRANCAISE", "FRENCH", "FRANCAIS", "HISTOIRE", "GEOGRAPHIE", "ECM", "EDUCATION CIVIQUE ET MORALE"].includes(normalized)) return "literatureCulture";
      if (profile.language === "SPANISH" && ["ESPAGNOL", "SPANISH"].includes(normalized)) return "literatureCulture";
      if (profile.language === "GERMAN" && ["ALLEMAND", "GERMAN"].includes(normalized)) return "literatureCulture";
    } else {
      if (["ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE", "EXPRESSION ECRITE", "ETUDE DE TEXTE", "EXPRESSION ORALE", "HISTOIRE", "GEOGRAPHIE", "ECM", "EDUCATION CIVIQUE ET MORALE"].includes(normalized)) return "literatureCulture";
      if (profile.language === "SPANISH" && ["ESPAGNOL", "SPANISH"].includes(normalized)) return "literatureCulture";
      if (profile.language === "GERMAN" && ["ALLEMAND", "GERMAN"].includes(normalized)) return "literatureCulture";
    }
    if (["MATHEMATIQUE", "MATHEMATIQUES", "MATHEMATICS", "MATH", "SCIENCES DE LA VIE ET DE LA TERRE", "SVT", "INFORMATIQUE", "COMPUTER SCIENCE", "ICT"].includes(normalized) || normalized.includes("COMPUTER SCIENCE")) return "universalScience";
    return "diverseEducation";
  }

  function subjectOrderForClass(className) {
    const technical = technicalProfile(className);
    if (technical?.type === "ih") {
      return [
        "ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE", "ETUDE DE TEXTE", "EXPRESSION ECRITE", "EXPRESSION ORALE", "ECM", "EDUCATION CIVIQUE ET MORALE",
        "MATHEMATIQUES", "MATHEMATIQUE", "MATHEMATICS", "MATH", "INFORMATIQUE", "ICT", "COMPUTER SCIENCE",
        "EPS", "TRAVAIL MANUEL", "COUPE", "COUTURE", "DESSIN DE MODE", "DESSIN TECHNIQUE", "HYGIENE", "MEFOR", "PCT", "TECHNOLOGIE",
      ];
    }
    if (technical?.type === "electricity") {
      return [
        "ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE", "ETUDE DE TEXTE", "EXPRESSION ECRITE", "EXPRESSION ORALE", "ECM", "EDUCATION CIVIQUE ET MORALE",
        "MATHEMATIQUES", "MATHEMATIQUE", "MATHEMATICS", "MATH", "INFORMATIQUE", "ICT", "COMPUTER SCIENCE",
        "EPS", "TRAVAIL MANUEL", "CIRCUIT ELECTRIQUE", "CIRCUITS ELECTRIQUES", "DESSIN TECHNIQUE", "ESSAIE ET MESURE", "ESSAI ET MESURE", "HYGIENE", "IERC", "MACHINE", "MEFOR", "PCT", "SCHEMA", "TECHNOLOGIE",
      ];
    }
    if (technical?.type === "escom") {
      return [
        "ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE", "ETUDE DE TEXTE", "EXPRESSION ECRITE", "EXPRESSION ORALE", "ECM", "EDUCATION CIVIQUE ET MORALE", "HISTOIRE GEO", "HISTOIRE GEOGRAPHIE", "HISTOIRE",
        "MATHEMATIQUES", "MATHEMATIQUE", "MATHEMATICS", "MATH", "INFORMATIQUE", "ICT", "COMPUTER SCIENCE",
        "BUREAUTIQUE", "COMMERCE", "COMPTABILITE", "EPS", "HYGIENE", "OTA", "PRISE RAPIDE DE PAROLE", "REDACTION PROFESSIONNELLE", "TRAVAIL MANUEL",
      ];
    }
    if (esfProfile(className)) {
      return [
        "ANGLAIS", "ENGLISH", "CORRECTION ORTHOGRAPHIQUE", "CORECTION ORTHOGRAPHIQUE", "ETUDE DE TEXTE", "EXPRESSION ECRITE", "EXPRESSION ORALE", "ECM", "EDUCATION CIVIQUE ET MORALE",
        "MATHEMATIQUES", "MATHEMATIQUE", "MATHEMATICS", "MATH", "INFORMATIQUE", "ICT", "COMPUTER SCIENCE",
        "EPS", "TRAVAIL MANUEL", "EAD", "HISTOIRE", "GEOGRAPHIE", "HISTOIRE GEO", "HISTOIRE GEOGRAPHIE", "HISTOIRE GEOGRAPHIE GEO", "HYGIENE", "LEGISLATION", "MARKETING", "NUTRITION", "PGD", "SEL", "TECHNIQUE CULINAIRE", "TECHNIQUES CULINAIRES",
      ];
    }
    if (isForm2Class(className)) {
      return [
        "ENGLISH LANGUAGE", "ENGLISH LITERATURE", "ENGLISH LITTERATURE", "FRENCH",
        "CITIZENSHIP", "CITYZENSHIP", "HOME ECONOMICS", "GEOGRAPHY", "HISTORY",
        "MATHEMATICS", "MATH", "MATHS", "BIOLOGY", "ICT", "ICT COMPUTER SCIENCE", "COMPUTER SCIENCE", "PHYSICS", "CHEMISTRY", "CHEMESTRY",
        "MANUAL LABOR", "MANUAL LABOUR", "SPORTS PES",
      ];
    }
    if (isForm3Class(className)) {
      return [
        "COMMERCE", "ECONOMIC", "ECONOMICS", "ECONOMIE",
        "ENGLISH LANGUAGE", "ENGLISH LITERATURE", "ENGLISH LITTERATURE", "FRENCH",
        "CITIZENSHIP", "CITYZENSHIP", "HOME ECONOMICS", "GEOGRAPHY", "HISTORY",
        "MATHEMATICS", "MATH", "MATHS", "BIOLOGY", "ICT", "ICT COMPUTER SCIENCE", "COMPUTER SCIENCE", "PHYSICS", "CHEMISTRY", "CHEMESTRY",
        "MANUAL LABOR", "MANUAL LABOUR", "SPORTS PES",
      ];
    }
    const profile = middleSchoolProfile(className);
    if (!profile) return BULLETIN_SUBJECT_ORDER;
    if (profile.level === "2") {
      const languageSubjects = profile.language === "SPANISH" ? ["ANGLAIS", "ENGLISH", "LITTERATURE", "LITERATURE", "LANGUE FRANCAISE", "FRANCAIS", "ESPAGNOL", "SPANISH"]
        : ["ANGLAIS", "ENGLISH", "LITTERATURE", "LITERATURE", "LANGUE FRANCAISE", "FRANCAIS", "ALLEMAND", "GERMAN"];
      return [...languageSubjects, "HISTOIRE", "GEOGRAPHIE", "ECM", "EDUCATION CIVIQUE ET MORALE", "MATHEMATIQUES", "MATHEMATIQUE", "MATHEMATICS", "MATH", "SVT", "SCIENCES DE LA VIE ET DE LA TERRE", "INFORMATIQUE", "EPS", "TRAVAIL MANUEL"];
    }
    const languageSubjects = profile.language === "SPANISH" ? ["ANGLAIS", "ENGLISH", "ESPAGNOL", "SPANISH"]
      : profile.language === "GERMAN" ? ["ANGLAIS", "ENGLISH", "ALLEMAND", "GERMAN"]
        : ["ANGLAIS", "ENGLISH"];
    return [...languageSubjects, "CORRECTION ORTHOGRAPHIQUE", "EXPRESSION ECRITE", "ETUDE DE TEXTE", "EXPRESSION ORALE", "HISTOIRE", "GEOGRAPHIE", "ECM", "EDUCATION CIVIQUE ET MORALE", "MATHEMATIQUES", "MATHEMATIQUE", "MATHEMATICS", "MATH", "SVT", "SCIENCES DE LA VIE ET DE LA TERRE", "INFORMATIQUE", "EPS", "TRAVAIL MANUEL"];
  }

  function compareBulletinSubjects(left, right, className) {
    const leftName = normalizedLabel(left.subj?.name || left.subject?.name);
    const rightName = normalizedLabel(right.subj?.name || right.subject?.name);
    if (technicalProfile(className)?.type === "electricity") {
      if (leftName === "EXPRESSION ECRITE" && rightName === "ETUDE DE TEXTE") return -1;
      if (leftName === "ETUDE DE TEXTE" && rightName === "EXPRESSION ECRITE") return 1;
    }
    const subjectOrder = subjectOrderForClass(className);
    const leftOrder = subjectOrder.indexOf(leftName);
    const rightOrder = subjectOrder.indexOf(rightName);
    const leftIndex = leftOrder < 0 ? subjectOrder.length : leftOrder;
    const rightIndex = rightOrder < 0 ? subjectOrder.length : rightOrder;
    return leftIndex - rightIndex || leftName.localeCompare(rightName);
  }

  function ordinalRank(rank, english = true) {
    if (rank <= 0) return "-";
    if (!english) return rank === 1 ? "1er" : rank + "e";
    const remainder = rank % 100;
    const suffix = remainder >= 11 && remainder <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" }[rank % 10] || "th");
    return rank + suffix;
  }

  function displayPeriod(period, english = true) {
    if (!english) return String(period || "");
    return String(period || "").replace(/^trimestre\s+/i, "Term ").replace(/^séquence\s+/i, "Sequence ");
  }

  function displayGender(gender, english = true) {
    const normalized = String(gender || "").toLowerCase();
    if (!english) {
      if (["m", "male", "masculin", "homme"].includes(normalized)) return "Masculin";
      if (["f", "female", "féminin", "feminin", "femme"].includes(normalized)) return "Féminin";
      return gender || "-";
    }
    if (["m", "masculin", "homme"].includes(normalized)) return "Male";
    if (["f", "féminin", "feminin", "femme"].includes(normalized)) return "Female";
    return gender || "-";
  }

  function institutionNames(bulletinSettings, settings) {
    const french = bulletinSettings.institution || settings.schoolName;
    const english = String(french || "").replace(/^FONDATION SCOLAIRE\s+(.+)$/i, "$1 FOUNDATION SCHOOL");
    return { french, english: english || french };
  }

  function bulletinLogoSource(bulletinSettings) {
    const logo = bulletinSettings.logo || "";
    if (logo === "assets/logo-etablissement.jpg") return logo;
    return Utils.safeImageSrc(logo);
  }

  function canAccessStudent(studentId) {
    const scoped = Auth.scopedStudentIds();
    return !scoped || scoped.includes(studentId);
  }

  function canAccessClass(classId) {
    const scoped = Auth.scopedStudentIds();
    return !scoped || Storage.all("students").some((student) => scoped.includes(student.id) && student.classId === classId);
  }

  function sameCouncilId(left, right) {
    return left !== null && left !== undefined && right !== null && right !== undefined && String(left).trim() === String(right).trim();
  }

  function normalizeCouncilYear(year) {
    return String(year || "").replace(/\s+/g, "").toLowerCase();
  }

  function isActiveCouncilStudent(student) {
    return Boolean(student) && !/inact|archiv|radi|d[eé]sactiv|transf[eé]r|renvoy/i.test(normalizedLabel(student.status));
  }

  function councilStudentBelongsToClass(student, classItem, year = "") {
    if (!student || !classItem) return false;
    const wantedYear = normalizeCouncilYear(year);
    const classYear = normalizeCouncilYear(classItem.year);
    const studentYear = normalizeCouncilYear(student.year);
    const directMatch = sameCouncilId(student.classId, classItem.id);
    const historyMatch = (student.classHistory || []).some((entry) => sameCouncilId(entry?.classId, classItem.id) && (!wantedYear || normalizeCouncilYear(entry?.year) === wantedYear));
    if (!directMatch && !historyMatch) return false;
    if (!wantedYear) return true;
    if (classYear === wantedYear || studentYear === wantedYear) return true;
    return historyMatch && (!classYear || !studentYear);
  }

  function councilStudentsForClass(classItem, year = "", scoped = null) {
    return Storage.all("students").filter((student) => isActiveCouncilStudent(student)
      && councilStudentBelongsToClass(student, classItem, year)
      && (!scoped || scoped.some((studentId) => sameCouncilId(studentId, student.id))));
  }

  function eligibleCouncilClasses(classes, year = "", scoped = null) {
    return classes.filter((classItem) => councilStudentsForClass(classItem, year, scoped).length > 0);
  }

  function render(container) {
    const scoped = Auth.scopedStudentIds();
    const classes = Storage.all("classes").filter((c) => {
      if (!scoped) return true;
      return Storage.all("students").some((s) => scoped.includes(s.id) && s.classId === c.id);
    }).sort(compareCouncilClasses);
    const councilClasses = eligibleCouncilClasses(classes, "", scoped);
    const councilYears = [...new Set([Storage.db().settings.currentYear, ...councilClasses.map((classItem) => classItem.year).filter(Boolean)])];
    container.innerHTML = `
      <div class="panel">
        <div class="toolbar">
          <select id="bClass" ${scoped && classes.length <= 1 ? "disabled" : ""}>${classes.map((c) => `<option value="${c.id}">${Utils.escapeHtml(c.name)}</option>`).join("") || "<option>Aucune classe</option>"}</select>
          <select id="bTerm">${Grades.TERMS.map((t) => `<option value="${t}" ${t === Storage.db().settings.currentTerm ? "selected" : ""}>${t}</option>`).join("")}</select>
          <select id="bSequence" aria-label="Séquence"></select>
          <select id="bStudent" ${scoped && scoped.length <= 1 ? "disabled" : ""}></select>
          <span class="spacer"></span>
          <button class="btn btn-secondary" id="btnDownloadSequence">⬇️ Bulletin séquentiel PDF</button>
          <button class="btn btn-secondary" id="btnDownloadTerm">⬇️ Bulletin trimestriel PDF</button>
          ${!scoped ? `<button class="btn btn-secondary" id="btnDownloadSequenceAll">⬇️ Bulletins séquentiels (classe)</button><button class="btn btn-secondary" id="btnDownloadTermAll">⬇️ Bulletins trimestriels (classe)</button>` : ""}
          ${!scoped ? `<button class="btn btn-secondary" id="btnHonorAll">🏅 Tous les tableaux d'honneur</button>` : ""}
          <button class="btn btn-secondary" id="btnHonorRoll">🏅 Tableau d'honneur</button>
          <button class="btn" id="btnGenerate">👁️ Aperçu du bulletin</button>
        </div>
        ${!scoped ? `
        <div class="toolbar" style="padding-top:12px;border-top:1px solid var(--border);align-items:end;">
          <div class="field"><label>Conseil : année scolaire</label><select id="bCouncilYear">${councilYears.map((year) => `<option value="${Utils.escapeHtml(year || "")}" ${year === Storage.db().settings.currentYear ? "selected" : ""}>${Utils.escapeHtml(year || "-")}</option>`).join("") || "<option>-</option>"}</select></div>
          <div class="field"><label>Période du PV</label><select id="bCouncilPeriodType"><option value="sequence">Séquence sélectionnée</option><option value="term">Trimestre sélectionné</option></select></div>
          <div class="field"><label>Portée d'impression</label><select id="bCouncilScope"><option value="all">Tout l'établissement</option><option value="section">Par section d'enseignement</option><option value="cycle">Par cycle</option><option value="specialty">Par filière / spécialité</option><option value="class">Par classe unique</option></select></div>
          <div class="field" id="bCouncilTargetWrap"><label id="bCouncilTargetLabel">Choix</label><select id="bCouncilTarget"></select></div>
          <button class="btn" id="btnCouncilPdf" ${councilClasses.length ? "" : "disabled"}>📄 Générer Conseil de Classe (PDF)</button>
        </div>` : ""}
        <div id="bulletinArea"></div>
      </div>
    `;
    const classSel = container.querySelector("#bClass");
    const termSel = container.querySelector("#bTerm");
    const sequenceSel = container.querySelector("#bSequence");
    const studentSel = container.querySelector("#bStudent");
    const councilScope = container.querySelector("#bCouncilScope");
    const councilTarget = container.querySelector("#bCouncilTarget");
    const councilTargetWrap = container.querySelector("#bCouncilTargetWrap");

    function refreshSequences() {
      sequenceSel.innerHTML = Grades.sequencesForTerm(termSel.value).map((sequence) => `<option value="${sequence}">${sequence}</option>`).join("");
    }

    function refreshStudents() {
      const students = Storage.all("students").filter((s) => s.classId === classSel.value && (!scoped || scoped.includes(s.id))).sort(Utils.comparePeople);
      studentSel.innerHTML = students.map((s) => `<option value="${s.id}">${Utils.escapeHtml(s.firstName + " " + s.lastName)}</option>`).join("") || "<option>Aucun élève</option>";
    }

    function refreshCouncilTargets() {
      if (!councilScope || !councilTarget) return;
      const scope = councilScope.value || "all";
      const year = container.querySelector("#bCouncilYear")?.value;
      const eligible = filterCouncilClasses(councilClasses, { year, scope: "all" });
      let options = [];
      let label = "Choix";
      if (scope === "section") {
        label = "Section";
        options = [...new Set(eligible.map((item) => classifyCouncilClass(item).section))].map((value) => ({ value, label: `Enseignement ${value}` }));
      } else if (scope === "cycle") {
        label = "Cycle";
        options = [...new Set(eligible.map((item) => { const profile = classifyCouncilClass(item); return `${profile.section}|${profile.cycle}`; }))].map((value) => {
          const [section, cycle] = value.split("|"); return { value, label: `${cycle} — Enseignement ${section}` };
        });
      } else if (scope === "specialty") {
        label = "Filière / spécialité";
        options = [...new Set(eligible.filter((item) => classifyCouncilClass(item).section === "Technique").map((item) => classifyCouncilClass(item).specialty))].map((value) => ({ value, label: value }));
      } else if (scope === "class") {
        label = "Classe";
        options = eligible.map((item) => ({ value: item.id, label: item.name }));
      }
      councilTarget.innerHTML = options.map((option) => `<option value="${Utils.escapeHtml(option.value)}">${Utils.escapeHtml(option.label)}</option>`).join("") || "<option value=\"\">Aucun choix disponible</option>";
      councilTarget.disabled = options.length === 0;
      if (councilTargetWrap?.style) councilTargetWrap.style.display = scope === "all" ? "none" : "";
      const targetLabel = container.querySelector("#bCouncilTargetLabel");
      if (targetLabel) targetLabel.textContent = label;
    }
    refreshSequences();
    refreshStudents();
    refreshCouncilTargets();
    classSel.addEventListener("change", refreshStudents);
    termSel.addEventListener("change", refreshSequences);
    councilScope?.addEventListener("change", refreshCouncilTargets);
    container.querySelector("#bCouncilYear")?.addEventListener("change", refreshCouncilTargets);
    container.querySelector("#btnCouncilPdf")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération du procès-verbal…", async () => {
      await downloadCouncilPdf({
        year: container.querySelector("#bCouncilYear")?.value || Storage.db().settings.currentYear,
        term: termSel.value, sequence: sequenceSel.value,
        periodType: container.querySelector("#bCouncilPeriodType")?.value || "sequence",
        scope: councilScope?.value || "all", target: councilTarget?.value || "",
      });
    }));
    container.querySelector("#btnGenerate")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Préparation de l’aperçu…", async () => {
      if (!studentSel.value) return Utils.toast("Aucun élève sélectionné", "error");
      renderBulletin(studentSel.value, classSel.value, termSel.value, sequenceSel.value);
    }));
    container.querySelector("#btnDownloadSequence")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération du PDF…", async () => {
      if (!studentSel.value) return Utils.toast("Aucun élève sélectionné", "error");
      await downloadBulletinPdf(studentSel.value, classSel.value, termSel.value, sequenceSel.value, "sequence");
    }));
    container.querySelector("#btnDownloadTerm")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération du PDF…", async () => {
      if (!studentSel.value) return Utils.toast("Aucun élève sélectionné", "error");
      await downloadBulletinPdf(studentSel.value, classSel.value, termSel.value, sequenceSel.value, "term");
    }));
    container.querySelector("#btnDownloadSequenceAll")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération des bulletins…", async () => {
      await downloadClassBulletins(classSel.value, termSel.value, sequenceSel.value, "sequence");
    }));
    container.querySelector("#btnDownloadTermAll")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération des bulletins…", async () => {
      await downloadClassBulletins(classSel.value, termSel.value, sequenceSel.value, "term");
    }));
    container.querySelector("#btnHonorRoll")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération du tableau d’honneur…", async () => {
      if (!studentSel.value) return Utils.toast("Aucun élève sélectionné", "error");
      await downloadHonorRoll(studentSel.value, classSel.value, termSel.value);
    }));
    container.querySelector("#btnHonorAll")?.addEventListener("click", (event) => Utils.withButtonLoading(event.currentTarget, "Génération des tableaux d’honneur…", async () => {
      await downloadClassHonorRolls(classSel.value, termSel.value);
    }));
  }

  function appreciationFromAvg(avg, english = true) {
    if (avg === null) return "-";
    if (avg >= 16) return "Excellent";
    if (avg >= 14) return english ? "Very good" : "Très bien";
    if (avg >= 12) return english ? "Good" : "Bien";
    if (avg >= 10) return english ? "Fair" : "Assez bien";
    return english ? "Insufficient" : "Insuffisant";
  }

  function evaluationCategory(type) {
    const categories = Storage.db().settings.bulletin?.evaluationCategories || {};
    const saved = categories[type];
    if (saved === "weekly" || saved === "harmonized") return saved;
    return /hebdo|weekly/i.test(type) ? "weekly" : "harmonized";
  }

  function categoryAverage(grades, category) {
    const values = grades.filter(validGrade).filter((grade) => evaluationCategory(grade.type) === category).map((grade) => {
      const value = Number(grade.value);
      const max = Number(grade.max);
      return Number.isFinite(value) && Number.isFinite(max) && max > 0 ? (value / max) * 20 : null;
    }).filter((value) => value !== null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  }

  function validGrade(grade) {
    const value = Number(grade.value);
    const max = Number(grade.max);
    return grade.value !== "" && grade.value !== null && grade.value !== undefined && grade.max !== "" && grade.max !== null && grade.max !== undefined && Number.isFinite(value) && Number.isFinite(max) && max > 0;
  }

  function termSubjectAverage(studentId, subjectId, term) {
    const sequences = Grades.sequencesForTerm(term);
    const averages = sequences
      .map((sequence) => Grades.studentAverageForSubject(studentId, subjectId, term, sequence))
      .filter((average) => average !== null);
    return averages.length ? averages.reduce((sum, average) => sum + average, 0) / averages.length : null;
  }

  function termGeneralAverage(studentId, classId, term) {
    const classItem = Storage.get("classes", classId);
    const subjects = Storage.all("subjects").filter((subject) => (classItem?.subjectTeachers || []).some((assignment) => assignment.subjectId === subject.id));
    let points = 0;
    let coefficients = 0;
    subjects.forEach((subject) => {
      const average = termSubjectAverage(studentId, subject.id, term);
      if (average === null) return;
      const coefficient = Storage.subjectCoefficient(classId, subject.id);
      points += average * coefficient;
      coefficients += coefficient;
    });
    return coefficients ? points / coefficients : null;
  }

  function termClassRanking(classId, term) {
    return Storage.all("students").filter((student) => student.classId === classId)
      .map((student) => ({ student, avg: termGeneralAverage(student.id, classId, term) }))
      .filter((entry) => entry.avg !== null)
      .sort((left, right) => right.avg - left.avg);
  }

  function termClassAverageForSubject(classId, subjectId, term) {
    const averages = Storage.all("students").filter((student) => student.classId === classId)
      .map((student) => termSubjectAverage(student.id, subjectId, term))
      .filter((average) => average !== null);
    return averages.length ? averages.reduce((sum, average) => sum + average, 0) / averages.length : null;
  }

  function termClassRankingForSubject(classId, subjectId, term) {
    return Storage.all("students").filter((student) => student.classId === classId)
      .map((student) => ({ student, avg: termSubjectAverage(student.id, subjectId, term) }))
      .filter((entry) => entry.avg !== null)
      .sort((left, right) => right.avg - left.avg);
  }

  function buildBulletinHtml(studentId, classId, term, sequence) {
    const s = Storage.get("students", studentId);
    const c = Storage.get("classes", classId);
    const settings = Storage.db().settings;
    const bulletinSettings = settings.bulletin || {};
    const institution = institutionNames(bulletinSettings, settings);
    const logoSrc = bulletinLogoSource(bulletinSettings);
    const studentPhotoSrc = Utils.safeImageSrc(s.photo, Students.placeholderPhoto());
    const scoped = Auth.scopedStudentIds();
    const english = isEnglishClass(c?.name);
    const text = bulletinTextForClass(c?.name);
    const groupLabels = form3Profile(c?.name)?.groups || technicalProfile(c?.name)?.groups || esfProfile(c?.name)?.groups || middleSchoolProfile(c?.name)?.groups || (english ? BULLETIN_GROUPS : FRENCH_BULLETIN_GROUPS);
    const subjectIds = (c?.subjectTeachers || []).map((st) => st.subjectId);
    const subjects = Storage.all("subjects").filter((sub) => subjectIds.includes(sub.id)).sort((a, b) => Utils.compareFrenchNames(a.name, b.name));
    const teachers = [...Storage.all("teachers")].sort(Utils.comparePeople);
    const classStudents = scoped ? [] : Storage.all("students").filter((student) => student.classId === classId);
    const mainTeacher = teachers.find((teacher) => teacher.id === c?.mainTeacherId);

    const rows = subjects.map((subj) => {
      const avg = Grades.studentAverageForSubject(studentId, subj.id, term, sequence);
      const st = (c.subjectTeachers || []).find((x) => x.subjectId === subj.id);
      const teacher = teachers.find((t) => t.id === st?.teacherId);
      const grades = Storage.all("grades").filter((grade) => grade.studentId === studentId && grade.subjectId === subj.id && grade.term === term && Grades.gradeSequence(grade) === sequence).filter(validGrade);
      return { subj, avg, teacher, grades, coefficient: Storage.subjectCoefficient(classId, subj.id), harmonizedAverage: categoryAverage(grades, "harmonized"), weeklyAverage: categoryAverage(grades, "weekly") };
    });
    const rowsByGroup = Object.fromEntries(Object.keys(groupLabels).map((group) => [group, rows.filter((row) => subjectGroup(row.subj.name, c?.name) === group).sort((a, b) => compareBulletinSubjects(a, b, c?.name))]));

    const summaryContent = buildBulletinPdfDefinition(studentId, classId, term, sequence).content.slice(5);
    const renderSummaryCell = (cell) => {
      if (typeof cell !== "object" || cell === null) return Utils.escapeHtml(cell ?? "");
      if (cell.stack) return cell.stack.map(renderSummaryCell).join("<br>");
      return Utils.escapeHtml(cell.text ?? "");
    };
    const summaryHtml = summaryContent.map((item) => {
      if (item.columns) return `<div style="display:flex;justify-content:space-between;font-size:10px;font-style:italic;">${item.columns.map((column) => `<span>${renderSummaryCell(column)}</span>`).join("")}</div>`;
      if (!item.table) return `<div style="text-align:center;font-size:10px;font-style:italic;">${renderSummaryCell(item)}</div>`;
      const columnWidths = item.table.widths.length === 11 ? [15.9, 9.3, 5.4, 4.3, 5.4, 15.9, 5.8, 15.9, 3.1, 15.9, 3.1] : [];
      const columns = columnWidths.length ? `<colgroup>${columnWidths.map((width) => `<col style="width:${width}%">`).join("")}</colgroup>` : "";
      const rows = item.table.body.map((row, rowIndex) => {
        let skip = 0;
        return `<tr>${row.map((cell) => {
          if (skip) { skip--; return ""; }
          const span = typeof cell === "object" && cell !== null ? cell.colSpan || 1 : 1;
          skip = span - 1;
          const height = item.table.widths.length === 3 && rowIndex === 1 ? "height:60px;vertical-align:top;" : "";
          return `<td colspan="${span}" style="padding:3px 2px;font-size:10px;overflow-wrap:anywhere;text-align:center;${height}">${renderSummaryCell(cell)}</td>`;
        }).join("")}</tr>`;
      }).join("");
      return `<table style="table-layout:fixed;border-collapse:collapse;">${columns}${rows}</table>`;
    }).join("");

    return `
      <div class="bulletin">
        <div class="bulletin-header">
          <div>
            <p style="margin:0;font-weight:700;">RÉPUBLIQUE DU CAMEROUN</p>
            <p style="margin:2px 0;font-size:11px;">PAIX - TRAVAIL - PATRIE</p>
            <p style="margin:2px 0;font-size:11px;">MINISTÈRE DES ENSEIGNEMENTS SECONDAIRES</p>
            <p style="margin:2px 0;font-size:11px;">DÉLÉGATION RÉGIONALE DU CENTRE</p>
            <p style="margin:2px 0;font-size:11px;">DÉLÉGATION DÉPARTEMENTALE DU MFOUNDI</p>
            <h2 style="margin:4px 0 2px;">${Utils.escapeHtml(institution.french)}</h2>
            <p style="margin:2px 0;font-size:11px;">B.P. : ${Utils.escapeHtml(bulletinSettings.address || "YDE")} - Tél. : ${Utils.escapeHtml(bulletinSettings.phone || "")}</p>
          </div>
          <div class="bulletin-header-logo">${logoSrc ? `<img src="${Utils.escapeHtml(logoSrc)}" alt="School logo">` : ""}</div>
          <div style="text-align:right;">
            <p style="margin:0;font-weight:700;">REPUBLIC OF CAMEROON</p>
            <p style="margin:2px 0;font-size:11px;">PEACE - WORK - FATHERLAND</p>
            <p style="margin:2px 0;font-size:11px;">MINISTRY OF SECONDARY EDUCATION</p>
            <p style="margin:2px 0;font-size:11px;">REGIONAL DELEGATION OF THE CENTRE</p>
            <p style="margin:2px 0;font-size:11px;">DIVISIONAL DELEGATION OF MFOUNDI</p>
            <h2 style="margin:4px 0 2px;">${Utils.escapeHtml(institution.english)}</h2>
            <p style="margin:2px 0;font-size:11px;">P.O. BOX: ${Utils.escapeHtml(bulletinSettings.address || "YDE")} - Phone: ${Utils.escapeHtml(bulletinSettings.phone || "")}</p>
          </div>
        </div>
        <h3 style="margin:0 0 10px;text-align:center;">${text.report} — ${Utils.escapeHtml(displayPeriod(sequence, english)).toUpperCase()}</h3>
        <div class="bulletin-student-info">
          <div class="bulletin-student-info">
            <div class="bulletin-meta">
              <span><strong>${text.birth}:</strong> ${Utils.formatDate(s.dob)} ${english ? "in" : "à"} ${Utils.escapeHtml(s.pob || "-")}</span>
              <span><strong>${text.gender}:</strong> ${Utils.escapeHtml(displayGender(s.gender, english))}</span>
              ${scoped ? "" : `<span><strong>${text.classSize}:</strong> ${classStudents.length}</span>`}
              <span><strong>${text.classTeacher}:</strong> ${mainTeacher ? Utils.escapeHtml(mainTeacher.firstName + " " + mainTeacher.lastName) : "-"}</span>
            </div>
            <div class="bulletin-student-photo"><img src="${Utils.escapeHtml(studentPhotoSrc)}" alt="${english ? "Student photo" : "Photo de l'élève"}"></div>
          </div>
          <div class="bulletin-student-photo"><img src="${Utils.escapeHtml(studentPhotoSrc)}" alt="${english ? "Student photo" : "Photo de l'élève"}"></div>
        </div>
        <div class="bulletin-table-wrap"><table>
          <thead><tr><th>${text.subject}</th><th>${text.harmonized}</th><th>${text.weekly}</th><th>${text.average}</th><th>${text.coefficient}</th><th>${text.teacher}</th><th>${text.appreciation}</th></tr></thead>
          ${Object.entries(rowsByGroup).map(([group, groupRows]) => {
            if (!groupRows.length) return "";
            const assessedGroupRows = groupRows.filter((row) => row.avg !== null);
            const totalCoef = assessedGroupRows.reduce((sum, row) => sum + Number(row.coefficient || 0), 0);
            const totalPoints = assessedGroupRows.reduce((sum, row) => sum + row.avg * row.coefficient, 0);
            const groupAverage = totalCoef ? totalPoints / totalCoef : null;
            return `<tbody>${groupRows
              .map(
                (r) => `<tr>
                  <td>${Utils.escapeHtml(r.subj.name)}</td>
                  <td>${r.harmonizedAverage !== null ? r.harmonizedAverage.toFixed(2) : "-"}</td>
                  <td>${r.weeklyAverage !== null ? r.weeklyAverage.toFixed(2) : "-"}</td>
                  <td>${r.avg !== null ? r.avg.toFixed(2) : "-"}</td>
                  <td>${r.coefficient}</td>
                  <td>${r.teacher ? Utils.escapeHtml(r.teacher.firstName + " " + r.teacher.lastName) : "-"}</td>
                  <td>${appreciationFromAvg(r.avg, english)}</td>
                </tr>`
              )
              .join("")}
            <tr class="bulletin-group-total"><td colspan="4"><strong>${groupLabels[group]}</strong></td><td><strong>${totalCoef.toFixed(1)}</strong></td><td></td><td><strong>${text.groupAverage} ${groupAverage !== null ? groupAverage.toFixed(2) + " / 20" : "-"}</strong></td></tr></tbody>`;
          }).join("")}
        </table></div>
        <div style="margin-top:6px;overflow-x:auto;"><div style="min-width:680px;">${summaryHtml}</div></div>
        ${scoped ? "" : `<div style="font-size:8px;margin-top:8px;text-align:center;">${text.reportNotice} | ${new Date().toLocaleString(english ? "en-GB" : "fr-FR")}</div>`}
        <div style="font-size:8px;margin-top:8px;text-align:center;">${text.legend}</div>
      </div>
    `;
  }

  function renderBulletin(studentId, classId, term, sequence) {
    if (!canAccessStudent(studentId) || !canAccessClass(classId) || Storage.get("students", studentId)?.classId !== classId) {
      return Utils.toast("Ce bulletin n'est pas associé à votre compte.", "error");
    }
    const area = document.getElementById("bulletinArea");
    const html = buildBulletinHtml(studentId, classId, term, sequence);
    area.innerHTML = `<div id="bulletinPrintable">${html}</div>`;
  }

  async function downloadClassHonorRolls(classId, term) {
    if (typeof pdfMake !== "object" || typeof pdfMake.createPdf !== "function") {
      return Utils.toast("PDFMake n'est pas disponible", "error");
    }
    const classItem = Storage.get("classes", classId);
    if (!classItem) return Utils.toast("Classe introuvable", "error");
    const honored = Storage.all("students")
      .filter((s) => s.classId === classId)
      .map((s) => ({ student: s, average: Grades.studentGeneralAverage(s.id, classId, term) }))
      .filter((x) => x.average !== null && x.average >= 12)
      .sort((a, b) => Utils.comparePeople(a.student, b.student));
    if (!honored.length) return Utils.toast("Aucun élève de cette classe n'atteint 12/20", "error");
    const filename = `Tableaux-d-honneur-${classItem.name}-${term}.pdf`;
    try {
      const logo = await loadLogoDataUrl();
      const definitions = honored.map((x) => buildHonorRollDefinition(x.student, classItem, term, x.average, logo));
      const first = definitions.shift();
      definitions.forEach((definition) => first.content.push({ text: "", pageBreak: "before" }, ...definition.content));
      await Utils.downloadPdfMake(first, filename);
      await Storage.logAction(`Téléchargement de tableaux d’honneur : classe « ${classItem.name} », période « ${term} », ${honored.length} élève(s), fichier « ${filename} »`);
      Utils.toast("Tableaux d'honneur téléchargés", "success");
    } catch (error) {
      console.error("Erreur de génération des tableaux d'honneur", error);
      Utils.toast("Impossible de générer les tableaux d'honneur", "error");
    }
  }

  async function downloadClassBulletins(classId, term, sequence, periodType = "sequence") {
    const students = Storage.all("students").filter((s) => s.classId === classId).sort(Utils.comparePeople);
    if (students.length === 0) return Utils.toast("Aucun élève dans cette classe", "error");
    if (typeof pdfMake !== "object" || typeof pdfMake.createPdf !== "function") {
      return Utils.toast("PDFMake n'est pas disponible", "error");
    }
    const classItem = Storage.get("classes", classId);
    const periodName = periodType === "term" ? term : sequence;
    const filename = `Bulletins-${periodName}-${classItem?.name || "classe"}.pdf`;
    try {
      const logo = await loadLogoDataUrl();
      let first = null;
      for (const [index, student] of students.entries()) {
        const studentPhoto = await loadStudentPhotoDataUrl(student);
        const studentPhotoKey = `studentPhoto${index + 1}`;
        const definition = buildBulletinPdfDefinition(student.id, classId, term, sequence, periodType, logo, studentPhoto, studentPhotoKey);
        if (!first) {
          first = definition;
          continue;
        }
        first.content.push({ text: "", pageBreak: "before" }, ...definition.content);
        first.images = { ...(first.images || {}), ...(definition.images || {}) };
      }
      await Utils.downloadPdfMake(first, filename);
      await Storage.logAction(`Téléchargement de bulletins ${periodType === "term" ? "trimestriels" : "séquentiels"} : classe « ${classItem?.name || "classe"} », période « ${periodName} », ${students.length} élève(s), fichier « ${filename} »`);
      Utils.toast(`Bulletins ${periodType === "term" ? "trimestriels" : "séquentiels"} PDF téléchargés`, "success");
    } catch (error) {
      console.error("Erreur de génération des bulletins PDF", error);
      Utils.toast(`Échec du téléchargement PDF : ${error.message || error}`, "error");
    }
  }

  async function downloadBulletinPdf(studentId, classId, term, sequence, periodType = "sequence") {
    if (!canAccessStudent(studentId) || !canAccessClass(classId) || Storage.get("students", studentId)?.classId !== classId) {
      return Utils.toast("Ce bulletin n'est pas associé à votre compte.", "error");
    }
    if (typeof pdfMake !== "object" || typeof pdfMake.createPdf !== "function") {
      return Utils.toast("PDFMake n'est pas disponible", "error");
    }
    const student = Storage.get("students", studentId);
    const periodName = periodType === "term" ? term : sequence;
    const filename = `Bulletin-${student?.firstName || "eleve"}-${student?.lastName || ""}-${periodName}.pdf`;
    try {
      const logo = await loadLogoDataUrl();
      const studentPhoto = await loadStudentPhotoDataUrl(student);
      await Utils.downloadPdfMake(buildBulletinPdfDefinition(studentId, classId, term, sequence, periodType, logo, studentPhoto), filename);
      await Storage.logAction(`Téléchargement d’un bulletin ${periodType === "term" ? "trimestriel" : "séquentiel"} : élève « ${student.firstName} ${student.lastName} », classe « ${Storage.get("classes", classId)?.name || "classe"} », période « ${periodName} », fichier « ${filename} »`);
      Utils.toast(`Bulletin ${periodType === "term" ? "trimestriel" : "séquentiel"} PDF téléchargé`, "success");
    } catch (error) {
      console.error("Erreur de génération du bulletin PDF", error);
      Utils.toast(`Échec du téléchargement PDF : ${error.message || error}`, "error");
    }
  }

  async function downloadHonorRoll(studentId, classId, term) {
    if (!canAccessStudent(studentId) || !canAccessClass(classId) || Storage.get("students", studentId)?.classId !== classId) {
      return Utils.toast("Ce tableau d'honneur n'est pas associé à votre compte.", "error");
    }
    if (typeof pdfMake !== "object" || typeof pdfMake.createPdf !== "function") {
      return Utils.toast("PDFMake n'est pas disponible", "error");
    }
    const student = Storage.get("students", studentId);
    const classItem = Storage.get("classes", classId);
    if (!student || !classItem) return Utils.toast("Élève ou classe introuvable", "error");
    const average = Grades.studentGeneralAverage(studentId, classId, term);
    if (average === null || average < 12) {
      return Utils.toast("Cet élève n'atteint pas encore 12/20 pour le Tableau d'honneur", "error");
    }
    const filename = `Tableau-d'honneur-${student.firstName}-${student.lastName}.pdf`;
    try {
      const logo = await loadLogoDataUrl();
      const definition = buildHonorRollDefinition(student, classItem, term, average, logo);
      await Utils.downloadPdfMake(definition, filename);
      await Storage.logAction(`Téléchargement d’un tableau d’honneur : élève « ${student.firstName} ${student.lastName} », classe « ${classItem.name} », période « ${term} », fichier « ${filename} »`);
      Utils.toast("Tableau d'honneur téléchargé", "success");
    } catch (error) {
      console.error("Erreur de génération du tableau d'honneur", error);
      Utils.toast("Impossible de générer le tableau d'honneur", "error");
    }
  }

  function buildHonorRollDefinition(student, classItem, term, average, logo) {
    const settings = Storage.db().settings;
    const bulletinSettings = settings.bulletin || {};
    const institution = institutionNames(bulletinSettings, settings);
    const averageNumber = Number(average);
    const encouragement = averageNumber >= 14;
    const congratulations = averageNumber >= 16;
    const now = new Date();
    const frenchDate = now.toLocaleDateString("fr-FR");
    const englishDate = now.toLocaleDateString("en-GB");
    const underlined = (value, width, fontSize = 15) => ({
      stack: [
        { text: value || "-", bold: true, italics: true, fontSize, alignment: "center", margin: [0, -3, 0, 0] },
        { canvas: [{ type: "line", x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 0.7, lineColor: "#000000" }] },
      ], width,
    });
    const headerStack = (english) => [
      { text: english ? "REPUBLIC OF CAMEROON" : "RÉPUBLIQUE DU CAMEROUN", bold: true, fontSize: 9.5 },
      { text: english ? "PEACE - WORK - FATHERLAND" : "PAIX - TRAVAIL - PATRIE", bold: true, fontSize: 8, margin: [0, 4, 0, 0] },
      { text: english ? "MINISTRY OF SECONDARY EDUCATION" : (bulletinSettings.ministry || "MINISTÈRE DES ENSEIGNEMENTS SECONDAIRES"), fontSize: 8, margin: [0, 8, 0, 0] },
      { text: english ? "REGIONAL DELEGATION OF THE CENTRE" : "DÉLÉGATION RÉGIONALE DU CENTRE", fontSize: 8, margin: [0, 4, 0, 0] },
      { text: english ? "DIVISIONAL DELEGATION OF MFOUNDI" : "DÉLÉGATION DÉPARTEMENTALE DU MFOUNDI", fontSize: 8, margin: [0, 4, 0, 0] },
      { text: institution.english, bold: true, fontSize: 10.5, margin: [0, 8, 0, 0] },
      { text: `${english ? "PO BOX" : "B.P."} : ${bulletinSettings.address || "YDE"} - ${english ? "Phone" : "Tél."} : ${bulletinSettings.phone || ""}`, fontSize: 8, margin: [0, 5, 0, 0] },
    ];
    const checkboxLine = (checked, label) => ({ columns: [
      { text: label, italics: true, width: 138, fontSize: 10 },
      { canvas: [
        { type: "rect", x: 0, y: 0, w: 15, h: 15, lineWidth: 1.2, lineColor: "#000000" },
        ...(checked ? [
          { type: "line", x1: 3, y1: 7, x2: 7, y2: 11, lineWidth: 1.4, lineColor: "#000000" },
          { type: "line", x1: 7, y1: 11, x2: 13, y2: 3, lineWidth: 1.4, lineColor: "#000000" },
        ] : []),
      ], width: 18 },
    ], margin: [0, 2, 0, 3] });
    const definition = {
      pageSize: "A4", pageOrientation: "landscape", pageMargins: [50, 25, 50, 24],
      defaultStyle: { font: "Roboto", fontSize: 10, color: "#000000" },
      ...(logo ? { images: { establishmentLogo: logo } } : {}),
      background: () => ({ canvas: [
        { type: "rect", x: 10, y: 10, w: 821.9, h: 575.3, lineWidth: 3, lineColor: "#007A5E", color: "#007A5E", fillOpacity: 0 },
        { type: "rect", x: 17, y: 17, w: 807.9, h: 561.3, lineWidth: 2.5, lineColor: "#CE1126", color: "#CE1126", fillOpacity: 0 },
        { type: "rect", x: 24, y: 24, w: 793.9, h: 547.3, lineWidth: 2, lineColor: "#FCD116", color: "#FCD116", fillOpacity: 0 },
        { type: "polyline", points: [{ x: 420.95, y: 10 }, { x: 425, y: 19 }, { x: 435, y: 19 }, { x: 427, y: 25 }, { x: 430, y: 35 }, { x: 420.95, y: 29 }, { x: 412, y: 35 }, { x: 415, y: 25 }, { x: 407, y: 19 }, { x: 417, y: 19 }, { x: 420.95, y: 10 }], closePath: true, color: "#FCD116", lineColor: "#FCD116", lineWidth: 0.6, fillOpacity: 1 },
      ] }),
      content: [
        { table: { widths: ["*", 104, "*"], body: [[
          { stack: headerStack(false), alignment: "center" },
          logo ? { image: "establishmentLogo", fit: [98, 98], alignment: "center", margin: [0, 2, 0, 0] } : { text: "" },
          { stack: headerStack(true), alignment: "center" },
        ]] }, layout: "noBorders", margin: [0, 2, 0, 11] },
        { table: { widths: ["*", "auto", "auto", "auto", "*"], body: [[
          "", { text: "Tableau d’Honneur", font: "Roboto", bold: true, italics: true, fontSize: 31, color: "#0B4F9F", noWrap: true },
          { text: " / ", bold: true, fontSize: 25, color: "#000000", margin: [3, 4, 0, 0] },
          { text: "HONOUR ROLL", bold: true, italics: true, fontSize: 22, color: "#000000", margin: [0, 6, 0, 0] }, "",
        ]] }, layout: "noBorders", margin: [0, 0, 0, 4] },
        { text: "Le conseil de classe, en vertu des pouvoirs qui lui sont conférés décerne le tableau d’honneur", alignment: "center", fontSize: 12.5, margin: [0, 0, 0, 1] },
        { text: "By virtue of the power conferred to it, the class council awards an honour roll", alignment: "center", italics: true, fontSize: 11.5, margin: [0, 0, 0, 12] },
        { columns: [
          { text: "A l’élève :", width: 76, fontSize: 12.5, margin: [0, 3, 0, 0] }, underlined((student.firstName + " " + student.lastName).toUpperCase(), 410, 17),
          { text: "Matricule", width: 75, fontSize: 12, margin: [14, 3, 0, 0] }, underlined(student.matricule || "-", 155, 16),
        ], margin: [5, 0, 0, 0] },
        { columns: [{ text: "", width: 76 }, { text: "To the student", italics: true, fontSize: 8.5, width: 410 }, { text: "", width: 89 }, { text: "Registration No.", italics: true, fontSize: 8.5, width: 155 }], margin: [5, -1, 0, 9] },
        { columns: [
          { text: "Né(e) le", width: 68, fontSize: 12.5, margin: [0, 3, 0, 0] }, underlined(Utils.formatDate(student.dob), 145, 15),
          { text: "à", width: 42, alignment: "center", fontSize: 12.5, margin: [0, 3, 0, 0] }, underlined((student.pob || "-").toUpperCase(), 166, 15),
          { text: "de la classe de", width: 110, fontSize: 12.5, margin: [9, 3, 0, 0] }, underlined(classItem.name, 175, 15),
        ], margin: [5, 0, 0, 0] },
        { columns: [{ text: "", width: 68 }, { text: "Born on the", italics: true, fontSize: 8.5, width: 145 }, { text: "at", italics: true, fontSize: 8.5, width: 42, alignment: "center" }, { text: "", width: 166 }, { text: "of class", italics: true, fontSize: 8.5, width: 294, alignment: "center" }], margin: [5, -1, 0, 10] },
        { columns: [
          { text: "Pour son travail durant l’année scolaire", width: 292, fontSize: 12.5, margin: [0, 3, 0, 0] }, underlined(settings.currentYear || "-", 175, 16)],
        margin: [5, 0, 0, 0] },
        { text: "For his (her) work during the academic year", italics: true, fontSize: 8.5, margin: [5, -1, 0, 14] },
        { columns: [
          { width: "*", stack: [
            { columns: [{ text: "Moyenne obtenue", width: 145, fontSize: 12.5, margin: [0, 3, 0, 0] }, underlined(averageNumber.toFixed(2).replace(".", ","), 150, 16)] },
            { text: "Average obtained", italics: true, fontSize: 8.5, margin: [0, -1, 0, 20] },
            checkboxLine(encouragement, "Avec encouragements"), checkboxLine(congratulations, "Avec félicitations"),
          ], margin: [5, 0, 0, 0] },
          { width: 285, stack: [
            { columns: [{ text: "Yaoundé, le", width: 105, alignment: "right", fontSize: 11.5, margin: [0, 3, 0, 0] }, underlined(frenchDate, 125, 12)] },
            { text: "Done in Yaoundé on " + englishDate, italics: true, fontSize: 8.5, alignment: "right", margin: [0, -1, 5, 42] },
            { text: "LE PRINCIPAL / THE PRINCIPAL", bold: true, italics: true, alignment: "center", fontSize: 12.5 },
          ], margin: [0, 0, 5, 0] },
        ] },
      ],
    };
    const forceInteriorTextColor = (value) => {
      if (Array.isArray(value)) {
        value.forEach(forceInteriorTextColor);
        return;
      }
      if (!value || typeof value !== "object") return;
      if (Object.prototype.hasOwnProperty.call(value, "text")) {
        value.color = value.text === "Tableau d’Honneur" ? "#0B4F9F" : "#000000";
      }
      Object.values(value).forEach(forceInteriorTextColor);
    };
    forceInteriorTextColor(definition.content);
    return definition;
  }

  function buildBulletinPdfDefinition(studentId, classId, term, sequence, periodType = "sequence", logo = "", studentPhoto = "", studentPhotoKey = "studentPhoto") {
    const s = Storage.get("students", studentId);
    const c = Storage.get("classes", classId);
    const settings = Storage.db().settings;
    const bulletinSettings = settings.bulletin || {};
    const english = isEnglishClass(c?.name);
    const text = bulletinTextForClass(c?.name);
    const scoped = Auth.scopedStudentIds();
    const selectedSequence = periodType === "term" ? null : sequence;
    const termSequences = periodType === "term" ? Grades.sequencesForTerm(term) : [];
    const periodLabel = periodType === "term" ? term : sequence;
    const averageForSubject = (subjectId) => periodType === "term" ? termSubjectAverage(studentId, subjectId, term) : Grades.studentAverageForSubject(studentId, subjectId, term, sequence);
    const subjects = Storage.all("subjects").filter((subject) => (c?.subjectTeachers || []).some((st) => st.subjectId === subject.id)).sort((a, b) => Utils.compareFrenchNames(a.name, b.name));
    const teachers = [...Storage.all("teachers")].sort(Utils.comparePeople);
    const mainTeacher = teachers.find((teacher) => teacher.id === c?.mainTeacherId);
    const classStudents = scoped ? [] : Storage.all("students").filter((student) => student.classId === classId);
    const ranking = scoped ? [] : periodType === "term" ? termClassRanking(classId, term) : Grades.classRanking(classId, term, selectedSequence);
    const rank = ranking.findIndex((item) => item.student.id === studentId);
    const general = periodType === "term" ? termGeneralAverage(studentId, classId, term) : Grades.studentGeneralAverage(studentId, classId, term, selectedSequence);
    const classAverage = ranking.length ? ranking.reduce((sum, item) => sum + item.avg, 0) / ranking.length : null;
    const groupLabels = form3Profile(c?.name)?.groups || technicalProfile(c?.name)?.groups || esfProfile(c?.name)?.groups || middleSchoolProfile(c?.name)?.groups || (english ? BULLETIN_GROUPS : FRENCH_BULLETIN_GROUPS);
    const rowsByGroup = Object.fromEntries(Object.keys(groupLabels).map((group) => [group, []]));
    subjects.forEach((subject) => {
      const grades = Storage.all("grades").filter((grade) => grade.studentId === studentId && grade.subjectId === subject.id && grade.term === term && (periodType === "term" || Grades.gradeSequence(grade) === sequence)).filter(validGrade);
      const average = averageForSubject(subject.id);
      const classRanking = scoped ? [] : periodType === "term" ? termClassRankingForSubject(classId, subject.id, term) : Grades.classRankingForSubject(classId, subject.id, term, selectedSequence);
      const classSubjectAverage = scoped ? null : periodType === "term" ? termClassAverageForSubject(classId, subject.id, term) : Grades.classAverageForSubject(classId, subject.id, term, selectedSequence);
      const assignment = (c.subjectTeachers || []).find((st) => st.subjectId === subject.id);
      const teacher = teachers.find((item) => item.id === assignment?.teacherId);
      rowsByGroup[subjectGroup(subject.name, c?.name)].push({
        subject, grades, sequenceAverages: termSequences.map((termSequence) => Grades.studentAverageForSubject(studentId, subject.id, term, termSequence)),
        harmonizedAverage: categoryAverage(grades, "harmonized"), weeklyAverage: categoryAverage(grades, "weekly"), average, classSubjectAverage,
        coefficient: Storage.subjectCoefficient(classId, subject.id), teacher,
        rank: classRanking.findIndex((item) => item.student.id === studentId) + 1,
      });
    });
    Object.values(rowsByGroup).forEach((groupRows) => groupRows.sort((a, b) => compareBulletinSubjects(a, b, c?.name)));
    const headerLabels = periodType === "term"
      ? [text.subject, text.teacher, ...termSequences.map((termSequence) => `${displayPeriod(termSequence, english)} /20`), text.termAverage, text.coefficient, text.averageCoefficient, text.rank, text.classAverage, text.markCount, text.appreciation]
      : [text.subject, text.teacher, text.harmonized, text.weekly, text.average, text.coefficient, text.averageCoefficient, text.rank, text.classAverage, text.markCount, text.appreciation];
    const tableHeader = headerLabels.map((label) => ({ text: label, style: "tableHeader", fillColor: "#4abdec", color: "#000000" }));
    const totalLabelColumnCount = periodType === "term" ? 3 + termSequences.length : 5;
    const bulletinColumnWidths = periodType === "term" ? [82, 68, ...termSequences.map(() => 46), 43, 25, 39, 27, 40, 30, 66] : [82, 68, 51, 56, 38, 25, 39, 27, 40, 30, 66];
    const body = [tableHeader];
    Object.keys(rowsByGroup).forEach((group) => {
      const groupRows = rowsByGroup[group];
      if (!groupRows.length) return;
      groupRows.forEach((row) => {
        const subjectCells = periodType === "term"
          ? [{ text: row.subject.name, bold: true }, row.teacher ? row.teacher.firstName + " " + row.teacher.lastName : "-", ...row.sequenceAverages.map((average) => average === null ? "-" : average.toFixed(2)), row.average === null ? "-" : row.average.toFixed(2)]
          : [{ text: row.subject.name, bold: true }, row.teacher ? row.teacher.firstName + " " + row.teacher.lastName : "-", row.harmonizedAverage === null ? "-" : row.harmonizedAverage.toFixed(2), row.weeklyAverage === null ? "-" : row.weeklyAverage.toFixed(2), row.average === null ? "-" : row.average.toFixed(2)];
        body.push([
          ...subjectCells,
          row.coefficient,
          row.average === null ? "-" : (row.average * row.coefficient).toFixed(2),
          ordinalRank(row.rank, english), row.classSubjectAverage === null ? "-" : row.classSubjectAverage.toFixed(2),
          row.grades.length, appreciationFromAvg(row.average, english),
        ]);
      });
      const assessedGroupRows = groupRows.filter((row) => row.average !== null);
      const totalCoef = assessedGroupRows.reduce((sum, row) => sum + Number(row.coefficient || 0), 0);
      const totalPoints = assessedGroupRows.reduce((sum, row) => sum + row.average * row.coefficient, 0);
      const groupAverage = totalCoef ? totalPoints / totalCoef : null;
      body.push([
        { text: groupLabels[group], colSpan: totalLabelColumnCount, bold: true, fillColor: "#4abdec", color: "#000000" },
        ...Array.from({ length: totalLabelColumnCount - 1 }, () => ({ text: "", style: "emptyCell", fillColor: "#4abdec", color: "#000000" })),
        { text: totalCoef.toFixed(1), bold: true, fillColor: "#4abdec", color: "#000000" },
        { text: totalPoints.toFixed(2), bold: true, fillColor: "#4abdec", color: "#000000" }, { text: "", style: "emptyCell", fillColor: "#4abdec", color: "#000000" },
        { text: text.groupAverage, bold: true, fillColor: "#4abdec", color: "#000000" },
        { text: groupAverage === null ? "-" : groupAverage.toFixed(2) + " / 20", bold: true, fillColor: "#4abdec", color: "#000000" }, { text: "", style: "emptyCell", fillColor: "#4abdec", color: "#000000" },
      ]);
    });
    const assessedRows = Object.values(rowsByGroup).flat().filter((row) => row.average !== null);
    const totalCoef = assessedRows.reduce((sum, row) => sum + Number(row.coefficient || 0), 0);
    const totalPoints = assessedRows.reduce((sum, row) => sum + row.average * row.coefficient, 0);
    const previousTerms = Grades.TERMS.slice(0, Math.max(0, Grades.TERMS.indexOf(term))).map((previousTerm) => {
      const average = termGeneralAverage(studentId, classId, previousTerm);
      const previousRanking = scoped ? [] : termClassRanking(classId, previousTerm);
      const previousRank = previousRanking.findIndex((entry) => entry.student.id === studentId);
      return { term: Grades.TERMS.indexOf(previousTerm) + 1, average, rank: previousRank < 0 ? "-" : String(previousRank + 1) };
    });
    const passingCount = ranking.filter((entry) => entry.avg >= 10).length;
    const subjectsPassed = assessedRows.filter((row) => row.average >= 10).length;
    const subjectsToImprove = assessedRows.filter((row) => row.average < 10).map((row) => row.subject.name);
    const dash = "-";
    const distinctionStatus = (minimum) => general === null ? dash : general >= minimum ? text.yes : text.no;
    const honourRoll = distinctionStatus(12);
    const encouragement = distinctionStatus(14);
    const congratulations = distinctionStatus(16);
    const summaryHeading = (label, colSpan) => [{ text: label, colSpan, alignment: "center", bold: true }, ...Array.from({ length: colSpan - 1 }, () => ({}))];
    const summaryRows = [
      [...summaryHeading(text.resultsFor + " " + displayPeriod(periodLabel, english).toUpperCase(), 2), ...summaryHeading(text.averageSummary, 3), ...summaryHeading(text.classProfile, 2), ...summaryHeading(text.studentWork, 2), ...summaryHeading(text.studentConduct.toUpperCase(), 2)],
      [text.studentAverage, general === null ? dash : general.toFixed(2) + " / 20", english ? "TERM" : "TRIM", english ? "RANK" : "RANG", english ? "AVG." : "MOY.", text.averageAtLeastTen, ranking.length ? String(passingCount) : dash, english ? "Honour roll" : "Tableau d'honneur", honourRoll, english ? "Total absences" : "Absences totales", dash],
      [text.classRank, scoped || rank < 0 ? dash : `${rank + 1} / ${ranking.length}`, previousTerms[0] ? String(previousTerms[0].term) : dash, previousTerms[0]?.rank || dash, previousTerms[0]?.average == null ? dash : previousTerms[0].average.toFixed(2), text.classAverage, classAverage === null ? dash : classAverage.toFixed(2), "Encouragement", encouragement, english ? "Unjustified absences" : "Absences non justifiées", dash],
      [text.totalPoints, assessedRows.length ? `${totalPoints.toFixed(2)} / ${(totalCoef * 20).toFixed(2)}` : dash, previousTerms[1] ? String(previousTerms[1].term) : dash, previousTerms[1]?.rank || dash, previousTerms[1]?.average == null ? dash : previousTerms[1].average.toFixed(2), english ? "Pass rate" : "Taux de réussite", ranking.length ? `${(passingCount * 100 / ranking.length).toFixed(2)} %` : dash, english ? "Congratulations" : "Félicitations", congratulations, english ? "Exclusions" : "Exclusions", dash],
      [text.totalCoefficients, assessedRows.length ? totalCoef.toFixed(1) : dash, dash, dash, dash, english ? "Highest average" : "Moyenne premier", ranking.length ? ranking[0].avg.toFixed(2) : dash, english ? "Work warning" : "Avertissement travail", dash, english ? "Conduct warning" : "Avertissement conduite", dash],
      [{ text: appreciationFromAvg(general, english).toUpperCase(), colSpan: 2, bold: true, alignment: "center" }, {}, dash, dash, dash, english ? "Lowest average" : "Moyenne dernier", ranking.length ? ranking[ranking.length - 1].avg.toFixed(2) : dash, english ? "Work reprimand" : "Blâme travail", dash, english ? "Conduct reprimand" : "Blâme conduite", dash],
    ];
    const identityRows = [
      [{ text: text.studentName, style: "labelCell" }, { text: s.firstName + " " + s.lastName, style: "valueCell" }, { text: text.class, style: "labelCell" }, { text: c?.name || "-", style: "valueCell" }],
      [{ text: text.studentId, style: "labelCell" }, { text: s.matricule || "-", style: "valueCell" }, { text: text.gender, style: "labelCell" }, { text: displayGender(s.gender, english), style: "valueCell" }],
      [{ text: text.birth, style: "labelCell" }, { text: Utils.formatDate(s.dob) + (english ? " in " : " à ") + (s.pob || "-"), style: "valueCell" }, { text: text.repeating, style: "labelCell" }, { text: english ? "No" : "Non", style: "valueCell" }],
      [{ text: text.classTeacher, style: "labelCell" }, { text: mainTeacher ? mainTeacher.firstName + " " + mainTeacher.lastName : "-", style: "valueCell" }, { text: text.classSize, style: "labelCell" }, { text: scoped ? "-" : classStudents.length, style: "valueCell" }],
    ];
    const avatarSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="68" height="92" viewBox="0 0 68 92"><rect x="1" y="1" width="66" height="90" fill="#eef3f8" stroke="#8896a8" stroke-width="2"/><circle cx="34" cy="30" r="13" fill="#8192a8"/><path d="M10 80c1-18 10-29 24-29s23  11  24 29v4H10z" fill="#8192a8"/></svg>`;
    const studentPhotoCell = { ...(studentPhoto ? { image: studentPhotoKey } : { svg: avatarSvg }), width: 76, height: 304 / 3, rowSpan: identityRows.length, alignment: "center", margin: [0, 0, 0, 0] };
    const identityRowsWithPhoto = identityRows.map((row, index) => index === 0 ? [...row, studentPhotoCell] : [...row, { text: "", style: "emptyCell" }]);
    return {
      pageSize: "A4", pageMargins: [18, 12, 18, 12],
      content: [
        buildBulletinPdfHeader(settings, logo),
        { text: text.academicYear + ": " + settings.currentYear, alignment: "center", fontSize: 7, margin: [0, 0, 0, 5] },
        { table: { widths: ["*"], body: [[{ text: text.report + " — " + displayPeriod(periodLabel, english).toUpperCase(), style: "bulletinTitle" }]] }, layout: { hLineWidth: () => 0.8, vLineWidth: () => 0.8, hLineColor: () => "222222", vLineColor: () => "222222", paddingTop: () => 2, paddingBottom: () => 2 }, margin: [70, 0, 70, 5] },
        { table: { widths: [100, "*", 55, 55, 76], body: identityRowsWithPhoto }, fontSize: 7, margin: [0, 0, 0, 6], layout: { paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } },
        { table: { headerRows: 1, widths: bulletinColumnWidths, body }, fontSize: 6.2, layout: { hLineWidth: () => 0.45, vLineWidth: () => 0.45, paddingLeft: () => 2, paddingRight: () => 2, paddingTop: () => 2.2, paddingBottom: () => 2.2 } },
        { table: { widths: ["*", 48, 28, 22, 28, "*", 30, "*", 16, "*", 16], body: summaryRows }, fontSize: 6, layout: { paddingLeft: () => 1, paddingRight: () => 1, paddingTop: () => 1.3, paddingBottom: () => 1.3 }, margin: [0, 5, 0, 0] },
        { table: { widths: ["*"], body: [[{ text: "Dorénavant, consultez les bulletins de notes de vos enfants sur l'application ScolaGest", italics: true, alignment: "center" }]] }, fontSize: 6.2, layout: { paddingTop: () => 2, paddingBottom: () => 2 } },
        { table: { widths: ["*", "*", "*"], body: [[{ text: english ? "PARENT'S VISA" : "VISA DU PARENT", alignment: "center" }, { text: english ? "CLASS COUNCIL DECISION" : "DECISION DU CONSEIL DE CLASSE", alignment: "center" }, { text: english ? "PRINCIPAL'S VISA" : "VISA DU CHEF D'ETABLISSEMENT", alignment: "center" }], [{ text: "", margin: [0, 50, 0, 0] }, { stack: [{ text: assessedRows.length ? `${text.averageObtainedIn} ${subjectsPassed}/${assessedRows.length} ${text.subjects}` : dash, bold: true }, ...(subjectsToImprove.length ? [{ text: (english ? "EFFORT NEEDED IN: " : "UN EFFORT S'IMPOSE EN : ") + subjectsToImprove.join(", "), bold: true, margin: [0, 8, 0, 0] }] : [])], alignment: "center" }, { text: text.principal, alignment: "center", margin: [0, 8, 0, 0] }]] }, fontSize: 6.3, layout: { paddingLeft: () => 2, paddingRight: () => 2, paddingTop: () => 1.5, paddingBottom: () => 1.5 } },
        { columns: [{ text: "", width: "*" }, { text: text.reportNotice, width: "auto", alignment: "center" }, { text: new Date().toLocaleString(english ? "en-GB" : "fr-FR"), width: "*", alignment: "right" }], italics: true, fontSize: 6.2, margin: [0, 3, 0, 0] },
        { text: text.legend, alignment: "center", fontSize: 6.2, margin: [0, 5, 0, 0] },
      ],
      styles: { tableHeader: { bold: true, color: "#000000", fillColor: "#4abdec", alignment: "center" }, bulletinTitle: { bold: true, fontSize: 11, alignment: "center" }, labelCell: { bold: true, fillColor: "#ffffff", color: "#000000", alignment: "center", margin: [2, 2, 2, 2] }, valueCell: { bold: true, fillColor: "#ffffff", color: "#000000", alignment: "center", margin: [2, 2, 2, 2] }, summaryHeader: { bold: true, fillColor: "d7d7f5", alignment: "center" }, emptyCell: { text: "", fillColor: "white", color: "black" } },
      ...(logo || studentPhoto ? { images: { ...(logo ? { establishmentLogo: logo } : {}), ...(studentPhoto ? { [studentPhotoKey]: studentPhoto } : {}) } } : {}), defaultStyle: { font: "Roboto", fontSize: 8 },
    };
  }

  function buildCouncilStatistics(classItem, term, sequence, periodType = "term", year = Storage.db().settings.currentYear) {
    const students = councilStudentsForClass(classItem, year);
    const entries = students.map((student) => ({ student, average: finiteAverage(periodType === "sequence" ? Grades.studentGeneralAverage(student.id, classItem.id, term, sequence) : termGeneralAverage(student.id, classItem.id, term)), attendance: councilAttendanceStats(student.id, term, sequence, periodType, year) }));
    const assessed = entries.filter((entry) => entry.average !== null);
    const genderStats = (predicate) => { const all = entries.filter((entry) => predicate(entry.student.gender)); const graded = all.filter((entry) => entry.average !== null); return { enrolled: all.length, assessed: graded.length, repeaters: all.filter((entry) => isRepeatingCouncilStudent(entry.student)).length, passed: graded.filter((entry) => entry.average >= 10).length }; };
    const labels = ["[0 - 5[", "[5 - 8[", "[8 - 10[", "[10 - 12[", "[12 - 14[", "[14 - 16[", "[16 - 20]"];
    const bands = labels.map((label) => ({ label, male: 0, female: 0, total: 0, percentage: 0 }));
    assessed.forEach((entry) => { const band = bands[averageBandIndex(entry.average)]; if (!band) return; band.total++; if (isCouncilMale(entry.student.gender)) band.male++; if (isCouncilFemale(entry.student.gender)) band.female++; });
    bands.forEach((band) => { band.percentage = assessed.length ? band.total * 100 / assessed.length : 0; });
    const distinctions = { honour: 0, encouragement: 0, congratulations: 0 };
    assessed.forEach((entry) => { const band = councilDistinctionBand(entry.average); if (band) distinctions[band]++; });
    const extreme = (predicate) => { const list = assessed.filter((entry) => !predicate || predicate(entry.student.gender)).sort((a, b) => b.average - a.average); return { highest: list[0] || null, lowest: list.length ? list[list.length - 1] : null }; };
    const indisciplined = entries.filter((entry) => entry.attendance.unjustified || entry.attendance.exclusions).sort((a, b) => (b.attendance.unjustified + b.attendance.exclusions * 3) - (a.attendance.unjustified + a.attendance.exclusions * 3)).slice(0, 5);
    const attendance = entries.reduce((total, entry) => ({
      total: total.total + entry.attendance.total,
      justified: total.justified + entry.attendance.justified,
      unjustified: total.unjustified + entry.attendance.unjustified,
      exclusions: total.exclusions + entry.attendance.exclusions,
    }), { total: 0, justified: 0, unjustified: 0, exclusions: 0 });
    return { enrolled: entries.length, assessed: assessed.length, male: genderStats(isCouncilMale), female: genderStats(isCouncilFemale), repeaters: entries.filter((entry) => isRepeatingCouncilStudent(entry.student)).length, passed: assessed.filter((entry) => entry.average >= 10).length, classAverage: assessed.length ? assessed.reduce((sum, entry) => sum + entry.average, 0) / assessed.length : null, passRate: assessed.length ? assessed.filter((entry) => entry.average >= 10).length * 100 / assessed.length : 0, bands, distinctions, extremes: { all: extreme(), male: extreme(isCouncilMale), female: extreme(isCouncilFemale) }, attendance, indisciplined, ranking: [...assessed].sort((a, b) => b.average - a.average) };
  }

  function buildCouncilPdfDefinition(classItem, term, sequence, periodType = "term", year = Storage.db().settings.currentYear, logo = "") {
    const settings = Storage.db().settings;
    const stats = buildCouncilStatistics(classItem, term, sequence, periodType, year);
    const profile = classifyCouncilClass(classItem);
    const teacher = Storage.all("teachers").find((item) => item.id === classItem?.mainTeacherId);
    const periodName = periodType === "term" ? term : sequence;
    const periodTitle = periodType === "term" ? "TRIMESTRIEL" : "SÉQUENTIEL";
    const personName = (entry) => entry ? `${entry.student?.firstName || ""} ${entry.student?.lastName || ""}`.trim() || "-" : "-";
    const averageText = (entry) => formatAverage(entry?.average);
    const head = (text, options = {}) => ({ text, bold: true, alignment: "center", fillColor: "#d9eaf2", margin: [1, 1.5, 1, 1.5], ...options });
    const value = (text, options = {}) => ({ text: text === null || text === undefined || text === "" ? "-" : String(text), alignment: "center", margin: [1, 1, 1, 1], ...options });
    const sectionTitle = (text) => ({ text, bold: true, alignment: "center", margin: [0, 4, 0, 2], decoration: "underline" });
    const layout = { hLineWidth: () => 0.6, vLineWidth: () => 0.6, paddingLeft: () => 1.5, paddingRight: () => 1.5, paddingTop: () => 1.2, paddingBottom: () => 1.2 };
    const metadataBody = [
      [head("CLASSE"), value(classItem?.name || "-", { bold: true }), head("ANNÉE SCOLAIRE"), value(year || "-")],
      [head("SECTION"), value(`Enseignement ${profile.section}`), head("CYCLE"), value(profile.cycle)],
      [head("FILIÈRE / SPÉCIALITÉ"), value(profile.section === "Technique" ? profile.specialty : "-"), head("PÉRIODE"), value(periodName || "-")],
      [head("PROFESSEUR PRINCIPAL"), { text: teacher ? `${teacher.firstName} ${teacher.lastName}` : "-", colSpan: 3, margin: [2, 1.5, 2, 1.5] }, {}, {}],
    ];
    const indicatorsBody = [
      [head("INDICATEURS"), head("MASCULIN"), head("FÉMININ"), head("TOTAL")],
      [value("Effectif inscrit", { alignment: "left", bold: true }), value(stats.male.enrolled), value(stats.female.enrolled), value(stats.enrolled, { bold: true })],
      [value("Élèves évalués", { alignment: "left", bold: true }), value(stats.male.assessed), value(stats.female.assessed), value(stats.assessed, { bold: true })],
      [value("Redoublants", { alignment: "left", bold: true }), value(stats.male.repeaters), value(stats.female.repeaters), value(stats.repeaters, { bold: true })],
      [value("Moyenne >= 10/20", { alignment: "left", bold: true }), value(stats.male.passed), value(stats.female.passed), value(stats.passed, { bold: true })],
      [value("Moyenne de classe", { alignment: "left", bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(formatAverage(stats.classAverage, true), { bold: true })],
      [value("Taux de réussite", { alignment: "left", bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(stats.assessed ? stats.passRate.toFixed(2).replace(".", ",") + " %" : "0,00 %", { bold: true })],
      [value("Absences : total / justifiées / non justifiées", { alignment: "left", bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(`${stats.attendance.total} / ${stats.attendance.justified} / ${stats.attendance.unjustified}`, { bold: true })],
      [value("Exclusions", { alignment: "left", bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(stats.attendance.exclusions, { bold: true })],
    ];
    const resultBody = [
      [head("TRANCHE DE MOYENNES"), head("MASCULIN"), head("FÉMININ"), head("NOMBRE"), head("%")],
      ...stats.bands.map((band) => [value(band.label, { bold: true }), value(band.male), value(band.female), value(band.total), value(`${band.percentage.toFixed(2).replace(".", ",")} %`)]),
      [value("TABLEAU D'HONNEUR (≥ 12)", { bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(stats.distinctions.honour + stats.distinctions.encouragement + stats.distinctions.congratulations), value("-")],
      [value("ENCOURAGEMENTS (≥ 14)", { bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(stats.distinctions.encouragement + stats.distinctions.congratulations), value("-")],
      [value("FÉLICITATIONS (≥ 16)", { bold: true }), { text: "-", colSpan: 2, alignment: "center" }, {}, value(stats.distinctions.congratulations), value("-")],
    ];
    const extremeRows = [[head("CATÉGORIE"), head("PREMIER(ÈRE)"), head("MOYENNE"), head("DERNIER(ÈRE)"), head("MOYENNE")]];
    [["CLASSE", stats.extremes.all], ["MASCULIN", stats.extremes.male], ["FÉMININ", stats.extremes.female]].forEach(([label, extremes]) => {
      extremeRows.push([value(label, { bold: true }), value(personName(extremes.highest), { alignment: "left" }), value(averageText(extremes.highest)), value(personName(extremes.lowest), { alignment: "left" }), value(averageText(extremes.lowest))]);
    });
    const disciplineRows = [[head("RANG"), head("NOM ET PRÉNOMS"), head("ABSENCES NON JUSTIFIÉES"), head("EXCLUSIONS")]];
    if (stats.indisciplined.length) {
      stats.indisciplined.slice(0, 3).forEach((entry, index) => disciplineRows.push([value(index + 1), value(personName(entry), { alignment: "left" }), value(entry.attendance.unjustified), value(entry.attendance.exclusions)]));
    } else disciplineRows.push([{ text: "Aucun élève signalé sur la période", colSpan: 4, alignment: "center" }, {}, {}, {}]);
    return {
      pageSize: "A4", pageOrientation: "portrait", pageMargins: [26, 18, 26, 18],
      ...(logo ? { images: { establishmentLogo: logo } } : {}),
      content: [
        buildBulletinPdfHeader(settings, logo),
        { text: `PROCÈS VERBAL ${periodTitle} DU CONSEIL DE CLASSE`, bold: true, fontSize: 13, alignment: "center", margin: [0, 3, 0, 5] },
        { table: { widths: [92, "*", 82, "*"], body: metadataBody, dontBreakRows: true }, fontSize: 7.5, layout },
        sectionTitle("PROFIL / INDICATEURS DE LA CLASSE"),
        { table: { widths: ["*", 72, 72, 65], body: indicatorsBody, dontBreakRows: true }, fontSize: 7.7, layout },
        sectionTitle("RÉSULTATS SCOLAIRES"),
        { table: { widths: ["*", 86, 86, 58, 48], body: resultBody, dontBreakRows: true }, fontSize: 6.9, layout },
        sectionTitle("LES EXTRÊMES DE LA CLASSE / GENRE"),
        { table: { widths: [55, "*", 48, "*", 48], body: extremeRows, dontBreakRows: true }, fontSize: 7.1, layout },
        sectionTitle("LES PLUS INDISCIPLINÉS DE LA CLASSE"),
        { table: { widths: [36, "*", 105, 62], body: disciplineRows, dontBreakRows: true }, fontSize: 7.1, layout },
        { text: "LES SIGNATURES", bold: true, alignment: "center", margin: [0, 8, 0, 5] },
        { columns: [
          { text: "LE PROFESSEUR PRINCIPAL", width: "*", alignment: "center", bold: true },
          { text: "LE PRÉFET DES ÉTUDES", width: "*", alignment: "center", bold: true },
          { text: "LE PRINCIPAL", width: "*", alignment: "center", bold: true },
        ], fontSize: 7.8 },
        { columns: [{ text: "\n\n\n\n\n", width: "*" }, { text: "\n\n\n\n\n", width: "*" }, { text: "\n\n\n\n\n", width: "*" }], margin: [0, 4, 0, 0] },
      ],
      styles: { emptyCell: { text: "", fillColor: "white", color: "black" } },
      defaultStyle: { font: "Roboto", fontSize: 7.5, color: "#000000" },
    };
  }

  function buildBulletinPdfHeader(settings, logo = "") {
    const bulletinSettings = settings.bulletin || {};
    const institution = institutionNames(bulletinSettings, settings);
    return { table: { widths: ["*", 72, "*"], body: [[
      { stack: [{ text: "REPUBLIQUE DU CAMEROUN", bold: true }, { text: "PAIX - TRAVAIL - PATRIE", fontSize: 6 }, { text: "MINISTERE DES ENSEIGNEMENTS SECONDAIRES", fontSize: 6 }, { text: "DÉLÉGATION RÉGIONALE DU CENTRE", fontSize: 6 }, { text: "DÉLÉGATION DÉPARTEMENTALE DU MFOUNDI", fontSize: 6 }, { text: institution.french, bold: true, fontSize: 8 }, { text: postalAddress(bulletinSettings.address, "YDE", false) + " - Tél. : " + (bulletinSettings.phone || ""), fontSize: 7 }], alignment: "center" },
      logo ? { image: "establishmentLogo", fit: [62, 62], alignment: "center" } : { text: "", style: "emptyCell" },
      { stack: [{ text: "REPUBLIC OF CAMEROON", bold: true }, { text: "PEACE - WORK - FATHERLAND", fontSize: 6 }, { text: "MINISTRY OF SECONDARY EDUCATION", fontSize: 6 }, { text: "REGIONAL DELEGATION OF THE CENTRE", fontSize: 6 }, { text: "DIVISIONAL DELEGATION OF MFOUNDI", fontSize: 6 }, { text: institution.english, bold: true, fontSize: 8 }, { text: postalAddress(bulletinSettings.address, "YDE", true) + " - Phone: " + (bulletinSettings.phone || ""), fontSize: 7 }], alignment: "center" },
    ]] }, layout: "noBorders", margin: [0, 0, 0, 2] };
  }

  function loadLogoDataUrl() {
    const logo = Storage.db().settings.bulletin?.logo || "";
    if (!logo) return Promise.resolve("");
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const context = canvas.getContext("2d");
          context.drawImage(image, 0, 0);
          const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
          let left = width, top = height, right = -1, bottom = -1;
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              const offset = (y * width + x) * 4;
              const visible = data[offset + 3] > 16 && (data[offset] < 245 || data[offset + 1] < 245 || data[offset + 2] < 245);
              if (!visible) continue;
              left = Math.min(left, x);
              top = Math.min(top, y);
              right = Math.max(right, x);
              bottom = Math.max(bottom, y);
            }
          }
          if (right < left || bottom < top) return resolve(canvas.toDataURL("image/png"));
          const padding = Math.round(Math.max(right - left + 1, bottom - top + 1) * 0.025);
          left = Math.max(0, left - padding);
          top = Math.max(0, top - padding);
          right = Math.min(width - 1, right + padding);
          bottom = Math.min(height - 1, bottom + padding);
          const cropped = document.createElement("canvas");
          cropped.width = right - left + 1;
          cropped.height = bottom - top + 1;
          cropped.getContext("2d").drawImage(canvas, left, top, cropped.width, cropped.height, 0, 0, cropped.width, cropped.height);
          resolve(cropped.toDataURL("image/png"));
        } catch (e) {
          resolve("");
        }
      };
      image.onerror = () => resolve("");
      image.src = logo;
    });
  }

  function loadStudentPhotoDataUrl(student) {
    const photo = Utils.safeImageSrc(student?.photo);
    if (!photo) return Promise.resolve("");
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        try {
          const targetWidth = 300;
          const targetHeight = 400;
          const targetRatio = targetWidth / targetHeight;
          const sourceWidth = image.naturalWidth;
          const sourceHeight = image.naturalHeight;
          const sourceRatio = sourceWidth / sourceHeight;
          const cropWidth = sourceRatio > targetRatio ? sourceHeight * targetRatio : sourceWidth;
          const cropHeight = sourceRatio > targetRatio ? sourceHeight : sourceWidth / targetRatio;
          const cropX = (sourceWidth - cropWidth) / 2;
          const cropY = (sourceHeight - cropHeight) / 2;
          const canvas = document.createElement("canvas");
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          canvas.getContext("2d").drawImage(image, cropX, cropY, cropWidth, cropHeight, 0, 0, targetWidth, targetHeight);
          resolve(canvas.toDataURL("image/png"));
        } catch (error) {
          resolve("");
        }
      };
      image.onerror = () => resolve("");
      image.src = photo;
    });
  }

  async function downloadCouncilPdf(options = {}) {
    if (typeof pdfMake !== "object" || typeof pdfMake.createPdf !== "function") {
      return Utils.toast("PDFMake n'est pas disponible", "error");
    }
    const year = options.year || Storage.db().settings.currentYear;
    const classesWithStudents = eligibleCouncilClasses(Storage.all("classes"), year);
    const classes = filterCouncilClasses(classesWithStudents, { ...options, year });
    if (!classes.length) return Utils.toast("Aucune classe disponible pour ce filtre", "error");
    const periodType = options.periodType === "term" ? "term" : "sequence";
    const periodName = periodType === "term" ? options.term : options.sequence;
    try {
      const logo = await loadLogoDataUrl();
      const first = buildCouncilPdfDefinition(classes[0], options.term, options.sequence, periodType, year, logo);
      classes.slice(1).forEach((classItem) => first.content.push({ text: "", pageBreak: "before" }, ...buildCouncilPdfDefinition(classItem, options.term, options.sequence, periodType, year, logo).content));
      const filename = `Proces-verbaux-conseil-${periodName || "periode"}-${year}.pdf`;
      await Utils.downloadPdfMake(first, filename);
      await Storage.logAction(`Téléchargement des procès-verbaux du conseil de classe : portée « ${options.scope || "all"} », ${classes.length} classe(s), période « ${periodName || "-"} », fichier « ${filename} »`);
      Utils.toast(`${classes.length} procès-verbal(aux) de conseil de classe téléchargé(s)`, "success");
    } catch (error) {
      console.error("Erreur de génération des procès-verbaux", error);
      Utils.toast(`Échec du téléchargement PDF : ${error.message || error}`, "error");
    }
  }

  function classifyCouncilClass(classItem) {
    const label = normalizedLabel(`${classItem?.name || ""} ${classItem?.level || ""}`);
    const technical = /\b(ESF|ESCOM|IH|COME|ELEC|ELECTRICITE)\b/.test(label);
    const section = technical ? "Technique" : "Général";
    const secondCycle = technical ? !/\b\d+(?:ERE|EME)?\s+ANNEE\b/.test(label) : /\b(2NDE|SECONDE|PREMIERE|TERMINALE|TLE)\b|\b1ER[E]?\b/.test(label);
    const specialty = /\bESF\b/.test(label) ? "ESF" : /\bESCOM\b/.test(label) ? "ESCOM" : /\bIH\b|\bCOME\b/.test(label) ? "IH (COME)" : /\b(ELEC|ELECTRICITE)\b/.test(label) ? "ÉLECTRICITÉ" : "Enseignement général";
    return { section, cycle: secondCycle ? "2nd cycle" : "1er cycle", level: classItem?.level || (classItem?.name || "").split(/\s+/).slice(0, 2).join(" ") || "-", specialty };
  }

  function compareCouncilClasses(left, right) {
    const a = classifyCouncilClass(left);
    const b = classifyCouncilClass(right);
    const sectionOrder = a.section === b.section ? 0 : a.section === "Général" ? -1 : 1;
    const cycleOrder = a.cycle === b.cycle ? 0 : a.cycle === "1er cycle" ? -1 : 1;
    const levelOrder = (item) => {
      const n = normalizedLabel(item.name || item.level || "");
      if (/\b6/.test(n)) return 6;
      if (/\b5/.test(n)) return 5;
      if (/\b4/.test(n)) return 4;
      if (/\b3/.test(n)) return 3;
      if (/\b2NDE|SECONDE|\b2\b/.test(n)) return 2;
      if (/PREMIERE|\b1ER|\b1ERE|\b1\b/.test(n)) return 1;
      if (/TERMINALE|TLE/.test(n)) return 0;
      return 99;
    };
    if (!sectionOrder && !cycleOrder && a.section === "Technique") {
      const technicalLevel = (item) => Number(normalizedLabel(item.name || item.level || "").match(/^\d+/)?.[0] || 99);
      const byTechnicalLevel = technicalLevel(left) - technicalLevel(right);
      if (byTechnicalLevel) return byTechnicalLevel;
    }
    return sectionOrder || cycleOrder || levelOrder(right) - levelOrder(left) || String(left.name || "").localeCompare(String(right.name || ""), "fr");
  }

  function filterCouncilClasses(classes, options = {}) {
    const scope = options.scope || "all";
    const target = String(options.target || "");
    return classes.filter((classItem) => {
      if (options.year && !councilStudentsForClass(classItem, options.year).length && normalizeCouncilYear(classItem.year) !== normalizeCouncilYear(options.year)) return false;
      const profile = classifyCouncilClass(classItem);
      if (scope === "section") return target ? profile.section === target : true;
      if (scope === "cycle") return target ? `${profile.section}|${profile.cycle}` === target : true;
      if (scope === "specialty") return profile.section === "Technique" && profile.specialty === target;
      if (scope === "class") return String(classItem.id) === target;
      return true;
    }).sort(compareCouncilClasses);
  }

  function averageBandIndex(value) {
    const average = finiteAverage(value);
    if (average === null) return -1;
    if (average < 5) return 0;
    if (average < 8) return 1;
    if (average < 10) return 2;
    if (average < 12) return 3;
    if (average < 14) return 4;
    if (average < 16) return 5;
    return average <= 20 ? 6 : -1;
  }

  function councilDistinctionBand(value) {
    const average = finiteAverage(value);
    if (average === null) return null;
    if (average >= 16) return "congratulations";
    if (average >= 14) return "encouragement";
    if (average >= 12) return "honour";
    return null;
  }

  function isCouncilMale(gender) {
    return ["m", "male", "masculin", "homme", "garcon"].includes(normalizedLabel(gender).toLowerCase());
  }

  function isCouncilFemale(gender) {
    return ["f", "female", "feminin", "femme", "fille"].includes(normalizedLabel(gender).toLowerCase());
  }

  function isRepeatingCouncilStudent(student) {
    return Boolean(student?.repeating || student?.isRepeating || student?.redoublant || /redoubl|repeat/i.test(String(student?.status || "")));
  }

  function councilRecordMatchesPeriod(record, term, sequence, periodType, year) {
    const date = String(record?.date || "");
    if (year && date) {
      const [startYear, endYear] = String(year).split("-").map(Number);
      const recordYear = Number(date.slice(0, 4));
      if (Number.isFinite(startYear) && Number.isFinite(endYear) && (recordYear < startYear || recordYear > endYear)) return false;
    }
    if (record?.term && String(record.term) !== String(term)) return false;
    return periodType !== "sequence" || !record?.sequence || String(record.sequence) === String(sequence);
  }

  function councilAttendanceStats(studentId, term, sequence, periodType, year) {
    const records = Storage.all("attendance").filter((record) => record.type === "student" && String(record.personId) === String(studentId) && councilRecordMatchesPeriod(record, term, sequence, periodType, year));
    return records.reduce((stats, record) => {
      const status = normalizedLabel(record.status);
      if (status.includes("EXCLUSION")) stats.exclusions++;
      if (status.includes("ABSENT") && record.justified) stats.justified++;
      if (status.includes("ABSENT") && !record.justified) stats.unjustified++;
      if (status.includes("ABSENT")) stats.total++;
      return stats;
    }, { total: 0, justified: 0, unjustified: 0, exclusions: 0 });
  }

  return { render, loadLogoDataUrl, classifyCouncilClass, compareCouncilClasses, filterCouncilClasses, eligibleCouncilClasses, councilStudentsForClass, averageBandIndex, councilDistinctionBand, buildCouncilStatistics, buildCouncilPdfDefinition, downloadCouncilPdf };
})();
