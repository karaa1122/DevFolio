import { verifiedSkills, type GithubEvidence } from '@devfolio/shared';
import type { Repo } from './github';

type Kind = GithubEvidence['skills'][number]['kind'];

// A trace of a language, such as one shell script, is not a skill.
const MIN_LANGUAGE_SHARE = 0.05;
const MAX_LANGUAGES = 10;
const MAX_TOOLS = 14;

// Build plumbing and prose GitHub counts as languages.
const NOT_SKILLS = new Set(['Markdown', 'Makefile', 'Batchfile', 'Procfile', 'Roff', 'M4', 'CMake', 'Dockerfile', 'Jupyter Notebook']);

/** Dependency names each ecosystem uses for the tools worth naming. */
const TOOLS: Record<string, Record<string, string>> = {
  npm: {
    react: 'React', next: 'Next.js', vue: 'Vue', nuxt: 'Nuxt', svelte: 'Svelte', '@sveltejs/kit': 'SvelteKit',
    '@angular/core': 'Angular', 'solid-js': 'Solid', astro: 'Astro', '@remix-run/react': 'Remix', gatsby: 'Gatsby',
    'react-native': 'React Native', expo: 'Expo', electron: 'Electron', express: 'Express', fastify: 'Fastify',
    koa: 'Koa', hono: 'Hono', '@nestjs/core': 'NestJS', graphql: 'GraphQL', '@trpc/server': 'tRPC',
    'socket.io': 'Socket.IO', tailwindcss: 'Tailwind CSS', redux: 'Redux', '@reduxjs/toolkit': 'Redux',
    three: 'Three.js', d3: 'D3', prisma: 'Prisma', '@prisma/client': 'Prisma', 'drizzle-orm': 'Drizzle',
    typeorm: 'TypeORM', pg: 'PostgreSQL', mysql2: 'MySQL', mongodb: 'MongoDB', mongoose: 'MongoDB',
    redis: 'Redis', ioredis: 'Redis', vite: 'Vite', webpack: 'webpack', rollup: 'Rollup', jest: 'Jest',
    vitest: 'Vitest', mocha: 'Mocha', cypress: 'Cypress', playwright: 'Playwright', '@playwright/test': 'Playwright',
    '@tensorflow/tfjs': 'TensorFlow',
  },
  python: {
    django: 'Django', flask: 'Flask', fastapi: 'FastAPI', numpy: 'NumPy', pandas: 'pandas', scipy: 'SciPy',
    'scikit-learn': 'scikit-learn', torch: 'PyTorch', tensorflow: 'TensorFlow', keras: 'Keras',
    transformers: 'Transformers', langchain: 'LangChain', 'opencv-python': 'OpenCV', sqlalchemy: 'SQLAlchemy',
    celery: 'Celery', pytest: 'pytest', scrapy: 'Scrapy', streamlit: 'Streamlit', psycopg2: 'PostgreSQL',
    'psycopg2-binary': 'PostgreSQL', psycopg: 'PostgreSQL', redis: 'Redis', pymongo: 'MongoDB',
  },
  go: {
    'github.com/gin-gonic/gin': 'Gin', 'github.com/labstack/echo': 'Echo', 'github.com/gofiber/fiber': 'Fiber',
    'github.com/go-chi/chi': 'chi', 'gorm.io/gorm': 'GORM', 'github.com/spf13/cobra': 'Cobra',
    'google.golang.org/grpc': 'gRPC', 'k8s.io/client-go': 'Kubernetes', 'github.com/jackc/pgx': 'PostgreSQL',
    'github.com/lib/pq': 'PostgreSQL', 'github.com/redis/go-redis': 'Redis', 'github.com/charmbracelet/bubbletea': 'Bubble Tea',
  },
  rust: {
    tokio: 'Tokio', axum: 'Axum', 'actix-web': 'Actix Web', rocket: 'Rocket', bevy: 'Bevy', diesel: 'Diesel',
    sqlx: 'SQLx', tauri: 'Tauri', 'wasm-bindgen': 'WebAssembly', tonic: 'gRPC', leptos: 'Leptos',
  },
  ruby: { rails: 'Ruby on Rails', sinatra: 'Sinatra', rspec: 'RSpec', 'rspec-rails': 'RSpec', sidekiq: 'Sidekiq', pg: 'PostgreSQL' },
  php: { 'laravel/framework': 'Laravel', 'symfony/framework-bundle': 'Symfony', 'phpunit/phpunit': 'PHPUnit' },
  jvm: {
    'spring-boot': 'Spring Boot', 'org.springframework.boot': 'Spring Boot', 'spring-boot-starter-parent': 'Spring Boot',
    'spring-boot-starter-web': 'Spring Boot', 'hibernate-core': 'Hibernate', 'com.android.application': 'Android',
    'com.android.library': 'Android', 'io.ktor': 'Ktor', postgresql: 'PostgreSQL',
  },
  dart: { flutter: 'Flutter' },
};

const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]);

function jsonKeys(text: string, ...fields: string[]): string[] {
  try {
    const json = JSON.parse(text);
    return fields.flatMap((field) => Object.keys(json?.[field] ?? {}));
  } catch {
    return []; // a template with placeholders, for example
  }
}

// What a published package has in devDependencies it may only be tested against, as
// a linter config is with every framework. These it does use to build and test itself.
const BUILD_AND_TEST = new Set([
  'vite', 'webpack', 'rollup', 'jest', 'vitest', 'mocha', 'cypress', 'playwright', '@playwright/test',
]);

