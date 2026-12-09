import { useLiveQuery } from "dexie-react-hooks";
import { db, latestEvaluation } from "../db";

export function useJobCandidates(jobId: string) {
  return useLiveQuery(async () => {
    const candidates = await db.candidates.where("jobId").equals(jobId).sortBy("createdAt");
    return Promise.all(candidates.map(async (c) => ({ c, e: await latestEvaluation(c.id) })));
  }, [jobId]);
}
