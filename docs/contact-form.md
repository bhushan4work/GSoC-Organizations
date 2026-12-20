# Contact form setup

The contact page sends name, reply email, and message to FormSubmit, which
forwards the submission to the verified inbox.

1. Set `CONTACT_FORM_VERIFICATION_EMAIL` in the ignored `.env.local` file and
   start the development server. Open `/contact/` and submit one test message.
2. Click the activation link FormSubmit sends to the inbox. Copy the anonymous
   endpoint ID from its email. See the
   [FormSubmit activation guide](https://formsubmit.co/) and
   [anonymous endpoint documentation](https://formsubmit.co/documentation).
3. Add the ID (the part after `https://formsubmit.co/`) as the GitHub Actions
   variable `CONTACT_FORM_ID` under **Settings → Secrets and variables → Actions →
   Variables**. The production workflow reads this variable during the build.
   After deploying, send a test message from the live contact page and check the
   inbox.

For a local test with the activated form, set `CONTACT_FORM_ID` in `.env.local`.
Local verification accepts an email address. Production builds only accept the
anonymous ID, so the inbox address stays out of the published page.
