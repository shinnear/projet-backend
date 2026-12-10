const nodemailer      = require('nodemailer');
const { MailtrapTransport } = require('mailtrap');

/**
 * Creates a Nodemailer transporter using the Mailtrap API transport.
 * Token is loaded from MAILTRAP_TOKEN environment variable.
 */
const createTransport = () => {
  return nodemailer.createTransport(
    MailtrapTransport({
      token: process.env.MAILTRAP_TOKEN,
    })
  );
};

const sender = {
  address: process.env.EMAIL_FROM_ADDRESS || 'hello@demomailtrap.co',
  name:    process.env.EMAIL_FROM_NAME    || 'GreenJob',
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sends a password reset email via Mailtrap.
 *
 * @param {string} toEmail    - recipient email
 * @param {string} toName     - recipient first name
 * @param {string} resetUrl   - full reset link the user clicks
 */
const sendResetPasswordEmail = async (toEmail, toName, resetUrl) => {
  const transport = createTransport();

  const info = await transport.sendMail({
    from:     sender,
    to:       [toEmail],
    subject:  'Réinitialisation de votre mot de passe — GreenJob',
    category: 'Password Reset',
    text: `
Bonjour ${toName},

Vous avez demandé la réinitialisation de votre mot de passe sur GreenJob.

Cliquez sur le lien ci-dessous pour définir un nouveau mot de passe :
${resetUrl}

Ce lien expire dans 30 minutes.

Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.
Votre mot de passe restera inchangé.

— L'équipe GreenJob
    `.trim(),
    html: `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f1f8f1;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0"
          style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="background:#2e7d32;padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">GreenJob</h1>
              <p style="margin:6px 0 0;color:#a5d6a7;font-size:14px;">La plateforme de l'emploi vert</p>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:40px;">
              <h2 style="margin:0 0 16px;color:#1a1a2e;font-size:20px;font-weight:600;">
                Bonjour ${toName} 👋
              </h2>
              <p style="margin:0 0 16px;color:#555;font-size:15px;line-height:1.6;">
                Vous avez demandé la réinitialisation de votre mot de passe sur <strong>GreenJob</strong>.
              </p>
              <p style="margin:0 0 28px;color:#555;font-size:15px;line-height:1.6;">
                Cliquez sur le bouton ci-dessous. Ce lien est valable <strong>30 minutes</strong>.
              </p>

              <!-- CTA -->
              <table cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center">
                    <a href="${resetUrl}"
                       style="display:inline-block;background:#2e7d32;color:#ffffff;
                              text-decoration:none;font-size:16px;font-weight:600;
                              padding:14px 36px;border-radius:8px;">
                      Réinitialiser mon mot de passe
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Fallback link -->
              <p style="margin:28px 0 6px;color:#888;font-size:13px;">
                Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :
              </p>
              <a href="${resetUrl}"
                 style="color:#2e7d32;font-size:13px;word-break:break-all;">${resetUrl}</a>

              <hr style="border:none;border-top:1px solid #e0e0e0;margin:32px 0;" />

              <p style="margin:0;color:#aaa;font-size:13px;line-height:1.6;">
                Si vous n'êtes pas à l'origine de cette demande, ignorez cet email.
                Votre mot de passe restera inchangé.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background:#f1f8f1;padding:20px 40px;text-align:center;border-top:1px solid #e0e0e0;">
              <p style="margin:0;color:#aaa;font-size:12px;">
                © ${new Date().getFullYear()} GreenJob. Tous droits réservés.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim(),
  });

  console.log(`[email] Reset email sent to ${toEmail} — MessageId: ${info.messageId}`);
  return info;
};

// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sends a welcome email after registration.
 *
 * @param {string} toEmail  - recipient email
 * @param {string} toName   - recipient first name
 * @param {string} role     - user role
 */
const sendWelcomeEmail = async (toEmail, toName, role) => {
  const transport = createTransport();

  const roleMessages = {
    candidat:  "Explorez les offres d'emploi, postulez et gérez vos candidatures.",
    recruteur: 'Publiez vos offres et trouvez les meilleurs candidats grâce aux recommandations IA.',
    formateur: 'Créez vos formations, ajoutez des quizz et suivez vos apprenants.',
  };

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:80';

  const info = await transport.sendMail({
    from:     sender,
    to:       [toEmail],
    subject:  `Bienvenue sur GreenJob, ${toName} !`,
    category: 'Welcome',
    text: `Bonjour ${toName},\n\nBienvenue sur GreenJob !\n\n${roleMessages[role] || ''}\n\n— L'équipe GreenJob`,
    html: `
<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8"/></head>
<body style="margin:0;padding:0;background:#f1f8f1;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 0;">
    <tr>
      <td align="center">
        <table width="560" cellpadding="0" cellspacing="0"
          style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
          <tr>
            <td style="background:#2e7d32;padding:32px 40px;text-align:center;">
              <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;">GreenJob</h1>
              <p style="margin:6px 0 0;color:#a5d6a7;font-size:14px;">La plateforme de l'emploi vert</p>
            </td>
          </tr>
          <tr>
            <td style="padding:40px;">
              <h2 style="margin:0 0 16px;color:#1a1a2e;font-size:20px;">
                Bienvenue, ${toName} ! 🌿
              </h2>
              <p style="margin:0 0 16px;color:#555;font-size:15px;line-height:1.6;">
                Votre compte <strong>${role}</strong> a été créé avec succès sur GreenJob.
              </p>
              <p style="margin:0 0 28px;color:#555;font-size:15px;line-height:1.6;">
                ${roleMessages[role] || ''}
              </p>
              <table cellpadding="0" cellspacing="0" width="100%">
                <tr>
                  <td align="center">
                    <a href="${frontendUrl}"
                       style="display:inline-block;background:#2e7d32;color:#ffffff;
                              text-decoration:none;font-size:16px;font-weight:600;
                              padding:14px 36px;border-radius:8px;">
                      Accéder à GreenJob
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:#f1f8f1;padding:20px 40px;text-align:center;border-top:1px solid #e0e0e0;">
              <p style="margin:0;color:#aaa;font-size:12px;">
                © ${new Date().getFullYear()} GreenJob.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
    `.trim(),
  });

  console.log(`[email] Welcome email sent to ${toEmail} — MessageId: ${info.messageId}`);
  return info;
};

module.exports = { sendResetPasswordEmail, sendWelcomeEmail };
