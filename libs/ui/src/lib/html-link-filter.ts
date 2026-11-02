export interface HtmlLinkFilterRequest {
  paths: string[];
}

export interface HtmlLinkResolution {
  originalPath: string;
  path: string;
  stereotype: string;
}

export type HtmlLinkPathResolver = (request: HtmlLinkFilterRequest) => Promise<HtmlLinkResolution[]>;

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

  const paths = Array.from(new Set(links.map((link) => link.getAttribute('href')).filter(
    (path): path is string => Boolean(path)
  )));

  if (paths.length === 0) {
    return parsedDocument.body.innerHTML;
  }

  let resolutions: HtmlLinkResolution[];
  try {
    resolutions = await resolvePath({ paths });
  } catch (error: unknown) {
    paths.forEach((path) => console.error(`Failed to resolve preview path for "${path}".`, error));
    return parsedDocument.body.innerHTML;
  }

  const resolutionsByPath = new Map(resolutions.map((resolution) => [resolution.originalPath, resolution]));
  const replacements = links.map((link) => {
    const path = link.getAttribute('href');
    if (!path) {
      return null;
    }

    const resolvedLink = resolutionsByPath.get(path);
    if (!resolvedLink || !resolvedLink.path || !resolvedLink.stereotype) {
      console.error(
        `Failed to resolve preview path for "${path}".`,
        new Error(
          resolvedLink
            ? 'Preview path resolver returned an incomplete link.'
            : 'Preview path resolver did not return a matching link.'
        )
      );
      return null;
    }

    return {
      original: link.outerHTML,
      replacement: replaceClassAttribute(
        replaceHrefAttribute(link.outerHTML, resolvedLink.path),
        resolvedLink.stereotype
      )
    };
  });

  return replacements.reduce(
    (filteredHtml, replacement) =>
      replacement ? filteredHtml.replace(replacement.original, replacement.replacement) : filteredHtml,
    parsedDocument.body.innerHTML
  );
}
