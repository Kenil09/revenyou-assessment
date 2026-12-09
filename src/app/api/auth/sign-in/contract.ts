import { z } from "zod";

import type { WorkspaceRole } from "@/shared/invoice-item-status";

/** POST /api/auth/sign-in, and the email-and-password form on /login. */
export const signInRequestBodySchema = z.strictObject({
  emailAddress: z.email("Enter a valid email address.").trim(),
  password: z.string().min(1, "Enter your password."),
});

export type SignInRequestBody = z.infer<typeof signInRequestBodySchema>;

export type SignInResponseData = {
  displayName: string;
  workspaceName: string;
  workspaceRole: WorkspaceRole;
};
