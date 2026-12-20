import React from 'react';
import { verifiedSkills, type GithubEvidence, type SkillsSection, type Theme } from '@devfolio/shared';
import { SectionHeader, sectionPadding, radiusMap, MONO } from './_shared';
import { LastShipped, VerifiedSkills } from './VerifiedSkills';

interface Props {
  section: SkillsSection;
  theme: Theme;
  github?: GithubEvidence;
}

export function SkillsSection({ section, theme, github }: Props) {
  const { data } = section;
  const { colors } = theme;
  const radius = radiusMap[theme.radius] ?? '16px';

  const categories = Array.from(
    new Set(data.items.map((s) => s.category).filter(Boolean)),
  ) as string[];

  const grouped =
    categories.length > 0
      ? categories.map((cat) => ({
          label: cat,
          items: data.items.filter((s) => s.category === cat),
        }))
      : [{ label: null, items: data.items }];
  const hasVerified = verifiedSkills(github, data.hidden).length > 0;

  return (
    <section
      id={section.id}
      style={{ backgroundColor: colors.card, color: colors.foreground, padding: sectionPadding(theme) }}
    >
      <div style={{ maxWidth: '1000px', margin: '0 auto' }}>
        <SectionHeader kicker="Toolkit" heading={data.heading} subheading={data.subheading} theme={theme} />

        {hasVerified && (
          <div
            style={{
              marginBottom: '2.75rem',
              ['--vs-accent' as string]: colors.primary,
              ['--vs-paper' as string]: colors.card,
            }}
          >
            <p style={{ fontFamily: MONO, fontSize: '0.85rem', color: colors.muted, marginBottom: '1.5rem' }}>
              <LastShipped github={github} />
            </p>
            <VerifiedSkills github={github} hidden={data.hidden} />
          </div>
        )}
        {hasVerified && data.items.length > 0 && (
          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1.1rem' }}>Added by hand</h3>
        )}

        {grouped.map((group) => (
          <div key={group.label ?? 'default'} className="pf-reveal" style={{ marginBottom: '2.75rem' }}>
            {group.label && (
              <h3
                style={{
                  fontFamily: MONO,
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  color: colors.muted,
                  marginBottom: '1.1rem',
                  textTransform: 'uppercase',
                  letterSpacing: '0.16em',
                }}
              >
                {group.label}
              </h3>
            )}

            {data.layout === 'tags' && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {group.items.map((skill) => (
                  <span
                    key={skill.id}
                    className="pf-tag"
                    style={{
                      backgroundColor: colors.background,
                      color: colors.foreground,
                      border: `1px solid ${colors.border}`,
                      padding: '0.55rem 1.05rem',
                      borderRadius: theme.radius === 'none' ? '0' : '999px',
                      fontSize: '0.9rem',
                      fontWeight: 500,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                    }}
                  >
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: `linear-gradient(135deg, ${colors.primary}, ${colors.accent})`,
                      }}
                    />
                    {skill.name}
                  </span>
                ))}
              </div>
            )}

            {data.layout === 'grid' && (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                  gap: '0.875rem',
                }}
              >
                {group.items.map((skill) => (
                  <div
                    key={skill.id}
                    className="pf-card"
                    style={{
                      backgroundColor: colors.background,
                      border: `1px solid ${colors.border}`,
                      padding: '1.25rem 1rem',
                      borderRadius: radius,
                      textAlign: 'center',
                    }}
                  >
                    {skill.icon && (
                      <div style={{ fontSize: '1.6rem', marginBottom: '0.5rem' }}>{skill.icon}</div>
                    )}
                    <div style={{ fontWeight: 600, color: colors.foreground, fontSize: '0.9rem' }}>
                      {skill.name}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
