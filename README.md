# Candidates MCP Server

A [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) server that exposes candidate/recruitment data through a set of tools. Built with the official `@modelcontextprotocol/sdk`, it allows AI assistants to list, search, filter, and retrieve detailed profiles of job candidates via a standardized tool interface.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Running the Server](#running-the-server)
- [Available Tools](#available-tools)
  - [list_candidates](#list_candidates)
  - [get_candidate](#get_candidate)
  - [search_candidates](#search_candidates)
  - [filter_candidates](#filter_candidates)
- [Candidate Data Schema](#candidate-data-schema)
- [Cursor IDE Integration](#cursor-ide-integration)
- [Project Structure](#project-structure)

## Overview

This MCP server acts as a bridge between AI assistants and a local candidate database stored in JSON. It is designed for recruitment workflows where an AI agent needs to:

- Browse all candidates in the pipeline
- Look up a specific candidate's full profile
- Search candidates by skills, roles, cities, or companies
- Filter candidates by structured criteria like city, skill, hiring stage, work mode preference, rating, or tags

The server communicates over **stdio**, making it compatible with any MCP-capable client (e.g., Cursor, Claude Desktop).

## Architecture

```
┌──────────────────┐       stdio        ┌──────────────────────┐
│   MCP Client     │◄──────────────────►│  Candidates MCP      │
│  (Cursor / AI)   │   JSON-RPC 2.0     │  Server (Node.js)    │
└──────────────────┘                    └──────────┬───────────┘
                                                   │
                                                   ▼
                                        ┌──────────────────────┐
                                        │   candidates.json    │
                                        │   (local data file)  │
                                        └──────────────────────┘
```

- **Transport**: Stdio (stdin/stdout)
- **Protocol**: MCP (built on JSON-RPC 2.0)
- **Runtime**: Node.js (ES Modules)
- **Validation**: Zod schemas for tool input validation

## Prerequisites

- **Node.js** >= 18.x
- **npm** (comes with Node.js)

## Installation

```bash
git clone <your-repo-url>
cd MCP
npm install
```

This installs the two dependencies:

| Package | Purpose |
|---|---|
| `@modelcontextprotocol/sdk` | Official MCP server SDK for tool registration and transport |
| `zod` | Runtime schema validation for tool inputs |

## Running the Server

```bash
npm start
```

This runs `node server.js`, which starts the MCP server on stdio. The server does not listen on a network port -- it communicates exclusively via stdin/stdout, which is how MCP clients connect to it.

## Available Tools

### `list_candidates`

Returns a short summary of every candidate in the database.

**Parameters**: None

**Response fields** (per candidate):

| Field | Type | Description |
|---|---|---|
| `id` | string | Unique candidate ID (e.g. `CAND-001`) |
| `name` | string | Full name |
| `currentRole` | string | Current job title |
| `status` | string | Job-seeking status (e.g. "Actively Looking", "Open to Opportunities") |
| `stage` | string | Current hiring pipeline stage |

**Example usage**:
```json
{ "tool": "list_candidates" }
```

---

### `get_candidate`

Retrieves the full detailed profile of a single candidate by their ID.

**Parameters**:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `candidate_id` | string | Yes | Candidate ID, e.g. `CAND-001` |

**Response**: The complete candidate object including personal info, professional summary, skills, work experience, education, certifications, projects, preferences, ratings, and tags.

**Example usage**:
```json
{ "tool": "get_candidate", "arguments": { "candidate_id": "CAND-003" } }
```

---

### `search_candidates`

Free-text search across candidate names, skills, roles, companies, and cities. Returns matching candidate summaries with matched skills highlighted.

**Parameters**:

| Parameter | Type | Required | Description |
|---|---|---|---|
| `query` | string | Yes | Search term, e.g. `"React"`, `"Berlin"`, `"senior"` |

**Response fields** (per match):

| Field | Type | Description |
|---|---|---|
| `id` | string | Candidate ID |
| `name` | string | Full name |
| `currentRole` | string | Current job title |
| `city` | string | Current city |
| `overallScore` | number | Overall rating (0-10) |
| `stage` | string | Hiring stage |
| `tags` | string[] | Candidate tags |
| `matchedSkills` | string[] | Skills that matched the query |

**Example usage**:
```json
{ "tool": "search_candidates", "arguments": { "query": "Python" } }
```

---

### `filter_candidates`

Filter candidates by one or more structured criteria. All provided filters are combined with AND logic -- every filter must match for a candidate to be included.

**Parameters** (all optional):

| Parameter | Type | Description | Example |
|---|---|---|---|
| `skill` | string | Matches primary or secondary skills | `"Python"` |
| `city` | string | Candidate's current city | `"Berlin"` |
| `work_mode` | string | Preferred work mode | `"Remote"`, `"Hybrid"`, `"On-site"` |
| `min_rating` | number | Minimum overall score (0-10) | `8.5` |
| `stage` | string | Current hiring stage | `"Technical Interview"` |
| `tag` | string | Candidate tag | `"senior"`, `"frontend"` |

**Example usage**:
```json
{
  "tool": "filter_candidates",
  "arguments": {
    "skill": "React",
    "work_mode": "Remote",
    "min_rating": 8
  }
}
```

## Candidate Data Schema

Each candidate record in `candidates.json` follows this structure:

```
candidate
├── id                        # "CAND-001"
├── personalInfo
│   ├── firstName, lastName
│   ├── email, phone
│   ├── dateOfBirth, gender, nationality
│   ├── address { street, city, state, country, zipCode }
│   ├── linkedIn, portfolio
├── professionalSummary       # Short bio
├── currentStatus             # "Actively Looking" | "Open to Opportunities" | "Employed - Not Looking"
├── expectedSalary { amount, currency, period }
├── noticePeriod              # "30 days", "2 weeks", etc.
├── skills
│   ├── primary[]             # Core technical skills
│   ├── secondary[]           # Supporting skills
│   ├── tools[]               # Software tools
│   └── languages[]           # Programming languages
├── experience[]
│   ├── company, role, department, type
│   ├── startDate, endDate, current
│   ├── location { city, remote }
│   ├── responsibilities[]
│   └── achievements[]
├── education[]
│   ├── institution, degree, field
│   ├── startYear, endYear
│   └── grade { value, scale }
├── certifications[]
│   ├── name, issuer
│   ├── dateIssued, expiryDate
│   └── credentialId
├── projects[]
│   ├── title, description
│   ├── techStack[]
│   └── url
├── preferences
│   ├── jobType[]             # "Full-time", "Contract", "Internship"
│   ├── workMode[]            # "Remote", "Hybrid", "On-site"
│   ├── preferredLocations[]
│   ├── industries[]
│   └── willingToRelocate
├── ratings
│   ├── technicalScreening    # 0-10
│   ├── communicationSkills   # 0-10
│   ├── cultureFit            # 0-10
│   └── overallScore          # 0-10
├── tags[]                    # "senior", "frontend", "ml-engineer", etc.
├── appliedDate
├── source                    # "LinkedIn", "Referral", "Job Board", etc.
└── stage                     # "Screening", "Technical Interview", "Final Interview", "Offer Extended", etc.
```

## Cursor IDE Integration

To use this server in Cursor, add the following to your MCP configuration (`.cursor/mcp.json` or global settings):

```json
{
  "mcpServers": {
    "candidates": {
      "command": "node",
      "args": ["server.js"],
      "cwd": "/absolute/path/to/MCP"
    }
  }
}
```

Once configured, the AI assistant in Cursor will automatically have access to all four tools and can answer questions like:

- *"List all candidates"*
- *"Show me the full profile of CAND-005"*
- *"Which candidates know Python?"*
- *"Filter candidates in Berlin who prefer remote work"*
- *"Find senior candidates with a rating above 8.5"*

## Project Structure

```
MCP/
├── server.js            # MCP server — tool registration and handlers
├── candidates.json      # Candidate database (10 records)
├── package.json         # Project metadata and dependencies
├── package-lock.json    # Dependency lock file
├── node_modules/        # Installed dependencies
└── README.md            # This file
```
