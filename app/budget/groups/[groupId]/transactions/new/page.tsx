import { redirect } from "next/navigation";

type NewGroupTransactionPageProps = {
  params: Promise<{
    groupId: string;
  }>;
};

export default async function NewGroupTransactionPage({ params }: NewGroupTransactionPageProps) {
  const { groupId } = await params;
  redirect(`/budget/groups/${groupId}`);
}
