import { DemoIdentitySwitcher } from "@/components/demo-identity-switcher";

export default function LoginPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-semibold text-slate-900">Choose a demo identity</h1>
      <p className="mt-2 text-sm text-slate-600">
        Local demo only. Each workshop has a member, who submits invoices, and a reviewer, who
        checks, corrects, decides and exports. Access is enforced on the server and in the database
        for every action.
      </p>
      <DemoIdentitySwitcher />
    </div>
  );
}
