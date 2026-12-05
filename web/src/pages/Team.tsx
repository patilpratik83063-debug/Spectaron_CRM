import { useState } from "react";
import { Link } from "react-router-dom";
import { UserPlus, Smartphone, Copy, Trash2, CheckCircle2, AlertTriangle, Link2 } from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Badge, Button, Card, CardHeader, Dialog, PageHeader, Select } from "@/components/ui";
import type { Invite, Role } from "@/lib/types";
import { cn, formatPhone, formatTalkTime, startOfDay, timeAgo } from "@/lib/utils";
import { toast, errorMessage } from "@/components/ui/toast";

export function TeamPage() {
  const app = useApp();
  const { data, org, me, activeMembers, pendingInvites, can } = app;
  const [inviting, setInviting] = useState(false);
  const t0 = startOfDay();

  const seatsUsed = activeMembers + pendingInvites;
  const full = seatsUsed >= (org?.seats ?? 0);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Team"
        description="Reps join on the Android app with an invite code. Each active member uses one paid seat."
        actions={<Button size="sm" onClick={() => setInviting(true)} disabled={full} title={full ? "All seats used" : ""}><UserPlus className="h-3.5 w-3.5" />Invite</Button>}
      />

      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="text-sm font-medium">{seatsUsed} of {org?.seats} seats used</p>
          <p className="text-xs text-slate-500">{activeMembers} active members · {pendingInvites} pending invites</p>
          <div className="mt-2 h-2 max-w-md overflow-hidden rounded-full bg-slate-100">
            <div className={cn("h-full rounded-full", full ? "bg-amber-500" : "bg-brand-600")} style={{ width: `${Math.min(100, (seatsUsed / (org?.seats || 1)) * 100)}%` }} />
          </div>
        </div>
        {full && can.billing && <Link to="/billing" className="text-sm font-medium text-brand-700 hover:underline">Add seats →</Link>}
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Member</th>
                <th className="px-3 py-2.5 font-medium">Role</th>
                <th className="px-3 py-2.5 font-medium">Phone app</th>
                <th className="px-3 py-2.5 text-right font-medium">Calls today</th>
                <th className="px-3 py-2.5 text-right font-medium">Talk today</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.members.map((m) => {
                const today = data.calls.filter((c) => c.member_id === m.id && new Date(c.started_at) >= t0);
                const talk = today.filter((c) => c.duration_s >= 30).reduce((s, c) => s + c.duration_s, 0);
                const stale = m.device_id && (!m.last_sync_at || Date.now() - new Date(m.last_sync_at).getTime() > 4 * 3600 * 1000);
                const isMe = m.id === me?.id;
                const editable = can.billing && !isMe && m.role !== "owner";
                return (
                  <tr key={m.id} className={cn(!m.active && "opacity-50")}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={m.name} />
                        <div>
                          <p className="font-medium">{m.name} {isMe && <span className="text-xs text-slate-400">(you)</span>}</p>
                          <p className="text-xs text-slate-500">{formatPhone(m.phone)}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      {editable ? (
                        <Select value={m.role} onChange={(e) => app.updateMember(m.id, { role: e.target.value as Role }).then(() => toast("Role updated"))} className="h-8 w-28 text-xs">
                          <option value="manager">Manager</option>
                          <option value="rep">Rep</option>
                        </Select>
                      ) : (
                        <Badge tone={m.role === "owner" ? "brand" : m.role === "manager" ? "violet" : "slate"}>{m.role}</Badge>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {m.device_id ? (
                        <div className="text-xs">
                          <p className="flex items-center gap-1 font-medium">
                            {stale ? <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> : <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />}
                            {m.device_model}
                          </p>
                          <p className={cn(stale ? "text-amber-700" : "text-slate-500")}>Last sync {timeAgo(m.last_sync_at)}</p>
                        </div>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-slate-400"><Smartphone className="h-3.5 w-3.5" />Not installed</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{today.length}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{formatTalkTime(talk)}</td>
                    <td className="px-4 py-3">
                      {editable ? (
                        <Button size="sm" variant="outline" onClick={async () => { try { await app.updateMember(m.id, { active: !m.active }); toast(m.active ? "Member deactivated, seat freed" : "Member reactivated"); } catch (e) { toast.error("Could not update", errorMessage(e)); } }}>
                          {m.active ? "Deactivate" : "Reactivate"}
                        </Button>
                      ) : (
                        <Badge tone={m.active ? "green" : "slate"}>{m.active ? "Active" : "Inactive"}</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {data.invites.filter((i) => !i.accepted_by).length > 0 && (
        <Card className="mt-4">
          <CardHeader title="Pending invites" />
          <ul className="divide-y divide-slate-100">
            {data.invites.filter((i) => !i.accepted_by).map((i) => (
              <li key={i.id} className="flex items-center gap-3 px-5 py-3">
                <code className="rounded bg-slate-100 px-2 py-1 font-mono text-sm tracking-widest">{i.code}</code>
                <Badge>{i.role}</Badge>
                <span className="flex-1 text-xs text-slate-500">Created {timeAgo(i.created_at)}</span>
                <Button size="sm" variant="ghost" onClick={() => copyInvite(i, org?.name ?? "")}><Copy className="h-3.5 w-3.5" />Copy</Button>
                <Button size="sm" variant="ghost" onClick={() => app.revokeInvite(i.id)}><Trash2 className="h-3.5 w-3.5 text-slate-400" /></Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mt-4 p-5">
        <h3 className="text-sm font-semibold">Phone setup checklist (done in the Android app)</h3>
        <ol className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
          {["Turn on the phone's built-in call recorder (auto-record all calls)", "Allow call log, phone and audio/media permissions", "Turn off battery optimisation for Spectraon", "Enable Autostart (Xiaomi, Vivo, Oppo, Realme)", "Run the compatibility check with a test call", "Add personal numbers to the private list so they are never uploaded"].map((s, i) => (
            <li key={s} className="flex gap-2"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">{i + 1}</span>{s}</li>
          ))}
        </ol>
      </Card>

      {inviting && <InviteDialog onClose={() => setInviting(false)} />}
    </div>
  );
}

function inviteText(i: Invite, orgName: string) {
  const link = `${window.location.origin}/join?code=${i.code}`;
  return `You're invited to join ${orgName} on Spectraon.\n1. Install the Spectraon app: ${window.location.origin}/app.apk\n2. Open it and enter invite code: ${i.code}\nOr join on the web: ${link}`;
}
function copyInvite(i: Invite, orgName: string) {
  navigator.clipboard.writeText(inviteText(i, orgName));
  toast("Invite copied. Paste it on WhatsApp.");
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const { createInvite, org } = useApp();
  const [role, setRole] = useState<Role>("rep");
  const [invite, setInvite] = useState<Invite | null>(null);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    try {
      setInvite(await createInvite(role));
    } catch (e) {
      toast.error("Cannot invite", errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onClose={onClose} title="Invite a team member" size="sm" footer={invite ? <Button onClick={onClose}>Done</Button> : <><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={create} loading={busy}>Create invite</Button></>}>
      {!invite ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Choose the role. Reps see only the leads assigned to them.</p>
          <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="rep">Rep / telecaller</option>
            <option value="manager">Manager</option>
          </Select>
        </div>
      ) : (
        <div className="space-y-4 text-center">
          <p className="text-sm text-slate-600">Share this code. It works once.</p>
          <p className="font-mono text-3xl font-semibold tracking-[0.3em] text-brand-800">{invite.code}</p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" size="sm" onClick={() => copyInvite(invite, org?.name ?? "")}><Copy className="h-3.5 w-3.5" />Copy message</Button>
            <Button variant="whatsapp" size="sm" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(inviteText(invite, org?.name ?? ""))}`, "_blank")}><Link2 className="h-3.5 w-3.5" />Share on WhatsApp</Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}
