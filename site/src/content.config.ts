import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Scenario categories. An entry belongs to exactly one; `also_in` only surfaces
// a cross-reference row on another category page and never counts as an entry.
export const CATEGORY_IDS = ['bootstrap', 'define', 'design', 'build', 'verify'] as const;
export const KIND_IDS = ['skill', 'design-md', 'component-library', 'doc', 'mcp'] as const;

// Site navigation categories. These are a different axis from the SDLC
// moments above: a site answers "where do I go", not "which asset do I install".
export const SITE_CATEGORY_IDS = [
  'agent-engineering',
  'models-credits',
  'local-infra',
  'design-frontend',
  'knowledge-research',
  'productivity',
] as const;

const categoryId = z.enum(CATEGORY_IDS);
const kindId = z.enum(KIND_IDS);
const siteCategoryId = z.enum(SITE_CATEGORY_IDS);

// Entry files keep the repository's existing snake_case frontmatter. The site
// reads them where they already live: this repository is a catalog first and a
// website second. A future content move only changes `base` here.
const entries = defineCollection({
  loader: glob({ base: '../registry', pattern: ['**/*.md', '!**/_*.md'] }),
  schema: z.object({
    name: z.string(),
    title: z.string(),
    summary: z.string(),
    category: categoryId,
    kind: kindId,
    origin: z.enum(['local', 'marketplace', 'external']),
    invoke: z.enum(['direct', 'install', 'both']).optional(),
    provider: z.string().optional(),
    asset: z.string().optional(),
    upstream: z.string().url().optional(),
    install_path: z.string().optional(),
    license: z.string().optional(),
    pairs_with: z.array(z.string()).default([]),
    agents: z.array(z.string()).default([]),
    release_source: z.string().optional(),
    evaluated_version: z.string(),
    evaluated_at: z.coerce.date(),
    updated_at: z.coerce.date().optional(),
  }),
});

// One file per category: the metadata plus the "how to choose" panel the
// category page renders. Keeping it structured rather than free markdown is
// what lets every category page share a single layout.
const categories = defineCollection({
  loader: glob({ base: './src/content/categories', pattern: ['*.md', '!_*.md'] }),
  schema: z.object({
    id: categoryId,
    code: z.string(),
    title: z.string(),
    tagline: z.string(),
    order: z.number(),
    accent: z.string(),
    decision: z
      .object({
        headline: z.string(),
        intro: z.string(),
        steps: z.array(z.object({ label: z.string(), text: z.string() })),
        note: z.string().optional(),
        signals: z.array(z.object({ when: z.string(), then: z.string() })),
        pitfalls: z.string().optional(),
        sourceLabel: z.string().optional(),
        sourceHref: z.string().optional(),
      })
      .optional(),
    sections: z
      .array(z.object({ kind: kindId, title: z.string(), code: z.string(), note: z.string() }))
      .default([]),
    moreSources: z.string().optional(),
  }),
});

// Reading assets: distilled long-form articles for humans. No agent-facing
// contract — the body is free prose under the conventions in articles/_TEMPLATE.
const articles = defineCollection({
  loader: glob({ base: '../articles', pattern: ['**/*.md', '!**/_*.md'] }),
  schema: z.object({
    name: z.string(),
    title: z.string(),
    summary: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    source: z.string().url(),
    author: z.string().optional(),
    illustrated: z.boolean().default(false),
    translated: z.boolean().default(false),
    tags: z.array(z.string()).default([]),
    related: z.array(z.string()).default([]),
  }),
});

// External sites worth keeping: directories, docs, pricing pages, and tools
// that change a decision. A site has no install prompt and no repo card, so it
// gets its own collection instead of being forced into registry/.
const sites = defineCollection({
  loader: glob({ base: '../sites', pattern: ['**/*.md', '!**/_*.md'] }),
  schema: z.object({
    name: z.string(),
    title: z.string(),
    url: z.string().url(),
    summary: z.string(),
    category: siteCategoryId,
    tags: z.array(z.string()).default([]),
    stage: categoryId.optional(),
    source: z.enum(['manual', 'bookmark', 'community']).default('manual'),
    evaluated_at: z.coerce.date(),
    status: z.enum(['active', 'stale', 'dead']).default('active'),
    caveats: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    order: z.number().default(100),
  }),
});

// Project anatomy cards: one open-source repo dissected for design lessons.
// Human-facing like articles, but the source is a repository, not a post, and
// the body must argue from permalinks pinned to `pinned_commit`.
const projects = defineCollection({
  loader: glob({ base: '../projects', pattern: ['**/*.md', '!**/_*.md'] }),
  schema: z.object({
    name: z.string(),
    title: z.string(),
    summary: z.string(),
    repo: z.string().url(),
    description: z.string().optional(),
    stars: z.number().int().nonnegative(),
    // Snapshot counters, all optional: a card states what was counted on
    // `evaluated_at` and stays silent about what was not. The repo card drops
    // any column whose number is absent rather than printing a zero.
    contributors: z.number().int().nonnegative().optional(),
    used_by: z.number().int().nonnegative().optional(),
    forks: z.number().int().nonnegative().optional(),
    language: z.string().optional(),
    // Percentages as GitHub's language breakdown reported them, name → percent.
    languages: z.record(z.string(), z.number().min(0).max(100)).optional(),
    // Site-local avatar path such as `/projects/cloudflare.png`. Downloaded at
    // evaluation time; never hot-linked, so the card renders no third-party
    // request and cannot break when upstream moves the file.
    avatar: z.string().optional(),
    license: z.string().optional(),
    tags: z.array(z.string()).default([]),
    pinned_commit: z.string().regex(/^[0-9a-f]{40}$/),
    evaluated_at: z.coerce.date(),
    updated_at: z.coerce.date().optional(),
    related: z.array(z.string()).default([]),
  }),
});

export const collections = { entries, categories, articles, projects, sites };
