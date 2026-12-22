# Contact form setup

The contact page submits to the Cloudflare Pages Function at `/api/contact`.
The function verifies Turnstile and forwards the validated message over a private
service binding to the `gsoc-organizations-contact-email` Worker. The Worker uses
Cloudflare's native Email Sending binding, with the submitter's address set as
the reply-to address.

1. In Cloudflare Email Service, enable Email Sending on
   `mail.gsocorganizations.xyz` and add and verify the receiving inbox under
   [Destination addresses](https://developers.cloudflare.com/email-service/configuration/destination-addresses/).
   Sending to verified addresses is free.
2. Deploy the email Worker from the repository root with an authenticated
   Wrangler session that has Workers Scripts edit access.

   ```sh
   npx wrangler deploy --config workers/contact-email/wrangler.toml
   npx wrangler secret put CONTACT_EMAIL_TO --config workers/contact-email/wrangler.toml
   ```

   Enter the verified destination address at the secret prompt. The Worker
   configuration disables public and preview URLs and restricts the email
   binding to `contact@mail.gsocorganizations.xyz`. Redeploy this Worker when its
   source or configuration changes.

3. Create a managed Turnstile widget for `gsocorganizations.xyz`. In the production
   environment of the `gsoc-organizations` Pages project, add the widget secret
   as `CONTACT_TURNSTILE_SECRET_KEY`. The Pages configuration declares a
   `CONTACT_EMAIL` service binding to the email Worker.
4. Add the widget's public site key to the GitHub Actions production environment
   variable `CONTACT_TURNSTILE_SITE_KEY`. The production workflow passes it to
   Astro as `PUBLIC_CONTACT_TURNSTILE_SITE_KEY`.
5. Deploy the production workflow. Submit a test message on the live contact page
   and confirm it arrives in the receiving inbox.

The public key can be set in the ignored `.env.local` file as
`PUBLIC_CONTACT_TURNSTILE_SITE_KEY` for local frontend development. The receiving
address and Turnstile secret stay in Cloudflare's server-side secret storage.
