import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListReminders,
  getListRemindersQueryKey,
  useCreateReminder,
  useDeleteReminder,
  useMarkReminderTaken,
  useMarkReminderMissed,
} from "@workspace/api-client-react";
import {
  Bell, Plus, CheckCircle, XCircle, Trash2, Clock, Sparkles, ChevronDown, ChevronUp, X,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";

const FREQ_OPTS = [
  { value: "once_daily", label: "Once daily" },
  { value: "twice_daily", label: "Twice daily" },
  { value: "three_times_daily", label: "Three times daily" },
  { value: "weekly", label: "Weekly" },
  { value: "as_needed", label: "As needed" },
] as const;

const FREQ_LABEL: Record<string, string> = Object.fromEntries(FREQ_OPTS.map(o => [o.value, o.label]));

const STATUS_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  active: { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/20" },
  taken: { bg: "bg-green-500/10", text: "text-green-400", border: "border-green-500/20" },
  missed: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/20" },
  paused: { bg: "bg-yellow-500/10", text: "text-yellow-400", border: "border-yellow-500/20" },
};

type FormData = {
  medicationName: string;
  dosage: string;
  frequency: "once_daily" | "twice_daily" | "three_times_daily" | "weekly" | "as_needed";
  time1: string;
  time2: string;
  time3: string;
  instructions: string;
};

function AddReminderModal({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const createReminder = useCreateReminder();
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>({
    defaultValues: { frequency: "once_daily", time1: "08:00", time2: "20:00", time3: "14:00" },
  });
  const freq = watch("frequency");

  const onSubmit = (data: FormData) => {
    const times = [data.time1];
    if (freq === "twice_daily") times.push(data.time2);
    if (freq === "three_times_daily") { times.push(data.time2); times.push(data.time3); }

    createReminder.mutate(
      {
        data: {
          medicationName: data.medicationName,
          dosage: data.dosage,
          frequency: data.frequency,
          scheduledTimes: times,
          instructions: data.instructions || undefined,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });
          toast({ title: "Reminder added", description: `${data.medicationName} scheduled successfully.` });
          onClose();
        },
        onError: () => toast({ title: "Failed to add reminder", variant: "destructive" }),
      }
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative glass-strong rounded-2xl p-6 w-full max-w-md z-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-foreground">Add Medication Reminder</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-muted-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Medication Name</label>
            <input
              data-testid="input-medication-name"
              {...register("medicationName", { required: true })}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus:border-purple-500/50 transition-colors"
              placeholder="e.g. Metformin"
            />
            {errors.medicationName && <p className="text-xs text-red-400 mt-1">Required</p>}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Dosage</label>
            <input
              data-testid="input-dosage"
              {...register("dosage", { required: true })}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus:border-purple-500/50 transition-colors"
              placeholder="e.g. 500mg"
            />
            {errors.dosage && <p className="text-xs text-red-400 mt-1">Required</p>}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Frequency</label>
            <select
              data-testid="select-frequency"
              {...register("frequency")}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground outline-none focus:border-purple-500/50 transition-colors"
            >
              {FREQ_OPTS.map(o => <option key={o.value} value={o.value} className="bg-[#0d1117]">{o.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1.5 block">Time 1</label>
              <input type="time" {...register("time1")}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-2 py-2.5 text-sm text-foreground outline-none focus:border-purple-500/50" />
            </div>
            {(freq === "twice_daily" || freq === "three_times_daily") && (
              <div>
                <label className="text-xs text-muted-foreground mb-1.5 block">Time 2</label>
                <input type="time" {...register("time2")}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-2 py-2.5 text-sm text-foreground outline-none focus:border-purple-500/50" />
              </div>
            )}
            {freq === "three_times_daily" && (
              <div>
                <label className="text-xs text-muted-foreground mb-1.5 block">Time 3</label>
                <input type="time" {...register("time3")}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-2 py-2.5 text-sm text-foreground outline-none focus:border-purple-500/50" />
              </div>
            )}
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1.5 block">Instructions (optional)</label>
            <textarea
              data-testid="input-instructions"
              {...register("instructions")}
              rows={2}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus:border-purple-500/50 resize-none transition-colors"
              placeholder="e.g. Take with food"
            />
          </div>
          <button
            type="submit"
            data-testid="button-submit-reminder"
            disabled={createReminder.isPending}
            className="w-full gradient-purple-blue text-white text-sm font-medium py-2.5 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {createReminder.isPending ? "Adding..." : "Add Reminder"}
          </button>
        </form>
      </div>
    </div>
  );
}

function ReminderCard({ reminder }: { reminder: ReturnType<typeof useListReminders>["data"] extends Array<infer T> ? T : never }) {
  const [expanded, setExpanded] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const markTaken = useMarkReminderTaken();
  const markMissed = useMarkReminderMissed();
  const deleteReminder = useDeleteReminder();

  const invalidate = () => queryClient.invalidateQueries({ queryKey: getListRemindersQueryKey() });

  const handleTaken = () => {
    markTaken.mutate({ id: reminder.id }, {
      onSuccess: () => { invalidate(); toast({ title: "Marked as taken" }); },
    });
  };
  const handleMissed = () => {
    markMissed.mutate({ id: reminder.id }, {
      onSuccess: () => { invalidate(); toast({ title: "Marked as missed" }); },
    });
  };
  const handleDelete = () => {
    deleteReminder.mutate({ id: reminder.id }, {
      onSuccess: () => { invalidate(); toast({ title: "Reminder deleted" }); },
    });
  };

  const s = STATUS_STYLES[reminder.status] ?? STATUS_STYLES.active;

  return (
    <div data-testid={`card-reminder-${reminder.id}`}
      className="glass rounded-2xl p-4 border border-white/5 hover:border-white/10 transition-all duration-200">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl gradient-purple-blue flex items-center justify-center flex-shrink-0">
          <Bell className="w-4.5 h-4.5 text-white" style={{ width: '18px', height: '18px' }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">{reminder.medicationName}</h3>
              <p className="text-xs text-muted-foreground">{reminder.dosage} · {FREQ_LABEL[reminder.frequency]}</p>
            </div>
            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border capitalize flex-shrink-0 ${s.bg} ${s.text} ${s.border}`}>
              {reminder.status}
            </span>
          </div>

          <div className="flex items-center gap-3 mt-2">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              {(reminder.scheduledTimes as string[]).join(", ")}
            </div>
            <span className="text-xs text-green-400">{reminder.takenCount} taken</span>
            {reminder.missedCount > 0 && <span className="text-xs text-red-400">{reminder.missedCount} missed</span>}
          </div>
        </div>
      </div>

      {/* AI Suggestion */}
      {reminder.aiSuggestion && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-3 w-full flex items-center gap-2 text-left"
        >
          <Sparkles className="w-3.5 h-3.5 text-purple-400 flex-shrink-0" />
          <span className="text-xs text-purple-400 flex-1">AI Tip</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5 text-purple-400" /> : <ChevronDown className="w-3.5 h-3.5 text-purple-400" />}
        </button>
      )}
      {expanded && reminder.aiSuggestion && (
        <p className="mt-2 text-xs text-muted-foreground leading-relaxed pl-5 border-l border-purple-500/30">
          {reminder.aiSuggestion}
        </p>
      )}

      {/* Actions */}
      <div className="mt-3 flex items-center gap-2 pt-3 border-t border-white/5">
        <button
          data-testid={`button-taken-${reminder.id}`}
          onClick={handleTaken}
          disabled={markTaken.isPending || reminder.status === "taken"}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20 transition-colors disabled:opacity-40"
        >
          <CheckCircle className="w-3.5 h-3.5" />
          Taken
        </button>
        <button
          data-testid={`button-missed-${reminder.id}`}
          onClick={handleMissed}
          disabled={markMissed.isPending || reminder.status === "missed"}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-colors disabled:opacity-40"
        >
          <XCircle className="w-3.5 h-3.5" />
          Missed
        </button>
        <button
          data-testid={`button-delete-${reminder.id}`}
          onClick={handleDelete}
          disabled={deleteReminder.isPending}
          className="p-2 rounded-xl text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

export default function Reminders() {
  const [showAdd, setShowAdd] = useState(false);
  const { data: reminders, isLoading } = useListReminders();

  const active = reminders?.filter(r => r.status === "active") ?? [];
  const taken = reminders?.filter(r => r.status === "taken") ?? [];
  const missed = reminders?.filter(r => r.status === "missed") ?? [];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {showAdd && <AddReminderModal onClose={() => setShowAdd(false)} />}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Medication Reminders</h1>
          <p className="text-sm text-muted-foreground mt-0.5">AI-powered scheduling and adherence tracking</p>
        </div>
        <button
          data-testid="button-add-reminder"
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-purple-blue text-white text-sm font-medium hover:opacity-90 transition-opacity glow-purple"
        >
          <Plus className="w-4 h-4" />
          Add Reminder
        </button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Active", count: active.length, color: "text-blue-400" },
          { label: "Taken", count: taken.length, color: "text-green-400" },
          { label: "Missed", count: missed.length, color: "text-red-400" },
        ].map(s => (
          <div key={s.label} className="glass rounded-xl p-3 text-center">
            <div className={`text-2xl font-bold ${s.color}`}>{s.count}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Reminders */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="h-36 bg-white/5 rounded-2xl animate-pulse" />)}
        </div>
      ) : !reminders || reminders.length === 0 ? (
        <div className="glass rounded-2xl p-12 text-center">
          <div className="w-16 h-16 rounded-2xl gradient-purple-blue flex items-center justify-center mx-auto mb-4 glow-purple">
            <Bell className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-lg font-semibold text-foreground mb-2">No Reminders Yet</h2>
          <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
            Add your first medication reminder and let AI help you stay on schedule.
          </p>
          <button
            data-testid="button-add-first-reminder"
            onClick={() => setShowAdd(true)}
            className="gradient-purple-blue text-white text-sm font-medium px-6 py-2.5 rounded-xl hover:opacity-90 transition-opacity"
          >
            Add First Reminder
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reminders.map(r => <ReminderCard key={r.id} reminder={r} />)}
        </div>
      )}
    </div>
  );
}
