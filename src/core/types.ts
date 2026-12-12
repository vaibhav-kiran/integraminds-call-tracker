export type Status = "new" | "calling" | "shortlisted" | "on_hold" | "not_shortlisted";

export const FIELDS = [
  ["name", "Name"],
  ["contact", "Contact Number"],
  ["email", "Email ID"],
  ["currentOrg", "Current Organization"],
  ["totalExp", "Total Experience"],
  ["relevantExp", "Relevant Experience"],
  ["qualification", "Qualification"],
  ["currentLocation", "Current Location"],
  ["currentCtc", "Current CTC"],
  ["expectedCtc", "Expected CTC"],
  ["preferredLocation", "Preferred Location"],
  ["noticePeriod", "Notice Period"],
  ["workMode", "Work Mode"],
  ["wfoFlexibility", "Work Mode Flexibility (WFO)"],
  ["screeningComments", "Screening Comments"],
  ["reasonForChange", "Reason for Change"],
] as const;

export type FieldKey = (typeof FIELDS)[number][0];
export type FormValues = Partial<Record<FieldKey, string>>;

export interface Form {
  values: FormValues;
  raw: FormValues;
  edited: FieldKey[];
}

export interface Job {
  id: string;
  title: string;
  domainTag: string;
  description: string;
  mustHave: string[];
  niceToHave: string[];
  minYears: number;
  createdAt: number;
}

export interface Profile {
  location?: string;
  currentOrg?: string;
  title?: string;
  years?: number;
  qualifications?: string[];
  skills?: string[];
  certifications?: string[];
  [extra: string]: unknown;
}

export interface Candidate {
  id: string;
  jobId: string;
  name: string;
  phone: string;
  email: string;
  resumeFile?: string;
  resumeText: string;
  profile: Profile;
  summary: string;
  status: Status;
  statusLocked: boolean;
  createdAt: number;
}

export interface Segment {
  start: number;
  end: number;
  text: string;
}

export interface Marker {
  field: FieldKey;
  at: number;
}

export interface Call {
  id: string;
  candidateId: string;
  /** The signed-in recruiter who placed the call. */
  calledBy?: { id: string; name: string; email?: string };
  startedAt: number;
  connectedAt?: number;
  durationS: number;
  outcome?: "connected" | "not_connected";
  recordingFile?: string;
  recordingStartedAt?: number;
  /** Android gave the app silence for most of the call. */
  audioBlocked?: boolean;
  markers: Marker[];
  notes: string;
  transcript?: { segments: Segment[] };
}

export interface Score {
  value: number;
  reason: string;
}

export interface Evaluation {
  id: string;
  candidateId: string;
  callId?: string;
  createdAt: number;
  form: Form;
  fluency?: Score;
  jdAlignment?: Score;
  completeness?: Score;
  overall?: number;
  rankInJob?: number;
  suggestedStatus?: Status;
}

export interface Question {
  field: FieldKey;
  text: string;
}
