const request = require('supertest');
const app = require('../src/app');
const Internship = require('../src/models/Internship');
const Application = require('../src/models/Application');
const Agreement = require('../src/models/Agreement');
const { tokenFor } = require('./helpers');

jest.mock('../src/services/discoveryClient', () => ({
  getServiceUrl: jest.fn().mockResolvedValue('http://localhost:9999')
}));
jest.mock('../src/services/authClient', () => ({
  getUser: jest.fn().mockResolvedValue({ id: 'u1', role: 'STUDENT' })
}));
jest.mock('../src/services/jobsClient', () => ({
  getCompany: jest.fn().mockResolvedValue({ id: 'c1' })
}));

const employerToken = tokenFor({ userId: 'emp1', role: 'EMPLOYER' });
const employer2Token = tokenFor({ userId: 'emp2', role: 'EMPLOYER' });
const studentToken = tokenFor({ userId: 'stu1', role: 'STUDENT' });

describe('Internship service', () => {
  let internshipId;
  beforeEach(async () => {
    const res = await request(app).post('/api/internships').set('Authorization', `Bearer ${employerToken}`).send({
      companyId: 'company1', title: 'Stage PFE', type: 'STAGE_PFE', metier: 'D├®veloppeur',
      deadline: new Date(Date.now() + 86400000).toISOString(), places: 1
    });
    internshipId = res.body._id;
  });

  test('student cannot create internship (403)', async () => {
    const res = await request(app).post('/api/internships').set('Authorization', `Bearer ${studentToken}`).send({ title: 'x', type: 'STAGE_PFE', deadline: new Date().toISOString() });
    expect(res.status).toBe(403);
  });

  test('other employer cannot manage internship (403)', async () => {
    const res = await request(app).patch(`/api/internships/${internshipId}/close`).set('Authorization', `Bearer ${employer2Token}`);
    expect(res.status).toBe(403);
  });

  test('offers can be filtered by metier (case-insensitive)', async () => {
    const match = await request(app).get('/api/internships?metier=D%C3%89VELOPPEUR');
    expect(match.status).toBe(200);
    expect(match.body.data.some((item) => item._id === internshipId)).toBe(true);

    const miss = await request(app).get('/api/internships?metier=Designer');
    expect(miss.status).toBe(200);
    expect(miss.body.meta.total).toBe(0);
  });

  test('accepting an application decrements places by exactly one', async () => {
    const created = await request(app)
      .post('/api/internships')
      .set('Authorization', `Bearer ${employerToken}`)
      .send({
        title: 'Stage deux places', type: 'STAGE_PFE', metier: 'Data / IA', places: 2,
        deadline: new Date(Date.now() + 86400000).toISOString()
      });
    expect(created.status).toBe(201);

    const applied = await request(app)
      .post(`/api/internships/${created.body._id}/applications`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    await request(app)
      .patch(`/api/applications/${applied.body._id}/status`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ status: 'SHORTLISTED' });
    const accepted = await request(app)
      .patch(`/api/applications/${applied.body._id}/status`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ status: 'ACCEPTED' });
    expect(accepted.status).toBe(200);

    const offer = await Internship.findById(created.body._id);
    expect(offer.places).toBe(1);
    expect(offer.status).toBe('OPEN');
  });

  test('apply to closed offer returns 409', async () => {
    await request(app).patch(`/api/internships/${internshipId}/close`).set('Authorization', `Bearer ${employerToken}`);
    const res = await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    expect(res.status).toBe(409);
  });

  test('duplicate application returns 409', async () => {
    await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    const res = await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    expect(res.status).toBe(409);
  });

  test('application form fields are persisted', async () => {
    const res = await request(app)
      .post(`/api/internships/${internshipId}/applications`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        fullName: '├ëtudiant D├®mo',
        email: 'etudiant@esprit.tn',
        phone: '+216 20 123 456',
        school: 'ESPRIT',
        level: 'PFE',
        specialty: 'G├®nie logiciel',
        cvUrl: '/uploads/cv-demo.pdf',
        coverLetterUrl: '/uploads/lettre-demo.pdf',
        availability: '2026-01-15',
        coverLetter: 'Je suis tr├¿s motiv├® par cette offre de stage.'
      });

    expect(res.status).toBe(201);
    expect(res.body.fullName).toBe('├ëtudiant D├®mo');
    expect(res.body.phone).toBe('+216 20 123 456');
    expect(res.body.specialty).toBe('G├®nie logiciel');
    expect(res.body.email).toBe('etudiant@esprit.tn');
    expect(res.body.cvUrl).toBe('/uploads/cv-demo.pdf');
    expect(res.body.coverLetterUrl).toBe('/uploads/lettre-demo.pdf');
    expect(new Date(res.body.availability).toISOString()).toBe('2026-01-15T00:00:00.000Z');
  });

  test('invalid phone in application form returns 400', async () => {
    const res = await request(app)
      .post(`/api/internships/${internshipId}/applications`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ phone: 'abc', school: 'ESPRIT', level: 'PFE' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('invalid CV link in application form returns 400', async () => {
    const res = await request(app)
      .post(`/api/internships/${internshipId}/applications`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ cvUrl: 'pas-une-url' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('a PDF upload returns a public URL and stores the file', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF'), {
        filename: 'cv.pdf',
        contentType: 'application/pdf'
      });

    expect(res.status).toBe(201);
    expect(res.body.url).toMatch(/^\/uploads\/.+\.pdf$/);

    const fs = require('fs');
    const path = require('path');
    const { UPLOAD_DIR } = require('../src/middlewares/upload');
    const saved = path.join(UPLOAD_DIR, path.basename(res.body.url));
    expect(fs.existsSync(saved)).toBe(true);
    fs.unlinkSync(saved);
  });

  test('a non-PDF upload is rejected', async () => {
    const res = await request(app)
      .post('/api/uploads')
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('not a pdf'), {
        filename: 'cv.txt',
        contentType: 'text/plain'
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_FILE_TYPE');
  });

  test('accepting last place closes offer', async () => {
    const appRes = await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    const applicationId = appRes.body._id;
    await request(app).patch(`/api/applications/${applicationId}/status`).set('Authorization', `Bearer ${employerToken}`).send({ status: 'SHORTLISTED' });
    const acceptRes = await request(app).patch(`/api/applications/${applicationId}/status`).set('Authorization', `Bearer ${employerToken}`).send({ status: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);
    const offer = await Internship.findById(internshipId);
    expect(offer.status).toBe('CLOSED');
    expect(offer.places).toBe(0);
  });

  test('invalid agreement transition returns 400', async () => {
    const appRes = await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    const applicationId = appRes.body._id;
    await request(app).patch(`/api/applications/${applicationId}/status`).set('Authorization', `Bearer ${employerToken}`).send({ status: 'SHORTLISTED' });
    await request(app).patch(`/api/applications/${applicationId}/status`).set('Authorization', `Bearer ${employerToken}`).send({ status: 'ACCEPTED' });
    const agreement = await Agreement.findOne({ applicationId });
    const res = await request(app).patch(`/api/agreements/${agreement._id}/sign`).set('Authorization', `Bearer ${studentToken}`).send({});
    expect(res.status).toBe(400);
  });

  test('auth service unavailable returns 503', async () => {
    const authClient = require('../src/services/authClient');
    const ApiError = require('../src/utils/apiError');
    authClient.getUser.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE', 'Auth service unavailable'));
    const res = await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    expect(res.status).toBe(503);
  });

  test('unknown student account returns 404', async () => {
    const authClient = require('../src/services/authClient');
    authClient.getUser.mockResolvedValueOnce(null);
    const res = await request(app).post(`/api/internships/${internshipId}/applications`).set('Authorization', `Bearer ${studentToken}`).send({});
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('USER_NOT_FOUND');
  });

  async function acceptApplication() {
    const appRes = await request(app)
      .post(`/api/internships/${internshipId}/applications`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({});
    const applicationId = appRes.body._id;
    await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ status: 'SHORTLISTED' });
    await request(app)
      .patch(`/api/applications/${applicationId}/status`)
      .set('Authorization', `Bearer ${employerToken}`)
      .send({ status: 'ACCEPTED' });
    return applicationId;
  }

  test('agreement is created on acceptance and can be fetched by application', async () => {
    const applicationId = await acceptApplication();

    const byApplication = await request(app)
      .get(`/api/agreements/by-application/${applicationId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(byApplication.status).toBe(200);
    expect(byApplication.body.status).toBe('DRAFT');

    const list = await request(app)
      .get('/api/agreements')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta.total).toBe(1);
  });

  test('full agreement signing flow reaches ACTIVE', async () => {
    const applicationId = await acceptApplication();

    const agreement = await Agreement.findOne({ applicationId });

    const sent = await request(app)
      .patch(`/api/agreements/${agreement._id}/send`)
      .set('Authorization', `Bearer ${employerToken}`);
    expect(sent.status).toBe(200);
    expect(sent.body.status).toBe('SENT');

    const company = await request(app)
      .patch(`/api/agreements/${agreement._id}/sign`)
      .set('Authorization', `Bearer ${employerToken}`);
    expect(company.status).toBe(200);
    expect(company.body.status).toBe('SIGNED_BY_COMPANY');

    const student = await request(app)
      .patch(`/api/agreements/${agreement._id}/sign`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(student.status).toBe(200);
    expect(student.body.status).toBe('ACTIVE');

    const duplicate = await request(app)
      .patch(`/api/agreements/${agreement._id}/sign`)
      .set('Authorization', `Bearer ${employerToken}`);
    expect(duplicate.status).toBe(409);
  });
});