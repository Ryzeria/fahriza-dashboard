export const PAPER_STATUSES = [
  "idea",
  "literature_review",
  "data_processing",
  "writing",
  "internal_review",
  "submitted",
  "under_review",
  "revision",
  "accepted",
  "rejected",
  "published",
] as const;
export type PaperStatus = (typeof PAPER_STATUSES)[number];

export const PAPER_STATUS_LABELS: Record<string, string> = {
  idea: "Ide / scope",
  literature_review: "Literature review",
  data_processing: "Data processing",
  writing: "Writing",
  internal_review: "Internal review",
  submitted: "Submitted",
  under_review: "Under review",
  revision: "Revision",
  accepted: "Accepted",
  rejected: "Rejected",
  published: "Published",
};
