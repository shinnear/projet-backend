export const AGREEMENT_STATUSES = [
  'DRAFT',
  'SENT',
  'SIGNED_BY_COMPANY',
  'SIGNED_BY_STUDENT',
  'ACTIVE',
  'COMPLETED',
  'CANCELLED'
];

/** Domain model for an internship agreement. */
export class Agreement {
  constructor(data = {}) {
    this.id = data._id || data.id || '';
    this.applicationId = data.applicationId || '';
    this.internshipId = data.internshipId || '';
    this.studentId = data.studentId || '';
    this.companyId = data.companyId || '';
    this.startDate = data.startDate || null;
    this.endDate = data.endDate || null;
    this.tutorName = data.tutorName || '';
    this.status = data.status || 'DRAFT';
    this.signedByCompanyAt = data.signedByCompanyAt || null;
    this.signedByStudentAt = data.signedByStudentAt || null;
    this.createdAt = data.createdAt || null;
    this.updatedAt = data.updatedAt || null;
  }

  static fromJson(data) {
    return new Agreement(data);
  }

  static listFromJson(payload) {
    const items = payload && Array.isArray(payload.data) ? payload.data : [];
    return items.map((item) => new Agreement(item));
  }

  get isSignedByCompany() {
    return Boolean(this.signedByCompanyAt);
  }

  get isSignedByStudent() {
    return Boolean(this.signedByStudentAt);
  }

  get isActive() {
    return this.status === 'ACTIVE';
  }

  get canBeSent() {
    return this.status === 'DRAFT';
  }

  get canBeCancelled() {
    return this.status !== 'COMPLETED' && this.status !== 'CANCELLED';
  }
}
