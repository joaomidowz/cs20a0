<script lang="ts">
  export let labels: {
    description: string;
    support: string;
    contact: string;
    disclaimer: string;
    about: string;
    privacy: string;
    terms: string;
    contactPage: string;
    credits: string;
    footerNav: string;
    helpDesk?: string;
    changelog?: string;
    wiki?: string;
  };

  const currentYear = new Date().getFullYear();
</script>

<footer class="site-footer">
  <div class="footer-inner">
    <div class="footer-brand">
      <picture class="footer-brand-picture">
        <source media="(max-width: 679px)" srcset="/brand/cs13a0-mark.png" />
        <img src="/brand/cs13a0-wordmark.png" alt="cs13a0" />
      </picture>
      <p>{labels.description}</p>
    </div>

    <nav class="footer-nav" aria-label={labels.footerNav}>
      <a href="/about">{labels.about}</a>
      <a href="/privacy">{labels.privacy}</a>
      <a href="/terms">{labels.terms}</a>
      <a href="/contact">{labels.contactPage}</a>
      <a href="/suporte">{labels.helpDesk ?? 'Suporte'}</a>
      <a href="/credits">{labels.credits}</a>
      <a href="/changelog">{labels.changelog ?? 'Novidades'}</a>
      <a href="/wiki">{labels.wiki ?? 'Wiki'}</a>
    </nav>

    <div class="footer-actions">
      <a class="support-link" href="https://ko-fi.com/cs13a0" target="_blank" rel="noopener noreferrer">
        {labels.support}
      </a>
      <a href="mailto:contato@cs13a0.com"><span>{labels.contact}</span> contato@cs13a0.com</a>
    </div>

    <p class="footer-disclaimer">{labels.disclaimer}</p>
    <small>© {currentYear} cs13a0</small>
  </div>
</footer>

<style>
  .site-footer{margin-top:48px;border-top:1px solid var(--line);background:color-mix(in srgb,var(--surface) 82%,transparent)}
  .footer-inner{display:grid;gap:22px;width:min(1872px,calc(100% - 48px));margin:0 auto;padding:28px 0}
  .footer-brand-picture{display:block;width:190px;line-height:0}.footer-brand-picture img{display:block;width:100%;height:auto}
  .footer-brand p,.footer-disclaimer{margin:7px 0 0;color:var(--muted);font-size:.75rem;line-height:1.65}
  .footer-nav{display:flex;flex-wrap:wrap;gap:16px}
  .footer-nav a{color:var(--text);font-size:.75rem;font-weight:700;text-decoration:none;text-transform:uppercase;letter-spacing:.03em}
  .footer-nav a:hover{color:var(--accent)}
  .footer-actions{display:flex;flex-direction:column;align-items:flex-start;gap:12px}
  .footer-actions a{color:var(--text);font-size:.75rem;font-weight:700;text-decoration:none}
  .footer-actions a span{color:var(--muted);font-weight:500}
  .footer-actions .support-link{padding:10px 14px;border:1px solid color-mix(in srgb,var(--accent) 55%,var(--line));color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,var(--surface));text-transform:uppercase}
  .footer-actions .support-link:hover{background:color-mix(in srgb,var(--accent) 14%,var(--surface))}
  .footer-disclaimer{padding-top:18px;border-top:1px solid var(--line)}
  .footer-inner>small{color:var(--muted);font-size:.75rem}
  a:focus-visible{outline:2px solid var(--accent);outline-offset:3px}

  @media (min-width:680px){
    .footer-inner{grid-template-columns:1.2fr .8fr;padding:34px 0}
    .footer-actions{align-items:flex-end}
    .footer-disclaimer{grid-column:1/-1;margin:0}
  }
  @media (max-width:679px){.footer-brand-picture{width:42px}}
</style>