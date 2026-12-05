import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckSquare, Trash2, Plus, Phone, MessageCircle } from "lucide-react";
import { useApp } from "@/store/app";
import { Avatar, Button, ButtonLink, Card, Dialog, EmptyState, Field, Input, PageHeader, Select, Tabs } from "@/components/ui";
import { DueLabel, TempBadge } from "@/components/crm";
import { addDays, cn, endOfDay, startOfDay, telLink, timeAgo, toDateTimeInput, waLink } from "@/lib/utils";
import type { TaskType } from "@/lib/types";
import { toast } from "@/components/ui/toast";

type View = "overdue" | "today" | "upcoming" | "done";

export function TasksPage() {
  const app = useApp();
  const { tasks, leadById, memberById, can, me, data, insightByCall } = app;
  const [view, setView] = useState<View>("today");
  const [who, setWho] = useState(can.seeAllLeads ? "" : me?.id ?? "");
  const [adding, setAdding] = useState(false);

  const groups = useMemo(() => {
    const t0 = startOfDay();
    const t1 = endOfDay();
    const mine = tasks.filter((t) => !who || t.assignee_id === who);
    return {
      overdue: mine.filter((t) => !t.done_at && new Date(t.due_at) < t0).sort((a, b) => a.due_at.localeCompare(b.due_at)),
      today: mine.filter((t) => !t.done_at && new Date(t.due_at) >= t0 && new Date(t.due_at) <= t1).sort((a, b) => a.due_at.localeCompare(b.due_at)),
      upcoming: mine.filter((t) => !t.done_at && new Date(t.due_at) > t1).sort((a, b) => a.due_at.localeCompare(b.due_at)),
      done: mine.filter((t) => t.done_at).sort((a, b) => b.done_at!.localeCompare(a.done_at!)).slice(0, 100),
    };
  }, [tasks, who]);

  const lastMessage = (leadId: string | null) => {
    if (!leadId) return "";
    const c = data.calls.filter((x) => x.lead_id === leadId && x.status === "done").sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
    return (c && insightByCall.get(c.id)?.suggested_message) || "";
  };

  const list = groups[view];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Follow-ups"
        description="Created automatically from each call's next step, or added by hand"
        actions={
          <>
            {can.seeAllLeads && (
              <Select value={who} onChange={(e) => setWho(e.target.value)} className="h-8 w-40 text-xs">
                <option value="">Everyone</option>
                {data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </Select>
            )}
            <Button size="sm" onClick={() => setAdding(true)}><Plus className="h-3.5 w-3.5" />New task</Button>
          </>
        }
      />
      <Tabs
        className="mb-3"
        value={view}
        onChange={setView}
        items={[
          { value: "overdue", label: "Overdue", count: groups.overdue.length },
          { value: "today", label: "Today", count: groups.today.length },
          { value: "upcoming", label: "Upcoming", count: groups.upcoming.length },
          { value: "done", label: "Done" },
        ]}
      />
      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <EmptyState icon={<CheckSquare className="h-5 w-5" />} title={view === "overdue" ? "Nothing overdue 🎉" : "No tasks here"} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {list.map((t) => {
              const lead = t.lead_id ? leadById.get(t.lead_id) : null;
              const assignee = t.assignee_id ? memberById.get(t.assignee_id) : null;
              return (
                <li key={t.id} className="flex items-start gap-3 px-4 py-3">
                  <input type="checkbox" checked={!!t.done_at} onChange={async () => { await app.toggleTask(t.id); if (!t.done_at) toast("Marked done"); }} className="mt-1 h-4 w-4 accent-brand-700" />
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm font-medium", t.done_at && "text-slate-400 line-through")}>{t.title}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      {lead && <Link to={`/leads/${lead.id}`} className="font-medium text-brand-700 hover:underline">{lead.name}</Link>}
                      {lead && <TempBadge t={lead.temperature} />}
                      {t.done_at ? <span>Done {timeAgo(t.done_at)}</span> : <DueLabel iso={t.due_at} />}
                      <span className="capitalize text-slate-400">{t.type.replace("_", " ")}</span>
                    </div>
                  </div>
                  {lead && !t.done_at && (
                    <div className="flex gap-1">
                      <ButtonLink href={telLink(lead.phone)} size="icon" variant="ghost"><Phone className="h-4 w-4" /></ButtonLink>
                      <ButtonLink href={waLink(lead.phone, lastMessage(lead.id))} target="_blank" rel="noreferrer" size="icon" variant="ghost"><MessageCircle className="h-4 w-4 text-emerald-600" /></ButtonLink>
                    </div>
                  )}
                  {assignee && <Avatar name={assignee.name} size="sm" />}
                  {can.manageTeam && <Button size="icon" variant="ghost" onClick={() => app.deleteTask(t.id)} aria-label="Delete task"><Trash2 className="h-4 w-4 text-slate-400" /></Button>}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {adding && <NewTaskDialog onClose={() => setAdding(false)} />}
    </div>
  );
}

function NewTaskDialog({ onClose }: { onClose: () => void }) {
  const { leads, data, createTask, me, can } = useApp();
  const [title, setTitle] = useState("");
  const [leadId, setLeadId] = useState("");
  const [type, setType] = useState<TaskType>("follow_up");
  const [assignee, setAssignee] = useState(me?.id ?? "");
  const [due, setDue] = useState(() => { const d = addDays(new Date(), 1); d.setHours(11, 0, 0, 0); return toDateTimeInput(d.toISOString()); });
  const save = async () => {
    if (!title.trim()) return toast.error("Add a title");
    await createTask({ title, lead_id: leadId || null, type, assignee_id: assignee || null, due_at: new Date(due).toISOString() });
    toast("Task created");
    onClose();
  };
  return (
    <Dialog open onClose={onClose} title="New task" footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={save}>Create</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" className="sm:col-span-2"><Input value={title} onChange={(e) => setTitle(e.target.value)} autoFocus /></Field>
        <Field label="Lead" className="sm:col-span-2">
          <Select value={leadId} onChange={(e) => setLeadId(e.target.value)}>
            <option value="">— none —</option>
            {[...leads].sort((a, b) => a.name.localeCompare(b.name)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </Field>
        <Field label="Type">
          <Select value={type} onChange={(e) => setType(e.target.value as TaskType)}>
            <option value="follow_up">Follow up</option><option value="call_back">Call back</option><option value="visit">Visit / demo</option><option value="other">Other</option>
          </Select>
        </Field>
        <Field label="Due"><Input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        {can.seeAllLeads && (
          <Field label="Assignee" className="sm:col-span-2">
            <Select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              {data.members.filter((m) => m.active).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          </Field>
        )}
      </div>
    </Dialog>
  );
}
