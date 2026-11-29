import { NextResponse } from 'next/server';
import { sendEmail } from '../../lib/email';
import { getClientIp, rateLimit } from '../../lib/ratelimit';

export async function POST(request: Request) {
  // Endpoint dostępny dla wszystkich użytkowników, chroniony limitem wysyłek na adres IP.
  if (!(await rateLimit(`email-test:${getClientIp(request)}`, 10, 60 * 60))) {
    return NextResponse.json({ error: 'Zbyt wiele prób. Spróbuj później.' }, { status: 429 });
  }

  try {
    const { to } = await request.json();

    if (!to || typeof to !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return NextResponse.json({ error: 'Poprawny adres e-mail jest wymagany' }, { status: 400 });
    }

    const subject = 'Test powiadomienia o zbiórce odpadów';
    const text = 'To jest testowy e-mail z aplikacji TrashAlert.';
    const info = 'Dobra wiadomość - możesz zasubskrybować powiadomienia!'

    await sendEmail(to, subject, text, info);

    return NextResponse.json({ message: 'E-mail wysłany pomyślnie' });
  } catch (error) {
    console.error('Błąd w email-test:', error);
    return NextResponse.json(
      { error: 'Błąd wysyłania e-maila' },
      { status: 500 }
    );
  }
}