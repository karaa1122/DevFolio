import Link from 'next/link';
import { ResumeRenderer, buildResumeCss, buildResumeFontLink } from '@devfolio/renderer';
import type { Resume } from '@devfolio/shared';

/**
 * Server-rendered resume preview: an A4 page rendered by the real
 * ResumeRenderer, scaled down to fit its container. Styles are scoped by the
 * renderer's own class names, so multiple previews can coexist on one page.
 */
export function DemoResumePreview({
  resume,
  scale = 0.42,
  href,
}: {
  resume: Resume;
  scale?: number;
  /** Makes the whole page a link. Wrapping it in one would nest the resume's own links. */
  href?: string;
}) {
  // A4 at 96dpi ≈ 794×1123px — the same page box the print CSS targets.
  const W = 794;
  const H = 1123;
  const page = (
    <div
      className="pointer-events-none select-none overflow-hidden rounded-lg"
      style={{ width: W * scale, height: H * scale }}
      aria-hidden
      {...((href ? { inert: '' } : {}) as object)}
    >
      <link rel="stylesheet" href={buildResumeFontLink(resume)} />
      <style dangerouslySetInnerHTML={{ __html: buildResumeCss(resume) }} />
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
        <div style={{ width: W, minHeight: H, background: '#ffffff' }}>
          <ResumeRenderer resume={resume} mode="screen" />
        </div>
      </div>
    </div>
  );
  if (!href) return page;
  return (
    <div className="relative">
      {page}
      <Link href={href} className="absolute inset-0" aria-label={`Open the resume: ${resume.metadata.title ?? 'example'}`} />
    </div>
  );
}
