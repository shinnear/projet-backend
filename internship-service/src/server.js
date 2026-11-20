const {connectDB}=require('./config/db');
const {startRegistry}=require('./config/registry');
const {PORT}=require('./config/env');
const app=require('./app');
(async()=>{
  try {
    await connectDB();
    // Index texte : remplace l'ancien index (titre/description/skills) par
    // celui qui inclut le métier, y compris sur une base Mongo déjà existante.
    const Internship=require('./models/Internship');
    await Internship.syncIndexes();
    const server=app.listen(PORT,()=>{ console.log('internship-service listening on',PORT); startRegistry(); });
    const shutdown=()=>server.close(()=>process.exit(0));
    process.on('SIGTERM',shutdown); process.on('SIGINT',shutdown);
  } catch(e){ console.error('Failed to start:',e); process.exit(1); }
})();
