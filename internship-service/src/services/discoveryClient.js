const { discover } = require('../config/registry');
async function getServiceUrl(serviceName) { return discover(serviceName).then(i => `http://${i.host}:${i.port}`); }
module.exports = { getServiceUrl };
