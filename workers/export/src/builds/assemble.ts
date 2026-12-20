import {
  getPortfolioTemplate,
  PortfolioSchema,
  ResumeSchema,
  verifiedSkills,
  type GithubEvidence,
  type Portfolio,
  type Resume,
} from '@devfolio/shared';
import type { Profile, Repo } from './github';
import type { CaseStudy, Intro } from './write';

export interface BuiltProject {
  repo: Repo;
  study: CaseStudy;
  image?: string;
  imageMobile?: string;
  /** False once the live URL turned out to be dead, so it isn't linked. */
  live: boolean;
}

export interface BuildState {
  id: string;
  username: string;
  profile: Profile;
  intro: Intro;
  projects: BuiltProject[];
  github?: GithubEvidence;
}

// Previews belong to nobody until claimed; the claim writes the real owner's id.
const NO_OWNER = '00000000-0000-0000-0000-000000000000';

/** Slugs need three characters; a few GitHub usernames are shorter. */
export const slugFor = (username: string) => (username.length < 3 ? `${username}-dev` : username);

export function toPortfolio(state: BuildState): Portfolio {
  const { profile, intro, projects, github } = state;
  const sections: unknown[] = [
    {
      id: 'hero',
      type: 'hero',
      data: {
        name: profile.name,
        title: intro.headline,
        bio: intro.bio || undefined,
        avatar: profile.avatar,
        location: profile.location ?? undefined,
      },
    },
  ];
  if (projects.length) {
    sections.push({
      id: 'projects',
      type: 'projects',
      data: {
        heading: 'Selected work',
        items: projects.map(({ repo, study, image, imageMobile, live }) => ({
          id: repo.name,
          title: repo.name,
          description: study.summary,
          challenge: study.challenge,
          result: study.result,
          image,
          imageMobile,
          tags: study.stack,
          liveUrl: (live && repo.homepage) || undefined,
          repoUrl: repo.url,
          year: new Date(repo.myLastCommitAt ?? repo.pushedAt).getUTCFullYear(),
          status: repo.isArchived ? 'archived' : 'completed',
        })),
      },
    });
  }
  if (github?.skills.length) {
    // The skills themselves are shown from `github`; items are the ones people add by hand.
    sections.push({ id: 'skills', type: 'skills', data: { heading: 'Skills', items: [] } });
  }
  // Nothing to be in touch about until there is work to show.
  if (projects.length) {
    sections.push({
      id: 'contact',
      type: 'contact',
      data: {
        heading: 'Contact',
        // Nobody has claimed this page yet, so a form would send messages nowhere.
        showContactForm: false,
        socials: {
          github: `https://github.com/${profile.login}`,
          website: profile.website ?? undefined,
          twitter: profile.twitter ? `https://x.com/${profile.twitter}` : undefined,
        },
      },
    });
  }

  return PortfolioSchema.parse({
    id: state.id,
    slug: slugFor(state.username),
    userId: NO_OWNER,
    template: 'proof',
    theme: getPortfolioTemplate('proof').suggestedTheme,
    layout: { sectionsOrder: sections.map((s) => (s as { id: string }).id) },
    sections,
    metadata: { title: `${profile.name}: ${intro.headline}`, description: intro.bio || undefined },
    github,
  });
}

export function toResume(state: BuildState): Resume {
  const { profile, intro, projects, github } = state;
  const skills = verifiedSkills(github);
  const skillGroups = [
    { id: 'languages', category: 'Languages', items: skills.filter((s) => s.kind === 'language') },
    { id: 'tools', category: 'Frameworks and tools', items: skills.filter((s) => s.kind === 'tool') },
  ]
    .filter((g) => g.items.length)
    .map((g) => ({ ...g, items: g.items.map((s) => s.name) }));
  const sections: unknown[] = [
    {
      id: 'header',
      type: 'header',
      data: {
        name: profile.name,
        title: intro.headline,
        location: profile.location ?? undefined,
        website: profile.website ?? undefined,
        socials: { github: `github.com/${profile.login}` },
      },
    },
    intro.bio && { id: 'summary', type: 'summary', data: { body: intro.bio } },
    skillGroups.length && {
      id: 'skills',
      type: 'skills',
      data: { groups: skillGroups, layout: 'minimal' },
    },
    projects.length && {
      id: 'projects',
      type: 'projects',
      data: {
        items: projects.map(({ repo, study, live }) => ({
          id: repo.name,
          name: repo.name,
          description: study.summary,
          url: (live && repo.homepage) || undefined,
          repoUrl: repo.url,
          bullets: [study.challenge, study.result].filter(Boolean),
          technologies: study.stack,
          year: new Date(repo.myLastCommitAt ?? repo.pushedAt).getUTCFullYear(),
        })),
      },
    },
  ].filter(Boolean);

  return ResumeSchema.parse({
    id: state.id,
    slug: slugFor(state.username),
    userId: NO_OWNER,
    ats: true,
    layout: { sectionsOrder: sections.map((s) => (s as { id: string }).id) },
    sections,
    metadata: { title: `${profile.name} resume`, fileName: `${state.username}-resume` },
  });
}
