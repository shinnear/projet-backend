const jwt = require('jsonwebtoken');
function tokenFor(payload) { return jwt.sign(payload, process.env.JWT_SECRET || 'test-secret', { expiresIn: '1h' }); }
module.exports = { tokenFor };
