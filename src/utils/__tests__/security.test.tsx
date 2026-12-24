import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MarkdownRenderer } from '../../components/ui/MarkdownRenderer';
import { sanitizeExternalUrl } from '../sanitize';
import { MAX_ATTACHMENT_SIZE_BYTES, projectInputSchema, validateAttachmentFile } from '../validation';

describe('Security & Sanitization', () => {
  it('only allows http/https external URLs', () => {
    expect(sanitizeExternalUrl('https://github.com/example/repo')).toBe(
      'https://github.com/example/repo',
    );
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeExternalUrl('vbscript:msgbox(1)')).toBeNull();
  });

  it('rejects unsafe repoUrl in project schema', () => {
    const res = projectInputSchema.safeParse({
      name: 'Demo',
      repoUrl: 'javascript:alert(1)',
    });
    expect(res.success).toBe(false);
  });

  it('enforces attachment size and MIME type allowlist', () => {
    expect(
      validateAttachmentFile({ name: 'ok.png', size: 1024, type: 'image/png' }).valid,
    ).toBe(true);
    expect(
      validateAttachmentFile({
        name: 'big.png',
        size: MAX_ATTACHMENT_SIZE_BYTES + 1,
        type: 'image/png',
      }).valid,
    ).toBe(false);
    expect(
      validateAttachmentFile({ name: 'malware.exe', size: 500, type: 'application/x-msdownload' })
        .valid,
    ).toBe(false);
  });

  it('strips dangerous scripts and event handlers from Markdown while preserving code blocks', () => {
    const malicious = `
# Safe Title

<script>window.__xss = true;</script>
<img src="x" onerror="alert(1)" />
[Click me](javascript:alert(1))

\`\`\`typescript
const safe = 42;
\`\`\`
`;
    const { container } = render(<MarkdownRenderer content={malicious} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.innerHTML).not.toContain('onerror');
    expect(container.innerHTML).not.toContain('javascript:');
    expect(container.textContent).toContain('Safe Title');
    expect(container.textContent).toContain('const safe = 42;');
  });
});
