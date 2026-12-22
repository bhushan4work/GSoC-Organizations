import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequest } from '../../functions/api/contact.js';
import emailWorker from '../../workers/contact-email/index.js';

const origin = 'https://gsocorganizations.xyz';
const recipient = 'maintainer@example.com';
const fields = {
  name: 'Contributor',
  email: 'contributor@example.com',
  message: 'I have a question about the directory.',
  'cf-turnstile-response': 'test-response',
};

function submission(body = fields, requestOrigin = origin) {
  return new Request(origin + '/api/contact', {
    method: 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function verifiedChallenge() {
  return Response.json({
    success: true,
    hostname: 'gsocorganizations.xyz',
    action: 'contact',
  });
}

function contactEnvironment() {
  const send = vi.fn().mockResolvedValue({ messageId: 'test-message' });
  const workerEnv = { CONTACT_EMAIL_TO: recipient, EMAIL: { send } };
  const serviceFetch = vi.fn((url, options) =>
    emailWorker.fetch(new Request(url, options), workerEnv),
  );
  return {
    env: {
      CONTACT_EMAIL: { fetch: serviceFetch },
      CONTACT_TURNSTILE_SECRET_KEY: 'test-secret',
    },
    send,
    serviceFetch,
  };
}

afterEach(() => vi.unstubAllGlobals());

describe('contact form endpoint', () => {
  it('confirms a verified message accepted by the private email Worker', async () => {
    const { env, send, serviceFetch } = contactEnvironment();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(verifiedChallenge()));

    const response = await onRequest({ request: submission(), env });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ success: true });
    expect(serviceFetch).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith({
      from: 'contact@mail.gsocorganizations.xyz',
      to: recipient,
      replyTo: fields.email,
      subject: 'GSoC Organizations contact form',
      text: expect.stringContaining(fields.message),
    });
  });

  it('rejects cross-origin, invalid and missing challenge submissions before contacting Cloudflare', async () => {
    const { env, serviceFetch } = contactEnvironment();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(
      (
        await onRequest({
          request: submission(fields, 'https://other.example'),
          env,
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await onRequest({
          request: submission({ ...fields, email: 'invalid' }),
          env,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await onRequest({
          request: submission({ ...fields, 'cf-turnstile-response': '' }),
          env,
        })
      ).status,
    ).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(serviceFetch).not.toHaveBeenCalled();
  });

  it('never sends email when the challenge hostname is wrong', async () => {
    const { env, serviceFetch } = contactEnvironment();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        Response.json({
          success: true,
          hostname: 'other.example',
          action: 'contact',
        }),
      ),
    );
    expect((await onRequest({ request: submission(), env })).status).toBe(403);
    expect(serviceFetch).not.toHaveBeenCalled();
  });

  it('reports a failed email instead of confirming success', async () => {
    const { env, send } = contactEnvironment();
    send.mockRejectedValueOnce(new Error('Email rejected'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(verifiedChallenge()));
    const response = await onRequest({ request: submission(), env });
    expect(response.status).toBe(502);
    expect(await response.json()).toMatchObject({ success: false });
  });

  it('reports missing configuration without contacting Cloudflare', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await onRequest({ request: submission(), env: {} })).status).toBe(
      503,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('private contact email Worker', () => {
  it('uses only the configured recipient even if a request specifies another', async () => {
    const { serviceFetch, send } = contactEnvironment();
    const result = await serviceFetch('https://contact-email.internal/send', {
      method: 'POST',
      body: JSON.stringify({ ...fields, to: 'other@example.com' }),
    });
    expect(result.status).toBe(200);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: recipient }),
    );
  });
});