function npmDependencies(text: string): string[] {
  const dev = jsonKeys(text, 'devDependencies');
  const published = /"(main|module|exports)"\s*:/.test(text) && !/"private"\s*:\s*true/.test(text);
  return [
    ...jsonKeys(text, 'dependencies', 'peerDependencies'),
    ...(published ? dev.filter((name) => BUILD_AND_TEST.has(name)) : dev),
  ];
}

/** Reads dependency names the way each manifest declares them; prose that mentions a tool doesn't count. */
const MANIFEST_READERS: Record<string, [ecosystem: string, read: (text: string) => string[]]> = {
  'package.json': ['npm', npmDependencies],
  'composer.json': ['php', (t) => jsonKeys(t, 'require', 'require-dev')],
  'requirements.txt': ['python', (t) => all(t, /^\s*([A-Za-z0-9][\w.-]*)/gm).map(pythonName)],
  'pyproject.toml': [
    'python',
    // PEP 621 lists ("django>=4") and Poetry tables (django = "^4").
    (t) => [...all(t, /["']([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*(?:[<>=~!;@][^"']*)?["']/g), ...all(t, /^([A-Za-z0-9][\w.-]*)\s*=/gm)].map(pythonName),
  ],
  // Major versions after the first are part of a Go module's path.
  'go.mod': ['go', (t) => all(t, /^\s*(?:require\s+)?([\w.-]+\.[a-z]+\/\S+)\s+v\d/gm).map((m) => m.replace(/\/v\d+$/, ''))],
  'Cargo.toml': ['rust', (t) => [...all(t, /^([\w-]+)(?:\.workspace)?\s*=/gm), ...all(t, /^\[(?:[^\]\n]*\.)?(?:dev-|build-)?dependencies\.([\w-]+)\]/gm)]],
  Gemfile: ['ruby', (t) => all(t, /^\s*gem\s+['"]([^'"]+)['"]/gm)],
  'pom.xml': ['jvm', (t) => all(t, /<artifactId>\s*([^<\s]+)\s*</g)],
  'build.gradle': ['jvm', (t) => [...all(t, /\bid\s*\(?\s*['"]([^'"]+)['"]/g), ...all(t, /['"]([\w.-]+):[\w.-]+/g), ...all(t, /['"][\w.-]+:([\w.-]+)/g)]],
  'pubspec.yaml': ['dart', (t) => all(t, /^ {2}(\w+):/gm)],
};

function pythonName(name: string): string {
  return name.toLowerCase().replace(/[_.]/g, '-');
}

// shortcut: only manifests in the root folder are read, so tools declared inside a
// monorepo's packages are missed; read the workspace folders if that matters.
export function detectTools(repo: Pick<Repo, 'manifests' | 'languages'>): string[] {
  const found = new Set<string>();
  for (const [file, text] of Object.entries(repo.manifests)) {
    const [ecosystem, read] = MANIFEST_READERS[file] ?? [];
    for (const dependency of read?.(text) ?? []) {
      const known = TOOLS[ecosystem!];
      if (Object.prototype.hasOwnProperty.call(known, dependency)) found.add(known[dependency]);
    }
  }
  if (repo.manifests['Dockerfile'] || repo.manifests['docker-compose.yml']) found.add('Docker');
  if (repo.languages.some((l) => l.name === 'Jupyter Notebook')) found.add('Jupyter');
  return [...found];
}

export function detectLanguages(repo: Pick<Repo, 'languages'>): string[] {
  const languages = repo.languages.filter((l) => !NOT_SKILLS.has(l.name));
  const total = languages.reduce((sum, l) => sum + l.size, 0);
  return languages.filter((l) => l.size / total >= MIN_LANGUAGE_SHARE).map((l) => l.name);
}

/** What a person's public repos prove: each skill with the repos of theirs that use it. */
export function computeEvidence(login: string, repos: Repo[], now = new Date()): GithubEvidence {
  const mine = repos
    // The repo named after the user is their profile page, often rewritten by a bot.
    .filter((r) => !r.isFork && r.myCommits > 0 && r.myLastCommitAt && r.name.toLowerCase() !== login.toLowerCase())
    .sort((a, b) => Date.parse(b.myLastCommitAt!) - Date.parse(a.myLastCommitAt!));

  const skills = new Map<string, { kind: Kind; repos: string[] }>();
  const add = (kind: Kind, repo: Repo) => (name: string) => {
    // Vue, Svelte and Astro are both a language and a package; the language came first.
    const skill = skills.get(name) ?? { kind, repos: [] };
    if (!skill.repos.includes(repo.name)) skill.repos.push(repo.name);
    skills.set(name, skill);
  };
  for (const repo of mine) {
    detectLanguages(repo).forEach(add('language', repo));
    detectTools(repo).forEach(add('tool', repo));
  }

  const evidence: GithubEvidence = {
    login,
    syncedAt: now.toISOString(),
    repos: mine.map((r) => ({
      name: r.name,
      url: r.url,
      commits: r.myCommits,
      lastCommitAt: new Date(r.myLastCommitAt!).toISOString(),
    })),
    skills: [...skills].map(([name, skill]) => ({ name, ...skill })),
  };
  const ranked = verifiedSkills(evidence);
  const keep = new Set(
    [
      ...ranked.filter((s) => s.kind === 'language').slice(0, MAX_LANGUAGES),
      ...ranked.filter((s) => s.kind === 'tool').slice(0, MAX_TOOLS),
    ].map((s) => s.name),
  );
  return { ...evidence, skills: evidence.skills.filter((s) => keep.has(s.name)) };
}
