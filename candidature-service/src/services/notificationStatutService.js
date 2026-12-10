const nodemailer = require('nodemailer');

async function notifierStatut(email, titre, statut) {
  if (!email) {
    return {
      emailEnvoye: false,
      message: 'Ancienne candidature sans adresse de notification enregistr├®e'
    };
  }

  try {
    if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
      throw new Error('Configuration email absente');
    }

    const transport = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000
    });

    const info = await transport.sendMail({
      from: {
        name: 'GreenJob',
        address: process.env.MAIL_USER
      },
      to: email,
      subject: 'Mise ├á jour de votre candidature',
      text: [
        'Bonjour,',
        '',
        `Votre candidature pour ┬½ ${titre || 'lÔÇÖoffre'} ┬╗ est maintenant au statut : ${statut}.`,
        '',
        'LÔÇÖ├®quipe GreenJob'
      ].join('\n')
    });

    if (!info.accepted?.length) {
      throw new Error('Destinataire non accept├®');
    }

    return {
      emailEnvoye: true,
      message: 'Notification accept├®e par le serveur de messagerie'
    };
  } catch {
    console.error('├ëchec email de changement de statut');

    return {
      emailEnvoye: false,
      message: 'Statut enregistr├®, mais la notification email a ├®chou├®'
    };
  }
}

module.exports = { notifierStatut };