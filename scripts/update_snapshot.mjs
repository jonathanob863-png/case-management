/**
 * Updates the Drizzle snapshot to match the new cases/case_notes schema
 * so drizzle-kit generate doesn't need interactive prompts.
 * Run: node scripts/update_snapshot.mjs
 */
import fs from "fs";
import path from "path";

const snapshotDir = path.resolve("drizzle/meta");
const journalPath = path.join(snapshotDir, "_journal.json");
const journal = JSON.parse(fs.readFileSync(journalPath, "utf8"));

// Get the latest snapshot
const lastEntry = journal.entries[journal.entries.length - 1];
// Snapshots are named 0000_snapshot.json, 0001_snapshot.json, etc.
const latestSnapshotPath = path.join(snapshotDir, `${String(lastEntry.idx).padStart(4, '0')}_snapshot.json`);
const snapshot = JSON.parse(fs.readFileSync(latestSnapshotPath, "utf8"));

// Update cases table to new schema
snapshot.tables["cases"] = {
  name: "cases",
  schema: "",
  columns: {
    id: { name: "id", type: "int", primaryKey: false, notNull: true, autoincrement: true },
    caseRef: { name: "caseRef", type: "varchar(64)", primaryKey: false, notNull: true, autoincrement: false },
    title: { name: "title", type: "varchar(512)", primaryKey: false, notNull: true, autoincrement: false },
    template: { name: "template", type: "varchar(256)", primaryKey: false, notNull: false, autoincrement: false },
    status: { name: "status", type: "enum('new','in_progress','in_review','on_hold','completed')", primaryKey: false, notNull: false, autoincrement: false, default: "'new'" },
    priority: { name: "priority", type: "enum('regular','high')", primaryKey: false, notNull: false, autoincrement: false, default: "'regular'" },
    region: { name: "region", type: "enum('EMEA','APAC','MPK')", primaryKey: false, notNull: true, autoincrement: false },
    analyst: { name: "analyst", type: "varchar(256)", primaryKey: false, notNull: false, autoincrement: false },
    analystEmail: { name: "analystEmail", type: "varchar(320)", primaryKey: false, notNull: false, autoincrement: false },
    supporting: { name: "supporting", type: "text", primaryKey: false, notNull: false, autoincrement: false },
    reviewer: { name: "reviewer", type: "varchar(256)", primaryKey: false, notNull: false, autoincrement: false },
    phc: { name: "phc", type: "float", primaryKey: false, notNull: false, autoincrement: false, default: "0" },
    ahc: { name: "ahc", type: "float", primaryKey: false, notNull: false, autoincrement: false, default: "0" },
    dueDate: { name: "dueDate", type: "timestamp", primaryKey: false, notNull: false, autoincrement: false },
    completedDate: { name: "completedDate", type: "timestamp", primaryKey: false, notNull: false, autoincrement: false },
    notes: { name: "notes", type: "text", primaryKey: false, notNull: false, autoincrement: false },
    isMonitoring: { name: "isMonitoring", type: "boolean", primaryKey: false, notNull: false, autoincrement: false, default: "false" },
    isLis: { name: "isLis", type: "boolean", primaryKey: false, notNull: false, autoincrement: false, default: "false" },
    createdBy: { name: "createdBy", type: "int", primaryKey: false, notNull: false, autoincrement: false },
    createdAt: { name: "createdAt", type: "timestamp", primaryKey: false, notNull: true, autoincrement: false, default: "(now())" },
    updatedAt: { name: "updatedAt", type: "timestamp", primaryKey: false, notNull: true, autoincrement: false, default: "(now())", onUpdate: "(now())" },
  },
  indexes: {},
  foreignKeys: {},
  compositePrimaryKeys: {},
  uniqueConstraints: { cases_caseRef_unique: { name: "cases_caseRef_unique", columns: ["caseRef"] } },
  checkConstraints: {},
};

// Update case_notes table
snapshot.tables["case_notes"] = {
  name: "case_notes",
  schema: "",
  columns: {
    id: { name: "id", type: "int", primaryKey: false, notNull: true, autoincrement: true },
    caseId: { name: "caseId", type: "int", primaryKey: false, notNull: true, autoincrement: false },
    content: { name: "content", type: "text", primaryKey: false, notNull: true, autoincrement: false },
    type: { name: "type", type: "enum('note','passdown','update','escalation','mention')", primaryKey: false, notNull: false, autoincrement: false, default: "'note'" },
    authorName: { name: "authorName", type: "varchar(256)", primaryKey: false, notNull: false, autoincrement: false },
    authorEmail: { name: "authorEmail", type: "varchar(320)", primaryKey: false, notNull: false, autoincrement: false },
    createdBy: { name: "createdBy", type: "int", primaryKey: false, notNull: false, autoincrement: false },
    createdAt: { name: "createdAt", type: "timestamp", primaryKey: false, notNull: true, autoincrement: false, default: "(now())" },
  },
  indexes: {},
  foreignKeys: {},
  compositePrimaryKeys: {},
  uniqueConstraints: {},
  checkConstraints: {},
};

fs.writeFileSync(latestSnapshotPath, JSON.stringify(snapshot, null, 2));
console.log(`Updated snapshot: ${latestSnapshotPath}`);
console.log("Now run: npx drizzle-kit migrate");
