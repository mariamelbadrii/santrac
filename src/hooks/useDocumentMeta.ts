import { useEffect } from "react";

// Updates document.title, meta description, canonical link, Open Graph /
// Twitter tags, and (optionally) a JSON-LD structured data block, per
// route. IMPORTANT LIMITATION: this app is client-rendered (no SSR/SSG),
// so these changes only exist after JavaScript runs. Google's crawler
// executes JS and will see them; a plain social-preview fetcher (Facebook,
// WhatsApp, Twitter/X, LinkedIn link unfurlers) does NOT run JavaScript and
// will only ever see index.html's static tags — true per-listing social
// previews need prerendering/SSR or a dynamic-rendering layer at the host,
// which is a real architectural change, not something this hook can do.
interface DocumentMetaOptions {
  title: string;
  description?: string;
  /** Path (e.g. "/equipment/jcb-535-140"), not a full URL. */
  canonicalPath?: string;
  structuredData?: Record<string, unknown>;
}

function upsertMeta(attr: "name" | "property", key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

const STRUCTURED_DATA_ID = "ld-json-structured-data";

export function useDocumentMeta({ title, description, canonicalPath, structuredData }: DocumentMetaOptions) {
  useEffect(() => {
    document.title = title;
    upsertMeta("property", "og:title", title);
    upsertMeta("name", "twitter:title", title);
    upsertMeta("property", "og:type", "website");
    upsertMeta("name", "twitter:card", "summary_large_image");

    if (description) {
      upsertMeta("name", "description", description);
      upsertMeta("property", "og:description", description);
      upsertMeta("name", "twitter:description", description);
    }

    const origin = typeof window !== "undefined" ? window.location.origin : "";
    const canonicalUrl = canonicalPath ? `${origin}${canonicalPath}` : window.location.href;
    upsertMeta("property", "og:url", canonicalUrl);

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement("link");
      canonicalLink.rel = "canonical";
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    let ldJsonScript = document.getElementById(STRUCTURED_DATA_ID) as HTMLScriptElement | null;
    if (structuredData) {
      if (!ldJsonScript) {
        ldJsonScript = document.createElement("script");
        ldJsonScript.id = STRUCTURED_DATA_ID;
        ldJsonScript.type = "application/ld+json";
        document.head.appendChild(ldJsonScript);
      }
      ldJsonScript.textContent = JSON.stringify(structuredData);
    } else if (ldJsonScript) {
      ldJsonScript.remove();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, description, canonicalPath, JSON.stringify(structuredData)]);
}
