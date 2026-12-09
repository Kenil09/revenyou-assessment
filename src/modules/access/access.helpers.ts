import "server-only";

import { ApplicationError } from "@/lib/errors/application-error";

import type { CurrentActor } from "./access.types";

export function isWorkspaceReviewer(currentActor: CurrentActor): boolean {
  return currentActor.workspaceRole === "reviewer";
}

/** Reviewers rerun extraction, correct fields, decide and export. */
export function assertActorIsWorkspaceReviewer(currentActor: CurrentActor): void {
  if (!isWorkspaceReviewer(currentActor)) {
    throw new ApplicationError("FORBIDDEN", {
      message: "Only reviewers can perform this action.",
    });
  }
}

/** Only members submit invoices; reviewers review them (separation of duties). */
export function assertActorIsWorkspaceMember(currentActor: CurrentActor): void {
  if (currentActor.workspaceRole !== "member") {
    throw new ApplicationError("FORBIDDEN", {
      message: "Only workspace members can submit invoices.",
    });
  }
}
