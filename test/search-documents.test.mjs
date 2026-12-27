import assert from "node:assert/strict";
import { selectRelevantDocumentContext, deriveDocumentSearchSeed } from "../lib/search-documents.ts";

const context = [
  "[[OMNVID_DOCUMENT_CONTEXT]]",
  "File: handbook.pdf",
  "Extracted 12000 characters into 3 chunks across 12 pages.",
  "[Chunk 1/3]\n[Page 1]\nIntroduction to the company and its history.",
  "[Chunk 2/3]\n[Page 7]\nThe database replication strategy uses PostgreSQL streaming replication and WAL archives.",
  "[Chunk 3/3]\n[Page 12]\nAppendix: contact details and legal notices.",
].join("\n\n");

const selected = selectRelevantDocumentContext(context, "PostgreSQL replication WAL", 8192);
assert.match(selected, /Page 7/);
assert.doesNotMatch(selected, /Page 12/);
assert.match(selected, /Page, slide, sheet and row references are preserved/);
assert.equal(deriveDocumentSearchSeed(context).startsWith("Introduction"), true);
assert.equal(selectRelevantDocumentContext("plain text context", "query"), "plain text context");
console.log("search document chunk selection tests passed");
