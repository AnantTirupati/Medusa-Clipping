// Legal texts (drafts) loaded as a script to respect the renderer CSP
// (default-src 'self' — no fetch/iframe of local files).
// CANONICAL SOURCE: docs/legal/*.md — keep in sync when editing.
// NOTICE: drafts for MVP. Review with legal counsel before production.
window.LEGAL = {
  version: "2026-06-21",

  terms: `
    <p class="legal-draft">Draft — review with legal counsel. Version 2026-06-21.</p>
    <h2>Terms of Use — Medusa Clip</h2>
    <p>By installing, accessing, or using the Medusa Clip application ("Application"), you
    agree to these Terms of Use. If you do not agree, do not use the Application.</p>

    <h3>1. What Medusa Clip Is</h3>
    <p>Medusa Clip is a desktop application that transforms gameplay videos into
    vertical clips using artificial intelligence. <strong>Video processing
    happens on your computer</strong>; your videos and clips are not uploaded to
    our servers.</p>

    <h3>2. Eligibility</h3>
    <p>You represent that you are <strong>18 years of age or older</strong> and have the legal
    capacity to accept these Terms.</p>

    <h3>3. No Sign-Up Required</h3>
    <p>The Application has <strong>no accounts and no login</strong>: you do not register,
    and you do not provide an email or password. Access is direct, and your settings and
    acceptance record stay solely on your device.</p>

    <h3>4. AI Provider Key ("Bring Your Own Key" Model)</h3>
    <p>AI analysis uses <strong>your own key</strong> from the provider you choose —
    <strong>OpenRouter</strong>, <strong>OpenAI</strong>, or
    <strong>Anthropic</strong>. Model usage is billed directly by the provider
    to your account — Medusa Clip does not intermediate or add any markup to that usage.
    You are responsible for safeguarding and using your key and for any costs incurred.</p>

    <h3>5. Pricing</h3>
    <p>The Application is <strong>free</strong>. There is no subscription, monthly fee, or
    credits. You only pay for the cost of AI models, billed directly by your AI
    provider to your key (Section 4).</p>

    <h3>6. Content Responsibility and Copyright</h3>
    <p>You are solely responsible for the videos you process. By using the Application, you
    represent that you <strong>hold the necessary rights</strong> to the content (authorship,
    license, or permission) and that your use does not violate third-party rights or applicable
    laws. When downloading videos via link, you must comply with the source platform's terms
    of service (for example, YouTube's Terms). Medusa Clip grants no rights over third-party
    content.</p>

    <h3>7. Acceptable Use</h3>
    <p>You agree not to use the Application for unlawful purposes, to process content
    without rights, to bypass third-party technical protections, or for any
    purpose that violates these Terms or the law.</p>

    <h3>8. Intellectual Property</h3>
    <p>The Application, its brand, and its code are owned by Medusa Clip and/or
    its licensors. The clips you generate from your own content belong to
    you.</p>

    <h3>9. Disclaimer of Warranties</h3>
    <p>The Application is provided "as is", without warranties of
    results, uninterrupted availability, or fitness for a particular purpose. The
    quality of clips depends on factors such as source content and third-party AI
    models.</p>

    <h3>10. Limitation of Liability</h3>
    <p>To the maximum extent permitted by law, Medusa Clip is not liable for
    indirect damages, lost profits, data loss, AI costs incurred by your
    key, or your misuse of third-party content.</p>

    <h3>11. Termination</h3>
    <p>Your license to use the Application terminates automatically if you breach these
    Terms. You may stop using and uninstall the Application at any time.</p>

    <h3>12. Changes</h3>
    <p>These Terms may be updated. Material changes will be communicated in the
    Application, and a new acceptance may be requested.</p>

    <h3>13. Governing Law and Venue</h3>
    <p>These Terms are governed by the laws of the Federative Republic of Brazil. The
    consumer's domicile court is elected to resolve disputes.</p>

    <h3>14. Contact</h3>
    <p>Questions: contato@medusaclip.com. (Company name, tax ID, and address to be filled in.)</p>
  `,

  privacy: `
    <p class="legal-draft">Draft — review with legal counsel. Version 2026-06-21.</p>
    <h2>Privacy Policy — Medusa Clip</h2>
    <p>This Policy explains how Medusa Clip handles personal data, in compliance with
    Brazil's General Data Protection Law (LGPD, Law No. 13.709/2018).</p>

    <h3>1. Summary</h3>
    <p>Medusa Clip is <strong>local-first and account-free</strong>: there are no accounts or
    logins. Your videos and clips stay and are processed on your computer.
    <strong>We do not receive your videos.</strong> We do not collect telemetry or
    analytics, and <strong>we do not operate servers storing your data</strong>.</p>

    <h3>2. Data That Stays on Your Device</h3>
    <ul>
      <li>Your AI provider key — OpenRouter, OpenAI, or Anthropic
      (<strong>stored encrypted</strong> using your operating system's vault);</li>
      <li>The record of your acceptance of the Terms and this Policy (version, date, and
      accepted items), stored <strong>locally only</strong> — it is never sent to any
      server;</li>
      <li>Generated clips, in the folder you choose;</li>
      <li>AI cost/usage statistics and your app preferences.</li>
    </ul>

    <h3>3. Data That Leaves Your Device</h3>
    <p>Because there are no accounts, <strong>no identifying information of yours is sent to our
    servers</strong> (we have no servers). Data leaves your device only upon your
    action:</p>
    <ul>
      <li><strong>AI Analysis (provider of your choice):</strong> to generate clips,
      the Application sends to your selected AI provider — OpenRouter, OpenAI, or
      Anthropic — using <em>your</em> key — the audio transcript, instructions
      (prompts), and <strong>frames (images) from your video</strong>. This processing is
      subject to the policies of your chosen provider and the model providers.</li>
      <li><strong>Link Preview (YouTube/Google):</strong> when pasting a link, the URL is
      queried against YouTube's oEmbed service to display the title and thumbnail.</li>
      <li><strong>Link Download:</strong> when downloading a public video, the Application
      connects to the source platform.</li>
    </ul>

    <h3>4. Purposes and Legal Bases</h3>
    <p>We process data to generate the requested clips (performance of a contract and your
    consent when using the feature) and to comply with legal obligations. Sending data to the AI
    provider occurs by your action when generating clips. There is no processing for account
    authentication, as the Application has no sign-up.</p>

    <h3>5. Sharing (Processors)</h3>
    <p>We do not use our own servers. At your initiative, data goes to processors that
    <strong>you</strong> choose: <strong>OpenRouter</strong>, <strong>OpenAI</strong>,
    or <strong>Anthropic</strong> and AI model providers (analysis). Link previews
    use a <strong>Google/YouTube</strong> service. We do not sell your data.</p>

    <h3>6. International Transfers</h3>
    <p>Some providers may process data outside Brazil. We seek partners that
    adopt adequate safeguards, in accordance with the LGPD.</p>

    <h3>7. Retention</h3>
    <p>There is no account data (no sign-up exists). Local data (key, acceptance
    record, clips, preferences) remains on your device until you remove it
    (via the "erase data from this device" option) or uninstall the Application.</p>

    <h3>8. Your Rights (LGPD)</h3>
    <p>You may request confirmation of processing, access, correction, anonymization,
    portability, deletion, and information about sharing, as well as revoke
    consent. To exercise these rights, contact us (below).</p>

    <h3>9. Security</h3>
    <p>Sensitive secrets on the device are encrypted by your operating system's vault.
    Still, no system is 100% secure; keep your computer protected.</p>

    <h3>10. Changes</h3>
    <p>This Policy may be updated; material changes will be communicated in the
    Application.</p>

    <h3>11. Contact and Data Protection Officer (DPO)</h3>
    <p>Contact: privacidade@medusaclip.com. (DPO name, company name, and tax ID to be
    filled in.)</p>
  `,
};
