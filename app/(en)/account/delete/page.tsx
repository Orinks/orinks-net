import { PageHeader } from "@/components/PageHeader";
import { DeleteAccountClient } from "./delete-account-client";

export const metadata = { title: "Delete your account" };

export default function DeleteAccountPage() {
  return (
    <div className="space-y-8">
      <PageHeader title="Delete your account" />
      <DeleteAccountClient />
    </div>
  );
}
