const mongoose = require('mongoose');

function health(req, res) {
  const ok = mongoose.connection.readyState === 1;
  res.status(ok ? 200 : 503).json({ status: ok ? 'UP' : 'DOWN', service: 'internship-service' });
}

module.exports = { health };
