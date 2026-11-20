const axios = require('axios');
const { getServiceUrl } = require('./discoveryClient');
const ApiError = require('../utils/apiError');
async function getCompany(companyId) {
  try {
    const base = await getServiceUrl('JOBS-SERVICE');
    const res = await axios.get(`${base}/api/companies/${companyId}`, { timeout: 3000 });
    return res.data;
  } catch (e) { throw new ApiError(503, 'SERVICE_UNAVAILABLE', 'Jobs service unavailable'); }
}
module.exports = { getCompany };
