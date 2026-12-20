import React from 'react';
import type { ResumeSkillsSection, ResumeSkillGroup } from '@devfolio/shared';

interface Props {
  section: ResumeSkillsSection;
}

export function ResumeSkills({ section }: Props) {
  const { heading, groups, layout } = section.data;
  const populated = groups.filter((g) => g.items.length > 0);
  if (!populated.length) return null;

  return (
    <section className={`resume-section resume-skills resume-skills-${layout}`}>
      <h2 className="resume-section-heading">{heading}</h2>
      {renderLayout(populated, layout)}
    </section>
  );
}

function renderLayout(
  groups: ResumeSkillGroup[],
  layout: ResumeSkillsSection['data']['layout'],
) {
  switch (layout) {
    case 'grouped':
      return groups.map((g) => (
        <div key={g.id} className="resume-skill-row">
          <div className="resume-skill-category">{g.category}</div>
          <div className="resume-skill-items">{g.items.join(', ')}</div>
        </div>
      ));

    case 'compact':
      // One long inline run with thin dot separators between categories.
      return (
        <div>
          {groups.map((g) => (
            <span key={g.id} className="resume-skill-row">
              <span className="resume-skill-category">{g.category}:</span>
              <span className="resume-skill-items">{g.items.join(', ')}</span>
            </span>
          ))}
        </div>
      );

    case 'minimal':
      // ATS-pure: "Category: skill, skill, skill" on its own line.
      return groups.map((g) => (
        <div key={g.id} className="resume-skill-row">
          <span className="resume-skill-category">{g.category}:</span>
          <span className="resume-skill-items">{g.items.join(', ')}</span>
        </div>
      ));

    case 'tags':
      return groups.map((g) => (
        <div key={g.id} className="resume-skill-group">
          {g.category && <div className="resume-skill-category">{g.category}</div>}
          <div className="resume-tag-list">
            {g.items.map((it, i) => (
              <span key={`${g.id}-${i}`}>{it}</span>
            ))}
          </div>
        </div>
      ));

    case 'grid':
      return (
        <div className="resume-skills-grid-inner" style={{ display: 'contents' }}>
          {groups.map((g) => (
            <div key={g.id} className="resume-skill-group">
              <div className="resume-skill-category">{g.category}</div>
              <div className="resume-skill-items">{g.items.join(' · ')}</div>
            </div>
          ))}
        </div>
      );
  }
}
