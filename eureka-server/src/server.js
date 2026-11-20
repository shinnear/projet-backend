const express = require('express');
const app = express();
app.use(express.json());

const PORT = process.env.PORT || 8761;
const instances = new Map(); // appName -> Map(instanceId -> instance)

function cleanStale() {
  const now = Date.now();
  for (const [app, map] of instances.entries()) {
    for (const [id, inst] of map.entries()) {
      if (now - inst.lastHeartbeat > 90000) map.delete(id);
    }
    if (map.size === 0) instances.delete(app);
  }
}
setInterval(cleanStale, 30000);

app.post('/register', (req, res) => {
  const { appName, instanceId, host, port, healthUrl } = req.body;
  if (!instances.has(appName)) instances.set(appName, new Map());
  instances.get(appName).set(instanceId, { appName, instanceId, host, port, healthUrl, lastHeartbeat: Date.now(), status: 'UP' });
  console.log('Registered', appName, instanceId);
  res.status(204).send();
});

app.post('/heartbeat', (req, res) => {
  const { appName, instanceId } = req.body;
  const map = instances.get(appName);
  if (map && map.has(instanceId)) {
    map.get(instanceId).lastHeartbeat = Date.now();
    map.get(instanceId).status = 'UP';
    return res.status(200).json({ status: 'OK' });
  }
  res.status(404).json({ error: 'Not found' });
});

app.delete('/register', (req, res) => {
  const { appName, instanceId } = req.body;
  const map = instances.get(appName);
  if (map) { map.delete(instanceId); if (map.size === 0) instances.delete(appName); }
  res.status(204).send();
});

app.get('/services', (req, res) => {
  const out = {};
  for (const [app, map] of instances.entries()) out[app] = [...map.values()];
  res.json(out);
});

app.get('/services/:appName', (req, res) => {
  const map = instances.get(req.params.appName);
  if (!map) return res.status(404).json({ error: 'Not found' });
  res.json([...map.values()].filter(i => i.status === 'UP'));
});

// Eureka-compatible-ish endpoints for eureka-js-client (JSON)
app.get('/eureka/apps', (req, res) => {
  const apps = [];
  for (const [app, map] of instances.entries()) {
    apps.push({ name: app, instance: [...map.values()].map(i => ({
      hostName: i.host, app: app, ipAddr: i.host, status: i.status,
      port: { '$': i.port, '@enabled': 'true' },
      healthCheckUrl: i.healthUrl, statusPageUrl: i.healthUrl
    })) });
  }
  res.type('application/json').json({ applications: { application: apps } });
});

app.get('/eureka/apps/:appName', (req, res) => {
  const map = instances.get(req.params.appName);
  if (!map) return res.status(404).json({ error: 'Not found' });
  res.type('application/json').json({ application: { name: req.params.appName, instance: [...map.values()].map(i => ({
    hostName: i.host, app: req.params.appName, ipAddr: i.host, status: i.status,
    port: { '$': i.port, '@enabled': 'true' },
    healthCheckUrl: i.healthUrl, statusPageUrl: i.healthUrl
  })) } });
});

app.get('/', (req, res) => {
  let html = '<h1>Service Registry (Node)</h1><ul>';
  for (const [app, map] of instances.entries()) html += `<li><b>${app}</b>: ${map.size} instance(s)</li>`;
  html += '</ul>';
  res.send(html);
});

app.listen(PORT, () => console.log('Registry listening on', PORT));
