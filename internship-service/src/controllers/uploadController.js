const ApiError = require('../utils/apiError');

/** POST /api/uploads ÔÇö re├ºoit un PDF et renvoie son URL publique. */
async function uploadFile(req, res, next) {
  try {
    if (!req.file) throw new ApiError(400, 'NO_FILE', 'Aucun fichier re├ºu (champ ┬½ file ┬╗)');
    res.status(201).json({
      url: `/uploads/${req.file.filename}`,
      name: req.file.originalname,
      size: req.file.size,
      mimeType: 'application/pdf'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { uploadFile };