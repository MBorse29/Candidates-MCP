import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_FILE = join(__dirname, "candidates.json");

function loadCandidates() {
  return JSON.parse(readFileSync(DATA_FILE, "utf-8"));
}

function summarize(c) {
  return {
    id: c.id,
    name: `${c.personalInfo.firstName} ${c.personalInfo.lastName}`,
    currentRole: c.experience.find((e) => e.current)?.role ?? null,
    city: c.personalInfo.address.city,
    overallScore: c.ratings.overallScore,
    stage: c.stage,
    tags: c.tags,
  };
}

const server = new McpServer({
  name: "candidates-server",
  version: "1.0.0",
});

// ── Tool 1: list all candidates ──────────────────────────────────────────────

server.registerTool(
  "list_candidates",
  {
    description:
      "Return a short summary of every candidate: id, name, current role, status, and hiring stage.",
  },
  async () => {
    const candidates = loadCandidates();
    const summaries = candidates.map((c) => ({
      id: c.id,
      name: `${c.personalInfo.firstName} ${c.personalInfo.lastName}`,
      currentRole: c.experience.find((e) => e.current)?.role ?? null,
      status: c.currentStatus,
      stage: c.stage,
    }));
    return { content: [{ type: "text", text: JSON.stringify(summaries, null, 2) }] };
  }
);

// ── Tool 2: get a single candidate by ID ─────────────────────────────────────

server.registerTool(
  "get_candidate",
  {
    description:
      "Get the full detailed profile of a single candidate by their ID (e.g. CAND-001).",
    inputSchema: {
      candidate_id: z.string().describe("Candidate ID, e.g. CAND-001"),
    },
  },
  async ({ candidate_id }) => {
    const candidate = loadCandidates().find((c) => c.id === candidate_id);
    if (!candidate) {
      return {
        isError: true,
        content: [{ type: "text", text: `Candidate ${candidate_id} not found` }],
      };
    }
    return { content: [{ type: "text", text: JSON.stringify(candidate, null, 2) }] };
  }
);

// ── Tool 3: free-text search ─────────────────────────────────────────────────

server.registerTool(
  "search_candidates",
  {
    description:
      "Free-text search across candidate names, skills, roles, companies, and cities. Returns matching candidate summaries.",
    inputSchema: {
      query: z.string().describe("Search term, e.g. 'React', 'Berlin', 'senior'"),
    },
  },
  async ({ query }) => {
    const q = query.toLowerCase();
    const results = [];

    for (const c of loadCandidates()) {
      const searchable = [
        c.personalInfo.firstName,
        c.personalInfo.lastName,
        c.personalInfo.address.city,
        c.personalInfo.address.country,
        c.professionalSummary,
        ...c.skills.primary,
        ...c.skills.secondary,
        ...c.skills.languages,
        ...c.experience.map((e) => `${e.role} ${e.company}`),
        ...c.tags,
      ]
        .join(" ")
        .toLowerCase();

      if (searchable.includes(q)) {
        const allSkills = [...c.skills.primary, ...c.skills.secondary];
        results.push({
          ...summarize(c),
          matchedSkills: allSkills.filter((s) => s.toLowerCase().includes(q)),
        });
      }
    }

    const output =
      results.length > 0
        ? results
        : [{ message: `No candidates matched '${query}'` }];

    return { content: [{ type: "text", text: JSON.stringify(output, null, 2) }] };
  }
);

// ── Tool 4: structured filter ────────────────────────────────────────────────

server.registerTool(
  "filter_candidates",
  {
    description:
      "Filter candidates by one or more criteria (AND logic). All provided filters must match.",
    inputSchema: {
      skill: z
        .string()
        .optional()
        .describe("Matches primary/secondary skills, e.g. 'Python'"),
      city: z
        .string()
        .optional()
        .describe("Candidate's current city, e.g. 'Berlin'"),
      work_mode: z
        .string()
        .optional()
        .describe("Preferred work mode: Remote, Hybrid, or On-site"),
      min_rating: z
        .number()
        .optional()
        .describe("Minimum overall score (0-10)"),
      stage: z
        .string()
        .optional()
        .describe(
          "Hiring stage: Screening, Technical Interview, Final Interview, Offer Extended, etc."
        ),
      tag: z
        .string()
        .optional()
        .describe("Candidate tag: senior, junior, frontend, backend, etc."),
    },
  },
  async ({ skill, city, work_mode, min_rating, stage, tag }) => {
    const results = [];

    for (const c of loadCandidates()) {
      if (skill) {
        const allSkills = [...c.skills.primary, ...c.skills.secondary].map((s) =>
          s.toLowerCase()
        );
        if (!allSkills.includes(skill.toLowerCase())) continue;
      }

      if (city) {
        if (c.personalInfo.address.city.toLowerCase() !== city.toLowerCase()) continue;
      }

      if (work_mode) {
        const modes = c.preferences.workMode.map((m) => m.toLowerCase());
        if (!modes.includes(work_mode.toLowerCase())) continue;
      }

      if (min_rating != null) {
        if (c.ratings.overallScore < min_rating) continue;
      }

      if (stage) {
        if (c.stage.toLowerCase() !== stage.toLowerCase()) continue;
      }

      if (tag) {
        if (!c.tags.map((t) => t.toLowerCase()).includes(tag.toLowerCase())) continue;
      }

      results.push(summarize(c));
    }

    const output =
      results.length > 0
        ? results
        : [{ message: "No candidates matched the given filters" }];

    return { content: [{ type: "text", text: JSON.stringify(output, null, 2) }] };
  }
);

// ── Start ────────────────────────────────────────────────────────────────────

const transport = new StdioServerTransport();
await server.connect(transport);
