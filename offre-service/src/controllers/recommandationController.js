const axios = require('axios');
const Offre = require('../models/Offre');
const Recommandation = require('../models/Recommandation');
const { paginate, paginationMeta, buildSort } = require('../utils/query');

const USER_SERVICE_URL = () => process.env.USER_SERVICE_URL || 'http://localhost:3001';
const internalHeaders = () => ({ 'x-service-token': process.env.SERVICE_TOKEN });

/* ---------- Calcul du score ----------
   Score = % des comp├®tences requises que le candidat poss├¿de (0 ├á 100).
   Si votre ancien computeScore ├®tait diff├®rent, remplacez cette fonction
   par la v├┤tre (elle doit renvoyer les m├¬mes 3 champs). */
const normalize = (s) => String(s).trim().toLowerCase();

const computeScore = (requises = [], possedees = []) => {
  const req = (requises || []).map((c) => ({ raw: c, key: normalize(c) }));
  const have = new Set((possedees || []).map(normalize));

  if (req.length === 0) {
    return {
      score: 0,
      competencesCorrespondantes: [],
      raisonRecommandation: "L'offre ne pr├®cise aucune comp├®tence requise",
    };
  }

  const competencesCorrespondantes = req.filter((c) => have.has(c.key)).map((c) => c.raw);
  const score = Math.round((competencesCorrespondantes.length / req.length) * 100);

  const raisonRecommandation = competencesCorrespondantes.length
    ? `${competencesCorrespondantes.length}/${req.length} comp├®tences en commun : ${competencesCorrespondantes.join(', ')}`
    : 'Aucune comp├®tence requise en commun';

  return { score, competencesCorrespondantes, raisonRecommandation };
};

// V├®rifie que l'offre existe ET appartient au recruteur connect├®
const getOwnedOffre = async (offreId, userId, res) => {
  const offre = await Offre.findById(offreId);
  if (!offre) { res.status(404).json({ message: 'Offre non trouv├®e' }); return null; }
  if (offre.recruteurId !== userId) {
    res.status(403).json({ message: 'Cette offre ne vous appartient pas' }); return null;
  }
  return offre;
};

