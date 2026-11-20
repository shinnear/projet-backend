const express = require('express');
const axios = require('axios');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3001;
const REGISTRY = process.env.REGISTRY_URL || 'http://localhost:8761';
const HOST = process.env.SERVICE_HOSTNAME || 'localhost';
const APP_NAME = 'AUTH-SERVICE';
const INSTANCE_ID = HOST + ':' + APP_NAME + ':' + PORT;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me-at-least-32-chars!';

// Demo accounts (no database in this project). Passwords are plain text on
// purpose: this service is a test double for the real auth microservice.
const users = [
  {
    id: 'emp1',
    email: 'employer@greenjob.tn',
    password: 'employer123',
    role: 'EMPLOYER',
    name: 'Employeur Démo',
    companyId: 'company1'
  },
  {
    id: 'stu1',
    email: 'student@greenjob.tn',
    password: 'student123',
    role: 'STUDENT',
    name: 'Étudiant Démo'
  },
  {
    id: 'admin1',
    email: 'admin@greenjob.tn',
    password: 'admin123',
    role: 'ADMIN',
    name: 'Administrateur'
  },
  // Secondary accounts used by the end-to-end scenario to prove that one
  // employer/student cannot act on another's data. Not shown on the login page.
  {
    id: 'emp2',
    email: 'employer2@greenjob.tn',
    password: 'employer123',
    role: 'EMPLOYER',
    name: 'Second employeur',
    companyId: 'company2'
  },
  {
    id: 'stu2',
    email: 'student2@greenjob.tn',
    password: 'student123',
    role: 'STUDENT',
    name: 'Second étudiant'
  }
];

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    companyId: user.companyId || null
  };
}

function issueToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: '24h', subject: user.id }
  );
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Missing token', details: [] }
    });
  }
  try {
    req.user = jwt.verify(header.slice(7), JWT_SECRET);
    next();
  } catch {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Invalid token', details: [] }
    });
  }
}

app.get('/health', (req, res) => res.json({ status: 'UP', service: APP_NAME }));

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = users.find(
    (candidate) => candidate.email === String(email || '').toLowerCase().trim()
  );

  if (!user || user.password !== password) {
    return res.status(401).json({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Email ou mot de passe incorrect',
        details: []
      }
    });
  }

  res.json({ token: issueToken(user), user: publicUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  const { email, password, name, role } = req.body || {};
  const allowedRoles = ['STUDENT', 'EMPLOYER'];

  if (!email || !password || !allowedRoles.includes(role)) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'email, password et role (STUDENT|EMPLOYER) sont requis',
        details: []
      }
    });
  }

  if (users.some((user) => user.email === String(email).toLowerCase().trim())) {
    return res.status(409).json({
      error: { code: 'DUPLICATE_EMAIL', message: 'Cet email est déjà utilisé', details: [] }
    });
  }

  const user = {
    id: `${role.toLowerCase()}-${Date.now()}`,
    email: String(email).toLowerCase().trim(),
    password,
    role,
    name: name || email
  };
  users.push(user);
  res.status(201).json({ token: issueToken(user), user: publicUser(user) });
});

app.get('/api/auth/me', authenticate, (req, res) => {
  const user = users.find((candidate) => candidate.id === req.user.userId);
  if (!user) {
    return res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'User not found', details: [] }
    });
  }
  res.json(publicUser(user));
});

app.get('/api/users/:id', (req, res) => {
  const user = users.find((candidate) => candidate.id === req.params.id);
  if (!user) {
    return res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'User not found', details: [] }
    });
  }
  res.json(publicUser(user));
});

async function register() {
  try {
    await axios.post(
      REGISTRY + '/register',
      {
        appName: APP_NAME,
        instanceId: INSTANCE_ID,
        host: HOST,
        port: Number(PORT),
        healthUrl: 'http://' + HOST + ':' + PORT + '/health'
      },
      { timeout: 3000 }
    );
    console.log('Registered ' + APP_NAME + ' at ' + HOST + ':' + PORT);
  } catch (error) {
    console.error('Registry unavailable:', error.message);
  }
}

app.listen(PORT, () => {
  console.log(APP_NAME + ' listening on ' + PORT);
  register();
  setInterval(async () => {
    try {
      await axios.post(REGISTRY + '/heartbeat', { appName: APP_NAME, instanceId: INSTANCE_ID }, { timeout: 3000 });
    } catch {
      register();
    }
  }, 30000);
});
