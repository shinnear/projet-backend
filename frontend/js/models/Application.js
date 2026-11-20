export const APPLICATION_STATUSES = [
  'SUBMITTED',
  'SHORTLISTED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN'
];

/** Domain model for a student application. */
export class Application {
  constructor(data = {}) {
    this.id = data._id || data.id || '';
    this.internshipId = data.internshipId || '';
    this.studentId = data.studentId || '';
    this.fullName = data.fullName || '';
    this.email = data.email || '';
    this.phone = data.phone || '';
    this.school = data.school || '';
    this.level = data.level || '';
    this.specialty = data.specialty || '';
    this.cvUrl = data.cvUrl || '';
    this.availability = data.availability || null;
    this.coverLetter = data.coverLetter || '';
    this.coverLetterUrl = data.coverLetterUrl || '';
    this.meetLink = data.meetLink || '';
    this.meetDate = data.meetDate || null;
    this.status = data.status || 'SUBMITTED';
    this.createdAt = data.createdAt || null;
    this.updatedAt = data.updatedAt || null;
  }

  static fromJson(data) {
    return new Application(data);
  }

  static listFromJson(payload) {
    const items = payload && Array.isArray(payload.data) ? payload.data : [];
    return items.map((item) => new Application(item));
  }

  get canWithdraw() {
    return this.status === 'SUBMITTED' || this.status === 'SHORTLISTED';
  }

  get isActive() {
    return ['SUBMITTED', 'SHORTLISTED', 'ACCEPTED'].includes(this.status);
  }

  /** Body sent to POST /api/internships/:id/applications */
  toPayload() {
    return {
      fullName: this.fullName,
      email: this.email || undefined,
      phone: this.phone || undefined,
      school: this.school,
      level: this.level,
      specialty: this.specialty || undefined,
      cvUrl: this.cvUrl || undefined,
      availability: this.availability || undefined,
      coverLetter: this.coverLetter,
      coverLetterUrl: this.coverLetterUrl || undefined
    };
  }
}