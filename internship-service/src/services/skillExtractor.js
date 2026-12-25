/**
 * Skill extraction from free text (CV, internship description, ...).
 *
 * The dictionary maps a canonical skill name to a list of aliases/keywords.
 * Matching is case- and accent-insensitive, with word boundaries so that
 * 'java' does not match inside 'javascript'.
 */

const SKILL_DICTIONARY = [
  // Languages
  { name: 'JavaScript', aliases: ['javascript', 'js', 'ecmascript', 'es6'] },
  { name: 'TypeScript', aliases: ['typescript', 'ts'] },
  { name: 'Python', aliases: ['python', 'py'] },
  { name: 'Java', aliases: ['java', 'jvm'] },
  { name: 'C++', aliases: ['c++', 'cpp'] },
  { name: 'C#', aliases: ['c#', 'csharp', '.net', 'dotnet'] },
  { name: 'PHP', aliases: ['php'] },
  { name: 'Go', aliases: ['golang', 'go lang'] },
  { name: 'Rust', aliases: ['rust'] },
  { name: 'Ruby', aliases: ['ruby', 'rails', 'ruby on rails'] },
  { name: 'Swift', aliases: ['swift', 'ios'] },
  { name: 'Kotlin', aliases: ['kotlin', 'android'] },
  { name: 'Dart', aliases: ['dart', 'flutter'] },
  { name: 'SQL', aliases: ['sql', 'pl/sql', 'tsql'] },
  // Frontend
  { name: 'HTML', aliases: ['html', 'html5'] },
  { name: 'CSS', aliases: ['css', 'css3', 'sass', 'scss', 'less'] },
  { name: 'React', aliases: ['react', 'reactjs', 'react.js'] },
  { name: 'Angular', aliases: ['angular', 'angularjs'] },
  { name: 'Vue.js', aliases: ['vue', 'vue.js', 'vuejs'] },
  { name: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { name: 'Tailwind', aliases: ['tailwind'] },
  { name: 'Bootstrap', aliases: ['bootstrap'] },
  // Backend / frameworks
  { name: 'Node.js', aliases: ['node.js', 'nodejs', 'node js', 'node'] },
  { name: 'Express', aliases: ['express', 'express.js'] },
  { name: 'NestJS', aliases: ['nestjs', 'nest.js'] },
  { name: 'Spring Boot', aliases: ['spring boot', 'springboot', 'spring'] },
  { name: 'Django', aliases: ['django'] },
  { name: 'Flask', aliases: ['flask'] },
  { name: 'Laravel', aliases: ['laravel'] },
  { name: 'Symfony', aliases: ['symfony'] },
  // Data
  { name: 'MongoDB', aliases: ['mongodb', 'mongo db', 'mongo'] },
  { name: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
  { name: 'MySQL', aliases: ['mysql'] },
  { name: 'Redis', aliases: ['redis'] },
  { name: 'Elasticsearch', aliases: ['elasticsearch', 'elastic search'] },
  { name: 'Pandas', aliases: ['pandas'] },
  { name: 'NumPy', aliases: ['numpy'] },
  { name: 'Scikit-learn', aliases: ['scikit-learn', 'scikit learn', 'sklearn'] },
  { name: 'TensorFlow', aliases: ['tensorflow', 'tensor flow'] },
  { name: 'PyTorch', aliases: ['pytorch', 'py torch'] },
  // DevOps / Cloud
  { name: 'Docker', aliases: ['docker', 'container'] },
  { name: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { name: 'AWS', aliases: ['aws', 'amazon web services', 'ec2', 's3'] },
  { name: 'Azure', aliases: ['azure'] },
  { name: 'GCP', aliases: ['gcp', 'google cloud'] },
  { name: 'CI/CD', aliases: ['ci/cd', 'cicd', 'jenkins', 'github actions', 'gitlab ci'] },
  { name: 'Git', aliases: ['git', 'github', 'gitlab', 'bitbucket'] },
  { name: 'Linux', aliases: ['linux', 'unix', 'bash', 'shell'] },
  // APIs / architecture
  { name: 'REST API', aliases: ['rest', 'rest api', 'restful', 'api rest'] },
  { name: 'GraphQL', aliases: ['graphql', 'graph ql'] },
  { name: 'Microservices', aliases: ['microservices', 'micro services', 'micro-service'] },
  { name: 'WebSocket', aliases: ['websocket', 'web socket', 'socket.io'] },
  // Design
  { name: 'Figma', aliases: ['figma'] },
  { name: 'UX/UI', aliases: ['ux', 'ui', 'ux/ui', 'ux design', 'ui design'] },
  { name: 'Photoshop', aliases: ['photoshop', 'adobe photoshop'] },
  // Data science / ML
  { name: 'Machine Learning', aliases: ['machine learning', 'ml', 'apprentissage automatique'] },
  { name: 'Deep Learning', aliases: ['deep learning'] },
  { name: 'NLP', aliases: ['nlp', 'traitement du langage naturel', 'traitement du langage'] },
  { name: 'Data Science', aliases: ['data science', 'data scientist', 'science des donn├®es'] },
  { name: 'Big Data', aliases: ['big data', 'hadoop', 'spark'] },
  // Business / soft skills
  { name: 'Agile', aliases: ['agile', 'scrum', 'kanban'] },
  { name: 'Project Management', aliases: ['project management', 'gestion de projet', 'chef de projet'] },
  { name: 'Marketing', aliases: ['marketing', 'digital marketing', 'seo', 'sea'] },
  { name: 'Communication', aliases: ['communication'] }
];

function normalize(text) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function aliasInText(alias, text) {
  const a = normalize(alias).trim();
  if (!a) return false;
  const escaped = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('(^|[^a-z0-9+#])' + escaped + '([^a-z0-9+#]|$)', 'i');
  return re.test(text);
}

function extractSkills(text) {
  const norm = ' ' + normalize(text) + ' ';
  const found = new Set();
  for (const entry of SKILL_DICTIONARY) {
    for (const alias of entry.aliases) {
      if (aliasInText(alias, norm)) {
        found.add(entry.name);
        break;
      }
    }
  }
  return Array.from(found);
}

function offerSkills(internship) {
  const parts = [
    internship.metier,
    internship.title,
    internship.description,
    internship.domain,
    ...(Array.isArray(internship.skills) ? internship.skills : [])
  ].join(' ');
  const extracted = extractSkills(parts);
  const explicit = (Array.isArray(internship.skills) ? internship.skills : [])
    .map((s) => String(s).trim())
    .filter(Boolean);
  const canonicalExplicit = explicit.map((s) => {
    const n = normalize(s);
    const entry = SKILL_DICTIONARY.find((e) => e.aliases.some((a) => normalize(a) === n) || normalize(e.name) === n);
    return entry ? entry.name : s;
  });
  return Array.from(new Set([...extracted, ...canonicalExplicit]));
}

/**
 * Score an internship against a set of CV skills.
 *
 * Produces a graduated 0-100 score (not just 0/100) by combining:
 *   - skill coverage of the offer (how many of the offer's skills are in the CV)
 *   - text relevance (how many CV skills appear anywhere in the offer text)
 *   - m├®tier bonus, region/type bonuses
 */
function scoreOffer(internship, cvSkills) {
  const oSkills = offerSkills(internship);
  const cvSet = new Set(cvSkills);
  const matched = oSkills.filter((s) => cvSet.has(s));
  const missing = oSkills.filter((s) => !cvSet.has(s));

  // Text relevance: count CV skills that appear in the full offer text.
  const offerText = normalize([internship.metier, internship.title, internship.description, internship.domain, ...(Array.isArray(internship.skills) ? internship.skills : [])].join(' '));
  let textMatches = 0;
  const textMatchedSkills = [];
  for (const skill of cvSkills) {
    const entry = SKILL_DICTIONARY.find((e) => e.name === skill);
    const aliases = entry ? entry.aliases : [skill];
    if (aliases.some((a) => aliasInText(a, offerText)) || aliasInText(skill, offerText)) {
      textMatches++;
      if (!matched.includes(skill)) textMatchedSkills.push(skill);
    }
  }

  // Skill coverage of the offer (0..1).
  const skillCoverage = oSkills.length ? matched.length / oSkills.length : 0;
  // Text relevance (0..1): share of CV skills that appear in the offer text.
  const textCoverage = cvSkills.length ? textMatches / cvSkills.length : 0;

  // Combine: 45% skill coverage + 45% text relevance + 10% base for any overlap.
  let overlapBonus = (matched.length > 0 || textMatches > 0) ? 0.10 : 0;
  let score = Math.round((skillCoverage * 0.45 + textCoverage * 0.45 + overlapBonus) * 100);

  const reasons = [];
  const allCommon = Array.from(new Set([...matched, ...textMatchedSkills]));
  if (allCommon.length) {
    reasons.push(`Comp├®tences li├®es : ${allCommon.join(', ')}`);
  }
  if (internship.metier) {
    const metierSkills = extractSkills(internship.metier);
    const metierMatch = metierSkills.filter((s) => cvSet.has(s));
    if (metierMatch.length) {
      score = Math.min(100, score + 8);
      reasons.push(`M├®tier correspondant (${internship.metier})`);
    } else {
      // soft m├®tier: any CV skill word appears in m├®tier text
      const metierNorm = normalize(internship.metier);
      const soft = cvSkills.some((s) => metierNorm.includes(normalize(s)) || normalize(s).split(/\s+/).some((w) => w.length > 3 && metierNorm.includes(w)));
      if (soft) {
        score = Math.min(100, score + 4);
        reasons.push(`M├®tier proche : ${internship.metier}`);
      }
    }
  }
  if (internship.region) reasons.push(`R├®gion : ${internship.region}`);
  if (internship.type) reasons.push(`Type : ${internship.type}`);
  if (missing.length) reasons.push(`├Ç renforcer : ${missing.join(', ')}`);
  if (score <= 5 && cvSkills.length && (matched.length === 0 && textMatches === 0)) {
    score = 0;
    reasons.unshift('Aucune comp├®tence commune d├®tect├®e');
  }
  if (!cvSkills.length) {
    score = 0;
    reasons.unshift('Aucune comp├®tence d├®tect├®e dans le CV');
  }

  return { score, matchedSkills: allCommon.length ? allCommon : matched, missingSkills: missing, reasons, offerSkills: oSkills };
}

module.exports = { SKILL_DICTIONARY, normalize, extractSkills, offerSkills, scoreOffer, aliasInText };