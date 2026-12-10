const nodemailer = require('nodemailer');

async function envoyerConfirmationCandidature(email, titreOffre) {
  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
    throw new Error('Configuration email manquante');
  }

  const transporteur = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });

  const resultat = await transporteur.sendMail({
    from: {
      name: 'GreenJob',
      address: process.env.MAIL_USER
    },
    to: email,
    subject: 'Confirmation de votre candidature ÔÇö GreenJob',
    text: [
      'Bonjour,',
      '',
      `Votre candidature pour lÔÇÖoffre ┬½ ${titreOffre} ┬╗ a bien ├®t├® enregistr├®e.`,
      'Vous pouvez suivre son statut sur GreenJob.',
      '',
      'LÔÇÖ├®quipe GreenJob'
    ].join('\n')
  });

  if (!resultat.accepted || resultat.accepted.length === 0) {
    throw new Error('Email non accept├® par le serveur de messagerie');
  }

  return resultat;
}

module.exports = { envoyerConfirmationCandidature };