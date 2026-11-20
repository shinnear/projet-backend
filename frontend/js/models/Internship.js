export const INTERNSHIP_TYPES = [
  'STAGE_PFE',
  'STAGE_ETE',
  'STAGE_OBSERVATION',
  'ALTERNANCE'
];

export const INTERNSHIP_STATUSES = ['OPEN', 'CLOSED', 'EXPIRED'];

/** Domain model for an internship offer. */
export class Internship {
  constructor(data = {}) {
    this.id = data._id || data.id || '';
    this.companyId = data.companyId || '';
    this.employerId = data.employerId || '';
    this.title = data.title || '';
    this.description = data.description || '';
    this.type = data.type || 'STAGE_PFE';
    this.domain = data.domain || '';
    this.metier = data.metier || '';
    this.skills = Array.isArray(data.skills) ? data.skills : [];
    this.region = data.region || '';
    this.durationMonths = Number(data.durationMonths || 0);
    this.startDate = data.startDate || null;
    this.remunerated = Boolean(data.remunerated);
    this.salary = Number(data.salary || 0);
    this.places = Number(data.places ?? 1);
    this.status = data.status || 'OPEN';
    this.deadline = data.deadline || null;
    this.createdAt = data.createdAt || null;
    this.updatedAt = data.updatedAt || null;
  }

  static fromJson(data) {
    return new Internship(data);
  }

  static listFromJson(payload) {
    const items = payload && Array.isArray(payload.data) ? payload.data : [];
    return items.map((item) => new Internship(item));
  }

  get isOpen() {
    return this.status === 'OPEN' && this.remainingPlaces > 0;
  }

  get remainingPlaces() {
    return this.places;
  }

  get deadlineLabel() {
    if (!this.deadline) return '—';
    return new Date(this.deadline).toLocaleDateString('fr-FR');
  }

  toCreatePayload() {
    return {
      companyId: this.companyId || undefined,
      title: this.title,
      description: this.description,
      type: this.type,
      domain: this.domain,
      metier: this.metier,
      skills: this.skills,
      region: this.region,
      durationMonths: this.durationMonths,
      startDate: this.startDate || undefined,
      remunerated: this.remunerated,
      salary: this.salary,
      places: this.places,
      deadline: this.deadline
    };
  }
}
