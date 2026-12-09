import Dexie, { type EntityTable } from "dexie";
import type { Call, Candidate, Evaluation, Job } from "./core/types";

export const db = new Dexie("screening-desk") as Dexie & {
  jobs: EntityTable<Job, "id">;
  candidates: EntityTable<Candidate, "id">;
  calls: EntityTable<Call, "id">;
  evaluations: EntityTable<Evaluation, "id">;
};

db.version(1).stores({
  jobs: "id, createdAt",
  candidates: "id, jobId, phone, email, status",
  calls: "id, candidateId, startedAt",
  evaluations: "id, candidateId, callId, createdAt",
});

export const newId = () => crypto.randomUUID();

export async function latestEvaluation(candidateId: string) {
  return db.evaluations.where("candidateId").equals(candidateId).reverse().sortBy("createdAt").then((e) => e[0]);
}
