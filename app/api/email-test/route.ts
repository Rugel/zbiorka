import { NextResponse } from 'next/server';
import { sendEmail } from '../../lib/email';

export async function POST(request: Request) {
  try {
    const { to } = await request.json();

    if (!to) {
      return NextResponse.json({ error: 'Adres e-mail jest wymagany' }, { status: 400 });
    }

    const subject = '✅ Test powiadomienia o zbiórce odpadów – TrashAlert';

    const text = `Cześć!

To testowy e-mail z aplikacji TrashAlert. Wszystko działa poprawnie – możesz teraz zasubskrybować darmowe powiadomienia o wywozie odpadów komunalnych dla swojej miejscowości lub ulicy.

Odwiedź nas: https://zbiorka.vercel.app

Pozdrawiamy,
Zespół TrashAlert`;

    const html = `
<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Test powiadomienia - TrashAlert</title>
</head>
<body style="margin:0; padding:0; font-family:'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color:#f8fafc; color:#1e293b; line-height:1.6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px; background:#ffffff; border-radius:16px; overflow:hidden; box-shadow:0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.06);">
          <!-- Header -->
          <tr>
            <td align="center" style="background:#3c8500; padding:32px 24px;">
              <img src="https://zbiorka.vercel.app/logo.png" alt="Zbiórka Odpadów Logo" style="max-width:160px; height:auto; display:block; margin:0 auto;" />
              <h1 style="margin:16px 0 0 0; font-size:24px; color:#ffffff; font-weight:800; letter-spacing:-0.02em;">TrashAlert</h1>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:32px 24px; text-align:center;">
              <h2 style="font-size:20px; font-weight:700; color:#1e293b; margin:0 0 12px 0;">Test powiadomienia ✅</h2>
              <p style="font-size:16px; color:#334155; margin:0 0 24px 0; max-width:480px; margin:0 auto 24px auto;">
                Wszystko działa poprawnie! To testowy e-mail z aplikacji TrashAlert.
                Możesz teraz zasubskrybować darmowe powiadomienia o wywozie odpadów komunalnych
                dla swojej miejscowości lub ulicy.
              </p>
              <a href="https://zbiorka.vercel.app" style="display:inline-block; background:#3c8500; color:#ffffff; text-decoration:none; padding:14px 28px; border-radius:8px; font-weight:600; font-size:16px; box-shadow:0 4px 6px -1px rgba(60,133,0,0.3);">
                Odwiedź stronę TrashAlert
              </a>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 24px;">
              <hr style="border:none; border-top:1px solid #e2e8f0; margin:24px 0;" />
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td align="center" style="padding:24px; background:#f8fafc; color:#64748b; font-size:12px; text-align:center;">
              <p style="margin:0 0 8px 0;">TrashAlert © 2025</p>
              <a href="https://zbiorka.vercel.app" style="color:#2563eb; text-decoration:none;">zbiorka.vercel.app</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

    await sendEmail(to, subject, text, html);

    return NextResponse.json({ message: 'E-mail wysłany pomyślnie' });
  } catch (error) {
    console.error('Błąd w email-test:', error);
    return NextResponse.json(
      {
        error: 'Błąd wysyłania e-maila',
        details: error instanceof Error ? error.message : 'Nieznany błąd',
      },
      { status: 500 }
    );
  }
}