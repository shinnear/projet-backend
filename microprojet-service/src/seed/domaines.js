const Domaine = require('../models/Domaine');

const DEFAULT_DOMAINES = [
  { nom: 'D├®veloppement Web', description: 'Applications et sites web', icone: '­ƒîÉ' },
  { nom: 'D├®veloppement Mobile', description: 'Applications iOS et Android', icone: '­ƒô▒' },
  { nom: 'Data Science', description: 'Analyse de donn├®es et machine learning', icone: '­ƒôè' },
  { nom: 'DevOps', description: 'CI/CD, infrastructure et d├®ploiement', icone: 'ÔÜÖ´©Å' },
  { nom: 'Design UI/UX', description: 'Design d\'interfaces et exp├®rience utilisateur', icone: '­ƒÄ¿' },
  { nom: 'Marketing Digital', description: 'SEO, r├®seaux sociaux et campagnes digitales', icone: '­ƒôú' },
  { nom: 'Finance', description: 'Comptabilit├®, analyse financi├¿re et investissement', icone: '­ƒÆ░' },
  { nom: 'Intelligence Artificielle', description: 'IA, NLP et vision par ordinateur', icone: '­ƒñû' },
  { nom: 'Cybers├®curit├®', description: 'S├®curit├® des syst├¿mes et r├®seaux', icone: '­ƒöÆ' },
  { nom: 'Blockchain', description: 'Technologies d├®centralis├®es et smart contracts', icone: '­ƒöù' },
];

/**
 * Seeds default domaines if the collection is empty.
 * Safe to call on every startup.
 */
const seedDomaines = async () => {
  try {
    const count = await Domaine.countDocuments();
    if (count === 0) {
      await Domaine.insertMany(DEFAULT_DOMAINES);
      console.log(`[microprojet-service] Seeded ${DEFAULT_DOMAINES.length} domaines`);
    } else {
      console.log(`[microprojet-service] Domaines already seeded (${count} found)`);
    }
  } catch (err) {
    console.error('[microprojet-service] Seed error:', err.message);
  }
};

module.exports = seedDomaines;