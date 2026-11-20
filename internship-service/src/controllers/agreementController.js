const Agreement = require('../models/Agreement');
const Internship = require('../models/Internship');
const { AGREEMENT_TRANSITIONS } = require('../utils/constants');
const ApiError = require('../utils/apiError');

/**
 * The company side of an agreement can be identified in two ways:
 * - agreement.companyId (company entity used when the offer was created)
 * - internship.employerId (the employer account that owns the offer)
 * Both are accepted so an employer keeps control even when the offer was
 * created on behalf of a company.
 */
async function isCompanyParty(agreement, user) {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (agreement.companyId === user.userId) return true;

  const internship = await Internship.findById(agreement.internshipId).select('employerId companyId');
  if (!internship) return false;
  return internship.employerId === user.userId || internship.companyId === user.userId;
}

async function isParty(agreement, user) {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  if (agreement.studentId === user.userId) return true;
  return isCompanyParty(agreement, user);
}

async function loadAgreement(id) {
  const agreement = await Agreement.findById(id);
  if (!agreement) throw new ApiError(404, 'NOT_FOUND', 'Agreement not found');
  return agreement;
}

async function getAgreement(req, res, next) {
  try {
    const agreement = await loadAgreement(req.params.id);
    if (!(await isParty(agreement, req.user))) {
      throw new ApiError(403, 'FORBIDDEN', 'Not your agreement');
    }
    res.json(agreement);
  } catch (error) {
    next(error);
  }
}

async function listAgreements(req, res, next) {
  try {
    const filter = {};

    if (req.user.role === 'STUDENT') {
      filter.studentId = req.user.userId;
    } else if (req.user.role !== 'ADMIN') {
      const internships = await Internship.find({ employerId: req.user.userId }).select('_id');
      filter.$or = [
        { companyId: req.user.userId },
        { internshipId: { $in: internships.map((internship) => internship._id) } }
      ];
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));

    const [items, total] = await Promise.all([
      Agreement.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      Agreement.countDocuments(filter)
    ]);

    res.json({ data: items, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
}

async function getAgreementByApplication(req, res, next) {
  try {
    const agreement = await Agreement.findOne({ applicationId: req.params.applicationId });
    if (!agreement) throw new ApiError(404, 'NOT_FOUND', 'Agreement not found');
    if (!(await isParty(agreement, req.user))) {
      throw new ApiError(403, 'FORBIDDEN', 'Not your agreement');
    }
    res.json(agreement);
  } catch (error) {
    next(error);
  }
}

async function sendAgreement(req, res, next) {
  try {
    const agreement = await loadAgreement(req.params.id);
    if (!(await isCompanyParty(agreement, req.user))) {
      throw new ApiError(403, 'FORBIDDEN', 'Only the company can send the agreement');
    }
    if (agreement.status !== 'DRAFT') {
      throw new ApiError(400, 'INVALID_TRANSITION', `Cannot send an agreement in status ${agreement.status}`);
    }
    agreement.status = 'SENT';
    agreement.sentAt = new Date();
    await agreement.save();
    res.json(agreement);
  } catch (error) {
    next(error);
  }
}

async function signAgreement(req, res, next) {
  try {
    const agreement = await loadAgreement(req.params.id);

    const company = await isCompanyParty(agreement, req.user);
    const student = req.user.role === 'ADMIN' || agreement.studentId === req.user.userId;

    if (!company && !student) {
      throw new ApiError(403, 'FORBIDDEN', 'Not your agreement');
    }

    // An ADMIN chooses the side with { "as": "company" | "student" }.
    const signAsCompany = req.user.role === 'ADMIN' ? req.body && req.body.as === 'company' : company;

    if (signAsCompany) {
      if (agreement.signedByCompanyAt) {
        throw new ApiError(409, 'ALREADY_SIGNED', 'Company already signed');
      }
      if (!['SENT', 'SIGNED_BY_STUDENT'].includes(agreement.status)) {
        throw new ApiError(400, 'INVALID_TRANSITION', `Cannot sign from status ${agreement.status}`);
      }
      agreement.signedByCompanyAt = new Date();
      agreement.status = agreement.signedByStudentAt ? 'ACTIVE' : 'SIGNED_BY_COMPANY';
    } else {
      if (agreement.signedByStudentAt) {
        throw new ApiError(409, 'ALREADY_SIGNED', 'Student already signed');
      }
      if (!['SENT', 'SIGNED_BY_COMPANY'].includes(agreement.status)) {
        throw new ApiError(400, 'INVALID_TRANSITION', `Cannot sign from status ${agreement.status}`);
      }
      agreement.signedByStudentAt = new Date();
      agreement.status = agreement.signedByCompanyAt ? 'ACTIVE' : 'SIGNED_BY_STUDENT';
    }

    await agreement.save();
    res.json(agreement);
  } catch (error) {
    next(error);
  }
}

async function cancelAgreement(req, res, next) {
  try {
    const agreement = await loadAgreement(req.params.id);
    if (!(await isParty(agreement, req.user))) {
      throw new ApiError(403, 'FORBIDDEN', 'Not your agreement');
    }
    const allowed = AGREEMENT_TRANSITIONS[agreement.status] || [];
    if (!allowed.includes('CANCELLED')) {
      throw new ApiError(400, 'INVALID_TRANSITION', `Cannot cancel an agreement in status ${agreement.status}`);
    }
    agreement.status = 'CANCELLED';
    await agreement.save();
    res.json(agreement);
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAgreement,
  getAgreementByApplication,
  listAgreements,
  sendAgreement,
  signAgreement,
  cancelAgreement
};
