import { PageContent, WebHighlight } from '../types/browser';

function sanitizeFileName(name: string): string {
  return (
    name
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s-_]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 64)
      .toLowerCase() || 'kairo-article'
  );
}

export function buildArticleMarkdown(
  page: PageContent,
  highlights: WebHighlight[] = []
): string {
  const lines: string[] = [];
  lines.push(`# ${page.title}`);
  lines.push('');
  lines.push(`> Nguồn: [${page.siteName || page.domain}](${page.finalUrl}) · Thời gian đọc: ~${page.readingMinutes} phút`);
  lines.push('');

  if (highlights.length > 0) {
    lines.push('## Đoạn đã đánh dấu (Highlights)');
    lines.push('');
    for (const h of highlights) {
      lines.push(`- ==${h.text}==`);
    }
    lines.push('');
  }

  if (page.description) {
    lines.push(page.description);
    lines.push('');
  }

  if (page.heroImage) {
    lines.push(`![${page.title}](${page.heroImage})`);
    lines.push('');
  }

  for (const block of page.readerBlocks) {
    if (block.type === 'h1' || block.type === 'h2') {
      lines.push(`## ${block.text || ''}`);
      lines.push('');
    } else if (block.type === 'h3') {
      lines.push(`### ${block.text || ''}`);
      lines.push('');
    } else if (block.type === 'blockquote') {
      lines.push(`> ${block.text || ''}`);
      lines.push('');
    } else if (block.type === 'ul' && block.items) {
      for (const item of block.items) {
        lines.push(`- ${item}`);
      }
      lines.push('');
    } else if (block.type === 'code') {
      lines.push('```');
      lines.push(block.text || '');
      lines.push('```');
      lines.push('');
    } else if (block.type === 'img' && block.src) {
      lines.push(`![${block.alt || page.title}](${block.src})`);
      lines.push('');
    } else if (block.text) {
      lines.push(block.text);
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function downloadArticleMarkdown(
  page: PageContent,
  highlights: WebHighlight[] = []
): void {
  const md = buildArticleMarkdown(page, highlights);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileName(page.title)}.md`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Print / Save as PDF without window.open (iframe-safe).
 * Uses a temporary hidden print-only iframe with clean typography.
 */
export function exportArticleToPdf(
  page: PageContent,
  highlights: WebHighlight[] = []
): void {
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const highlightsSection =
    highlights.length > 0
      ? `<section class="highlights"><h3>Đoạn đã đánh dấu (${highlights.length})</h3><ul>${highlights
          .map((h) => `<li><mark>${escapeHtml(h.text)}</mark></li>`)
          .join('')}</ul></section>`
      : '';

  const bodyBlocks = page.readerBlocks
    .map((b) => {
      if (b.type === 'h1' || b.type === 'h2') return `<h2>${escapeHtml(b.text || '')}</h2>`;
      if (b.type === 'h3') return `<h3>${escapeHtml(b.text || '')}</h3>`;
      if (b.type === 'blockquote') return `<blockquote>${escapeHtml(b.text || '')}</blockquote>`;
      if (b.type === 'ul' && b.items) {
        return `<ul>${b.items.map((li) => `<li>${escapeHtml(li)}</li>`).join('')}</ul>`;
      }
      if (b.type === 'code') return `<pre><code>${escapeHtml(b.text || '')}</code></pre>`;
      if (b.type === 'img' && b.src) {
        return `<figure><img src="${escapeHtml(b.src)}" alt="${escapeHtml(b.alt || '')}" /></figure>`;
      }
      return `<p>${escapeHtml(b.text || '')}</p>`;
    })
    .join('\n');

  const printHtml = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(page.title)}</title>
  <style>
    @page { margin: 18mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; line-height: 1.7; max-width: 720px; margin: 0 auto; font-size: 14px; }
    header { border-bottom: 1px solid #cbd5e1; padding-bottom: 14px; margin-bottom: 20px; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 6px; }
    .highlights { background: #fefce8; border: 1px solid #fde047; border-radius: 10px; padding: 12px 16px; margin-bottom: 18px; }
    .highlights h3 { margin: 0 0 8px 0; font-size: 13px; color: #854d0e; }
    .highlights ul { margin: 0; padding-left: 18px; }
    .highlights li { margin: 4px 0; }
    mark { background: #fef08a; padding: 1px 4px; border-radius: 3px; }
    h1 { font-size: 24px; line-height: 1.3; margin: 0 0 8px 0; }
    h2 { font-size: 18px; margin-top: 22px; }
    h3 { font-size: 15px; margin-top: 16px; }
    p { margin: 10px 0; }
    blockquote { border-left: 3px solid #2563eb; margin: 14px 0; padding: 6px 14px; background: #f8fafc; font-style: italic; }
    pre { background: #0f172a; color: #f8fafc; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 12px; }
    img { max-width: 100%; height: auto; border-radius: 8px; margin: 12px 0; }
  </style>
</head>
<body>
  <header>
    <div class="meta">${escapeHtml(page.siteName || page.domain)} · ${escapeHtml(page.finalUrl)}</div>
    <h1>${escapeHtml(page.title)}</h1>
    ${page.description ? `<p style="color:#334155;">${escapeHtml(page.description)}</p>` : ''}
  </header>
  ${highlightsSection}
  ${page.heroImage ? `<img src="${escapeHtml(page.heroImage)}" alt="${escapeHtml(page.title)}" />` : ''}
  <main>${bodyBlocks || `<p>${escapeHtml(page.description || page.finalUrl)}</p>`}</main>
</body>
</html>`;

  const printFrame = document.createElement('iframe');
  printFrame.style.position = 'fixed';
  printFrame.style.right = '0';
  printFrame.style.bottom = '0';
  printFrame.style.width = '0';
  printFrame.style.height = '0';
  printFrame.style.border = '0';
  document.body.appendChild(printFrame);

  const doc = printFrame.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(printFrame);
    return;
  }
  doc.open();
  doc.write(printHtml);
  doc.close();

  window.setTimeout(() => {
    printFrame.contentWindow?.focus();
    printFrame.contentWindow?.print();
    window.setTimeout(() => {
      if (printFrame.parentNode) printFrame.parentNode.removeChild(printFrame);
    }, 1500);
  }, 300);
}
