import { parseContactMessage } from '../../src/lib/contact-message.js';

export default {
  async fetch(request, env) {
    if (
      request.method !== 'POST' ||
      new URL(request.url).pathname !== '/send'
    ) {
      return new Response(null, { status: 404 });
    }

    if (!env.CONTACT_EMAIL_TO || !env.EMAIL) {
      return Response.json({ success: false }, { status: 503 });
    }

    try {
      const fields = parseContactMessage(await request.json());
      if (!fields) return Response.json({ success: false }, { status: 400 });

      const { name, email, message } = fields;
      const result = await env.EMAIL.send({
        from: 'contact@mail.gsocorganizations.xyz',
        to: env.CONTACT_EMAIL_TO,
        replyTo: email,
        subject: 'GSoC Organizations contact form',
        text: `Name: ${name || '(not provided)'}\nEmail: ${email}\n\n${message}`,
      });
      if (!result.messageId) {
        return Response.json({ success: false }, { status: 502 });
      }
      return Response.json({ success: true });
    } catch {
      return Response.json({ success: false }, { status: 502 });
    }
  },
};
