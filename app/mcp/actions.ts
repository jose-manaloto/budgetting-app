"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getMcpConfig } from "@/lib/mcp/config";
import { completeAuthorization } from "@/lib/mcp/oauth";

export async function authorizeMcpAction(formData: FormData) {
  const user = await requireUser();
  const config = getMcpConfig();
  const query = formData.get("query");
  const decision = formData.get("decision");
  if (!config || typeof query !== "string" || query.length > 8192 || !["allow", "deny"].includes(String(decision))) {
    throw new Error("Invalid authorization request.");
  }
  const callback = await completeAuthorization(new URLSearchParams(query), user.id, decision === "allow", config);
  redirect(callback);
}

export async function revokeMcpConnectionAction(formData: FormData) {
  const user = await requireUser();
  const grantId = formData.get("grantId");
  if (typeof grantId !== "string" || grantId.length > 128) throw new Error("Invalid connection.");
  await prisma.mcpGrant.updateMany({
    where: { id: grantId, userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() }
  });
  revalidatePath("/budget/connections");
}
