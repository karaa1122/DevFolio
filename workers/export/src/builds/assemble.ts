import { getPortfolioTemplate, PortfolioSchema, ResumeSchema, type Portfolio, type Resume } from '@devfolio/shared';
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
  languages: string[];
}

// Previews belong to nobody until claimed; the claim writes the real owner's id.
const NO_OWNER = '00000000-0000-0000-0000-000000000000';

/** Slugs need three characters; a few GitHub usernames are shorter. */
export const slugFor = (username: string) => (username.length < 3 ? `${username}-dev` : username);

/** Languages by how much of the user's own work they carry, most first. */
export function topLanguages(repos: Repo[]): string[] {
  const weight = new Map<string, number>();
  for (const repo of repos.filter((r) => !r.isFork && r.myCommits > 0)) {
    const total = repo.languages.reduce((sum, l) => sum + l.size, 0) || 1;
    for (const { name, size } of repo.languages) {
      weight.set(name, (weight.get(name) ?? 0) + repo.myCommits * (size / total));
    }
  }
  return [...weight].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([name]) => name);
}

export function toPortfolio(state: BuildState): Portfolio {
  const { profile, intro, projects, languages } = state;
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
  if (languages.length) {
    sections.push({
      id: 'skills',
      type: 'skills',
      data: { heading: 'Languages', items: languages.map((name) => ({ id: name, name })) },
    });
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
  });
}

export function toResume(state: BuildState): Resume {
  const { profile, intro, projects, languages } = state;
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
    languages.length && {
      id: 'skills',
      type: 'skills',
      data: { groups: [{ id: 'languages', category: 'Languages', items: languages }], layout: 'minimal' },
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
