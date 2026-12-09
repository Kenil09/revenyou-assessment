import { z } from "zod";

/** The four seeded demo accounts (see supabase/seed.sql). Client-safe: no passwords. */
export const demoIdentities = [
  {
    demoIdentityKey: "north-member",
    emailAddress: "north.member@demo.test",
    displayName: "Nora North",
    workspaceName: "North Workshop",
    workspaceRole: "member",
  },
  {
    demoIdentityKey: "north-reviewer",
    emailAddress: "north.reviewer@demo.test",
    displayName: "Rami North",
    workspaceName: "North Workshop",
    workspaceRole: "reviewer",
  },
  {
    demoIdentityKey: "south-member",
    emailAddress: "south.member@demo.test",
    displayName: "Sara South",
    workspaceName: "South Workshop",
    workspaceRole: "member",
  },
  {
    demoIdentityKey: "south-reviewer",
    emailAddress: "south.reviewer@demo.test",
    displayName: "Omar South",
    workspaceName: "South Workshop",
    workspaceRole: "reviewer",
  },
] as const;

export type DemoIdentityKey = (typeof demoIdentities)[number]["demoIdentityKey"];

export const demoLoginRequestBodySchema = z.strictObject({
  demoIdentityKey: z.enum(
    demoIdentities.map((demoIdentity) => demoIdentity.demoIdentityKey) as [
      DemoIdentityKey,
      ...DemoIdentityKey[],
    ],
  ),
});

export type DemoLoginRequestBody = z.infer<typeof demoLoginRequestBodySchema>;

export type DemoLoginResponseData = {
  displayName: string;
  workspaceName: string;
  workspaceRole: "member" | "reviewer";
};
