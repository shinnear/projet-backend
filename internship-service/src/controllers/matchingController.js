const fs = require('fs');
const pdfParse = require('pdf-parse');
const Internship = require('../models/Internship');
const ApiError = require('../utils/apiError');
const { extractSkills, scoreOffer } = require('../services/skillExtractor');

async function extractTextFromPdf(filePath) {
  const buffer = fs.readFileSync(filePath);
  try {
    const data = await pdfParse(buffer);
    if (data && data.text && data.text.trim().length > 20) {
      return data.text;
    }
  } catch (e) {
    // fall through to raw extraction
  }
  // Fallback: scan raw bytes for readable skill keywords.
  return buffer.toString('latin1');
}

async function matchCv(req, res, next) {
  try {
    if (!req.file) throw new ApiError(400, 'NO_FILE', 'Aucun CV re├ºu (champ ┬½ cv ┬╗)');
    const text = await extractTextFromPdf(req.file.path);
    const cvSkills = extractSkills(text);

    const status = req.query.status || 'OPEN';
    const filter = {};
    if (status) filter.status = status;
    const internships = await Internship.find(filter).sort({ createdAt: -1 }).limit(50);

    const matches = internships.map((internship) => {
      const { score, matchedSkills, missingSkills, reasons, offerSkills } = scoreOffer(internship, cvSkills);
      return {
        internship: internship.toObject ? internship.toObject() : internship,
        score,
        matchedSkills,
        missingSkills,
        reasons,
        offerSkills
      };
    }).sort((a, b) => b.score - a.score);

    // Clean up the uploaded file after processing (best effort).
    try { fs.unlinkSync(req.file.path); } catch (e) {}

    res.json({
      cvSkills,
      textPreview: text.slice(0, 300),
      total: matches.length,
      matches
    });
  } catch (e) { next(e); }
}

module.exports = { matchCv, extractTextFromPdf };