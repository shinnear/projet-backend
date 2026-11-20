/**
 * Gateway routes table.
 * Each entry maps a public URL prefix to a logical service name
 * (the name used when the service registers itself in the registry).
 *
 * `public` lists the requests that do NOT require an Authorization header.
 * Patterns are matched against the path relative to `prefix`.
 */
const routes = [
  {
    prefix: '/api/internships',
    service: 'INTERNSHIP-SERVICE',
    description: 'Internship offers (stages / alternance)',
    public: [
      { method: 'GET', pattern: /^\/?$/ },
      { method: 'GET', pattern: /^\/[^/]+$/ }
    ]
  },
  {
    prefix: '/api/uploads',
    service: 'INTERNSHIP-SERVICE',
    description: 'PDF uploads (CV, motivation letter)',
    public: []
  },
  {
    prefix: '/uploads',
    service: 'INTERNSHIP-SERVICE',
    description: 'Uploaded PDF files',
    public: [{ method: 'GET', pattern: /.*/ }]
  },
  {
    prefix: '/api/applications',
    service: 'INTERNSHIP-SERVICE',
    description: 'Student applications',
    public: []
  },
  {
    prefix: '/api/agreements',
    service: 'INTERNSHIP-SERVICE',
    description: 'Internship agreements',
    public: []
  },
  {
    prefix: '/api/matching',
    service: 'INTERNSHIP-SERVICE',
    description: 'Intelligent CV matching',
    public: []
  },
  {
    prefix: '/api/messages',
    service: 'MESSAGE-SERVICE',
    description: 'Internal messaging (Student <-> Employer)',
    public: []
  },
  {
    prefix: '/api/auth',
    service: 'AUTH-SERVICE',
    description: 'Authentication',
    public: [
      { method: 'POST', pattern: /^\/(login|register)\/?$/ }
    ]
  },
  {
    prefix: '/api/users',
    service: 'AUTH-SERVICE',
    description: 'Users',
    public: []
  },
  {
    prefix: '/api/jobs',
    service: 'JOBS-SERVICE',
    description: 'Job offers',
    public: [{ method: 'GET', pattern: /.*/ }]
  },
  {
    prefix: '/api/companies',
    service: 'JOBS-SERVICE',
    description: 'Companies',
    public: [{ method: 'GET', pattern: /.*/ }]
  },
  {
    prefix: '/api/trainings',
    service: 'TRAINING-SERVICE',
    description: 'Training catalogue',
    public: [{ method: 'GET', pattern: /.*/ }]
  },
  {
    prefix: '/api/projects',
    service: 'PROJECTS-SERVICE',
    description: 'Student projects',
    public: [{ method: 'GET', pattern: /.*/ }]
  },
  {
    prefix: '/api/reviews',
    service: 'REVIEWS-SERVICE',
    description: 'Company reviews',
    public: [{ method: 'GET', pattern: /.*/ }]
  }
];

/** Longest matching prefix wins. */
function resolveRoute(path) {
  const matches = routes.filter(
    (route) => path === route.prefix || path.startsWith(route.prefix + '/')
  );
  if (!matches.length) return null;
  return matches.sort((a, b) => b.prefix.length - a.prefix.length)[0];
}

function isPublicRequest(route, req) {
  if (!route || !route.public || !route.public.length) return false;
  const relative = req.path.slice(route.prefix.length) || '/';
  return route.public.some(
    (rule) => (!rule.method || rule.method === req.method) && rule.pattern.test(relative)
  );
}

/** Serializable view used by GET /gateway/routes */
function describeRoutes() {
  return routes.map((route) => ({
    prefix: route.prefix,
    service: route.service,
    description: route.description,
    requiresAuth: !(route.public || []).length,
    public: (route.public || []).map((rule) => ({
      method: rule.method || 'ANY',
      pattern: rule.pattern.source
    }))
  }));
}

module.exports = { routes, resolveRoute, isPublicRequest, describeRoutes };