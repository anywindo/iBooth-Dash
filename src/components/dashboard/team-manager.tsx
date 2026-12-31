"use client";

import { ControlRow } from "@/components/ui/glass-context";
import { Select } from "@/components/ui/select";
import { useState } from "react";
import type { TenantRole } from "@/types/database";
import { Button } from "@/components/ui/button";
import {
  HigSettingsRow,
  HigSettingsSection,
} from "@/components/ui/hig-settings";
import { Input } from "@/components/ui/input";
import { showToast } from "@/components/ui/toast";
import { useT } from "@/components/i18n-provider";
import { Trash2, UserPlus, Users } from "lucide-react";

export interface TeamMemberItem {
  userId: string;
  email: string;
  role: TenantRole;
  createdAt: string;
}

export function TeamManager({
  initialMembers,
  currentUserId,
  currentRole,
}: {
  initialMembers: TeamMemberItem[];
  currentUserId: string;
  currentRole: TenantRole;
}) {
  const t = useT();
  const [members, setMembers] = useState<TeamMemberItem[]>(initialMembers);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TenantRole>("admin");
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const isOwner = currentRole === "owner";

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/tenant/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        member?: TeamMemberItem;
        error?: string;
      };
      if (!res.ok || !json.member) {
        throw new Error(json.error || t("team.addFailed"));
      }
      setMembers((prev) => [...prev, json.member!]);
      setEmail("");
      setRole("admin");
      const okMsg = t("team.addSuccess", {
        email: json.member.email,
        role: json.member.role,
      });
      showToast(okMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("team.addFailed");
      showToast(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(member: TeamMemberItem) {
    setRemovingId(member.userId);
    try {
      const res = await fetch(`/api/tenant/members/${member.userId}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || t("team.removeFailed"));
      }
      setMembers((prev) => prev.filter((m) => m.userId !== member.userId));
      const okMsg = t("team.removeSuccess", { email: member.email });
      showToast(okMsg, "success");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t("team.removeFailed");
      showToast(msg, "error");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <HigSettingsSection
      title={t("team.title")}
      footer={isOwner ? t("team.ownerFooter") : t("team.adminFooter")}
    >
      {members.map((member) => (
        <HigSettingsRow
          key={member.userId}
          icon={<Users className="h-4 w-4" />}
          label={
            <span className="flex items-center gap-2">
              <span className="truncate">{member.email}</span>
              {member.userId === currentUserId && (
                <span className="text-[11px] font-semibold text-primary">
                  {t("team.you")}
                </span>
              )}
            </span>
          }
          description={
            <span className="capitalize">
              {t("team.role", { role: member.role })}
            </span>
          }
        >
          {isOwner && member.userId !== currentUserId && (
            <Button
              type="button"
              variant="dangerOutline"
              size="sm"
              disabled={removingId === member.userId}
              onClick={() => handleRemove(member)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {t("team.remove")}
            </Button>
          )}
        </HigSettingsRow>
      ))}

      {isOwner && (
        <HigSettingsRow stacked>
          <ControlRow size="lg">
          <form
            onSubmit={handleInvite}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <Input
              type="email"
              required
              placeholder={t("team.emailPlaceholder")}
              aria-label={t("team.emailPlaceholder")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-w-0 sm:flex-1"
            />
            <Select
              aria-label={t("team.roleAria")}
              className="sm:w-40"
              value={role}
              onChange={(e) => setRole(e.target.value as TenantRole)}
            >
              <option value="admin">{t("team.admin")}</option>
              <option value="owner">{t("team.owner")}</option>
            </Select>
            <Button type="submit" disabled={busy} className="shrink-0">
              <UserPlus className="h-4 w-4" />
              {busy ? t("team.inviting") : t("team.addMember")}
            </Button>
          </form>
          </ControlRow>
        </HigSettingsRow>
      )}
    </HigSettingsSection>
  );
}