/* ---------- CREATE en masse (bulkWrite au lieu de N requ├¬tes) ---------- */
const generateRecommandations = async (req, res) => {
  try {
    const offre = await getOwnedOffre(req.params.offreId, req.user.id, res);
    if (!offre) return;
    if (offre.statut !== 'active')
      return res.status(400).json({ message: 'Offre ferm├®e : g├®n├®ration impossible' });

    let users;
    try {
      ({ data: users } = await axios.get(`${USER_SERVICE_URL()}/internal/users`,
                                         { headers: internalHeaders() }));
    } catch (err) {
      return res.status(502).json({ message: 'Impossible de contacter user-service' });
    }
    if (!Array.isArray(users) || !users.length)
      return res.json({ message: 'Aucun candidat trouv├®', total: 0 });

    const ops = users.map((u) => {
      const { score, competencesCorrespondantes, raisonRecommandation } =
        computeScore(offre.competencesRequises, u.competences);
      return { updateOne: {
        filter: { offreId: offre._id, candidatId: String(u._id || u.userId || u.id) },
        update: { $set: { candidatNom: u.nom, candidatPrenom: u.prenom, score,
                          raisonRecommandation, competencesCorrespondantes,
                          dateGeneree: new Date() } },
        upsert: true } };
    });
    await Recommandation.bulkWrite(ops);

    res.status(201).json({ message: `${ops.length} recommandations g├®n├®r├®es`,
                           offreId: offre._id, offreTitre: offre.titre });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

/* ---------- CREATE unitaire ---------- */
// POST /recommandations  { offreId, candidatId }
const createRecommandation = async (req, res) => {
  try {
    const { offreId, candidatId } = req.body;
    if (!offreId || !candidatId)
      return res.status(400).json({ message: 'offreId et candidatId sont requis' });
    if (!require('mongoose').isValidObjectId(offreId))
      return res.status(400).json({ message: 'offreId invalide' });

    const offre = await getOwnedOffre(offreId, req.user.id, res);
    if (!offre) return;

    let u;
    try {
      ({ data: u } = await axios.get(
        `${USER_SERVICE_URL()}/internal/users/${candidatId}/competences`,
        { headers: internalHeaders() }));
    } catch { return res.status(404).json({ message: 'Candidat introuvable' }); }

    const s = computeScore(offre.competencesRequises, u.competences);
    const rec = await Recommandation.create({
      offreId: offre._id, candidatId: String(u.userId || u._id || candidatId),
      candidatNom: u.nom, candidatPrenom: u.prenom, ...s });
    res.status(201).json(rec);
  } catch (err) {
    res.status(err.code === 11000 ? 409 : 500).json({
      message: err.code === 11000 ? 'Recommandation d├®j├á existante' : err.message });
  }
};

/* ---------- READ liste (pagination + filtre minScore + tri) ---------- */
const getRecommandationsByOffre = async (req, res) => {
  try {
    const offre = await getOwnedOffre(req.params.offreId, req.user.id, res);
    if (!offre) return;
    const { page, limit, skip } = paginate(req.query);
    const filter = { offreId: offre._id };
    if (req.query.minScore && !Number.isNaN(Number(req.query.minScore)))
      filter.score = { $gte: Number(req.query.minScore) };

    const sort = buildSort(req.query.sort, ['score', 'dateGeneree', 'candidatNom'], { score: -1 });
    const [total, recommandations] = await Promise.all([
      Recommandation.countDocuments(filter),
      Recommandation.find(filter).sort(sort).skip(skip).limit(limit),
    ]);
    res.json({ ...paginationMeta(total, page, limit),
               offreId: offre._id, offreTitre: offre.titre, recommandations });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

/* ---------- READ d├®tail ---------- */
const getRecommandationById = async (req, res) => {
  try {
    const rec = await Recommandation.findById(req.params.id).populate('offreId');
    if (!rec) return res.status(404).json({ message: 'Recommandation non trouv├®e' });
    const isOwner = rec.offreId && rec.offreId.recruteurId === req.user.id;
    const isCandidate = rec.candidatId === req.user.id;
    if (!isOwner && !isCandidate) return res.status(403).json({ message: 'Acc├¿s refus├®' });
    res.json(rec);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

/* ---------- READ c├┤t├® candidat : "les offres qui me correspondent" ---------- */
const getMesRecommandations = async (req, res) => {
  try {
    const { page, limit, skip } = paginate(req.query);
    const filter = { candidatId: req.user.id };
    const [total, recommandations] = await Promise.all([
      Recommandation.countDocuments(filter),
      Recommandation.find(filter).sort({ score: -1 }).skip(skip).limit(limit).populate('offreId'),
    ]);
    res.json({ ...paginationMeta(total, page, limit), recommandations });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

/* ---------- UPDATE : recalculer le score ---------- */
const recalculateRecommandation = async (req, res) => {
  try {
    const rec = await Recommandation.findById(req.params.id);
    if (!rec) return res.status(404).json({ message: 'Recommandation non trouv├®e' });
    const offre = await getOwnedOffre(rec.offreId, req.user.id, res);
    if (!offre) return;

    let u;
    try {
      ({ data: u } = await axios.get(
        `${USER_SERVICE_URL()}/internal/users/${rec.candidatId}/competences`,
        { headers: internalHeaders() }));
    } catch { return res.status(502).json({ message: 'Impossible de r├®cup├®rer le candidat' }); }

    Object.assign(rec, computeScore(offre.competencesRequises, u.competences),
                  { dateGeneree: new Date() });
    await rec.save();
    res.json(rec);
  } catch (err) { res.status(500).json({ message: err.message }); }
};

/* ---------- DELETE (avec contr├┤le de propri├®t├®) ---------- */
const deleteRecommandation = async (req, res) => {
  try {
    const rec = await Recommandation.findById(req.params.id);
    if (!rec) return res.status(404).json({ message: 'Recommandation non trouv├®e' });
    if (!(await getOwnedOffre(rec.offreId, req.user.id, res))) return;
    await rec.deleteOne();
    res.json({ message: 'Recommandation supprim├®e' });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

const deleteAllByOffre = async (req, res) => {
  try {
    const offre = await getOwnedOffre(req.params.offreId, req.user.id, res);
    if (!offre) return;
    const r = await Recommandation.deleteMany({ offreId: offre._id });
    res.json({ message: `${r.deletedCount} recommandation(s) supprim├®e(s)` });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

/* ---------- STATS ---------- */
// GET /recommandations/stats/offre/:offreId
const getStatsByOffre = async (req, res) => {
  try {
    const offre = await getOwnedOffre(req.params.offreId, req.user.id, res);
    if (!offre) return;
    const [r] = await Recommandation.aggregate([
      { $match: { offreId: offre._id } },
      { $facet: {
          resume: [{ $group: { _id: null, total: { $sum: 1 }, scoreMoyen: { $avg: '$score' },
                               scoreMax: { $max: '$score' }, scoreMin: { $min: '$score' },
                               qualifies: { $sum: { $cond: [{ $gte: ['$score', 70] }, 1, 0] } } } },
                   { $project: { _id: 0 } }],
          distribution: [{ $bucket: { groupBy: '$score', boundaries: [0, 25, 50, 75, 101],
                                      default: 'autre', output: { count: { $sum: 1 } } } }],
          top5: [{ $sort: { score: -1 } }, { $limit: 5 },
                 { $project: { candidatNom: 1, candidatPrenom: 1, score: 1 } }],
      } },
    ]);
    res.json({ offreId: offre._id, offreTitre: offre.titre,
               ...(r.resume[0] || { total: 0 }), distribution: r.distribution, top5: r.top5 });
  } catch (err) { res.status(500).json({ message: err.message }); }
};

module.exports = {
  generateRecommandations,
  createRecommandation,
  getRecommandationsByOffre,
  getRecommandationById,
  getMesRecommandations,
  recalculateRecommandation,
  deleteRecommandation,
  deleteAllByOffre,
  getStatsByOffre,
};