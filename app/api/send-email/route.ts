import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { escapeHtml } from "../../../utils/escapeHtml";
import { getClientIp, rateLimit } from "../../lib/ratelimit";

export async function POST(req: Request) {
  try {
    // Max 3 wiadomości na godzinę z jednego IP
    if (!(await rateLimit(`contact:${getClientIp(req)}`, 3, 60 * 60))) {
      return NextResponse.json({ ok: false, error: "Zbyt wiele wiadomości. Spróbuj później." }, { status: 429 });
    }

    const body = await req.json();
    const name = String(body?.name ?? "").replace(/[\r\n]+/g, " ").trim();
    const email = String(body?.email ?? "").trim();
    const message = String(body?.message ?? "").trim();

    if (!name || !email || !message) {
      return NextResponse.json({ ok: false, error: "Wszystkie pola są wymagane" }, { status: 400 });
    }
    if (name.length > 100 || email.length > 254 || message.length > 5000) {
      return NextResponse.json({ ok: false, error: "Zbyt długie dane" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ ok: false, error: "Nieprawidłowy adres e-mail" }, { status: 400 });
    }

    // transporter Gmail (wymaga hasła aplikacji, nie normalnego hasła!)
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    await transporter.sendMail({
      from: `"Formularz kontaktowy" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_USER,
      replyTo: email,
      subject: `Nowa wiadomość od ${name}`,
      text: message,
      html: `<p><strong>Od:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p><p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Błąd wysyłki maila:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
