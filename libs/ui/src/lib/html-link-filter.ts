export interface HtmlLinkFilterRequest {
  path: string;
}

export interface HtmlLinkResolution {
  path: string;
  stereotype: string;
}

export type HtmlLinkPathResolver = (request: HtmlLinkFilterRequest) => Promise<HtmlLinkResolution>;

const customUriPattern = /^[a-z]{2}:/i;

function escapeHtmlAttribute(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character] ?? character
  );
}

function replaceHrefAttribute(anchorHtml: string, href: string): string {
  return anchorHtml.replace(
    /(\shref\s*=\s*)(["'])[\s\S]*?\2/i,
    `$1$2${escapeHtmlAttribute(href)}$2`
  );
}

function replaceClassAttribute(anchorHtml: string, className: string): string {
  const escapedClassName = escapeHtmlAttribute(className);
  const classAttribute = /(\sclass\s*=\s*)(["'])[\s\S]*?\2/i;

  if (classAttribute.test(anchorHtml)) {
    return anchorHtml.replace(classAttribute, `$1$2${escapedClassName}$2`);
  }

  return anchorHtml.replace(/^<a(\s|>)/i, `<a class="${escapedClassName}"$1`);
}

export async function filterHtmlLinks(
  html: string,
  resolvePath: HtmlLinkPathResolver
): Promise<string> {
  const parsedDocument = new DOMParser().parseFromString(html, 'text/html');
  const links = Array.from(parsedDocument.body.querySelectorAll('a[href]')).filter((link) => {
    const href = link.getAttribute('href');
    return href ? customUriPattern.test(href) : false;
  });

  const replacements = await Promise.all(
    links.map(async (link) => {
      const path = link.getAttribute('href');

      if (!path) {
        return;
      }

      try {
        const resolvedLink = await resolvePath({ path });
        if (!resolvedLink.path || !resolvedLink.stereotype) {
          throw new Error('Preview path resolver returned an incomplete link.');
        }

        return {
          original: link.outerHTML,
          replacement: replaceClassAttribute(
            replaceHrefAttribute(link.outerHTML, resolvedLink.path),
            resolvedLink.stereotype
          )
        };
      } catch (error: unknown) {
        console.error(`Failed to resolve preview path for "${path}".`, error);
        return null;
      }
    })
  );

  return replacements.reduce(
    (filteredHtml, replacement) =>
      replacement ? filteredHtml.replace(replacement.original, replacement.replacement) : filteredHtml,
    parsedDocument.body.innerHTML
  );
}
