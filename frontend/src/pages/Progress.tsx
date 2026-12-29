import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import Modal from '../components/Modal';
import { progressLogAPI } from '../lib/api';
import { fitnessProfileService, type FitnessProfile } from '../services/fitnessProfileService';
import { TrendingUp, Scale, Heart, Target, Plus, Loader2 } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface BackendProgressLog {
  _id: string;
  date?: string;
  weight?: number;
  bodyFat?: number;
  notes?: string;
}

interface ProgressLogEntry {
  id: string;
  weight?: number;
  bodyFat?: number;
  notes?: string;
  date: string;
}

const normalizeProgressLog = (log: BackendProgressLog): ProgressLogEntry => ({
  id: log._id,
  weight: typeof log.weight === 'number' && Number.isFinite(log.weight) ? log.weight : undefined,
  bodyFat: typeof log.bodyFat === 'number' && Number.isFinite(log.bodyFat) ? log.bodyFat : undefined,
  notes: log.notes,
  date: log.date || new Date().toISOString(),
});

const sortNewestFirst = (logs: ProgressLogEntry[]) =>
  [...logs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

const deriveTargetWeight = (profile: FitnessProfile | null): number | null => {
  if (!profile) {
    return null;
  }

  if (profile.fitnessGoal === 'maintenance' || profile.fitnessGoal === 'general-fitness') {
    return Number.isFinite(profile.weight) && profile.weight > 0 ? Math.round(profile.weight * 10) / 10 : null;
  }

  if (!Number.isFinite(profile.height) || profile.height <= 0) {
    return null;
  }

  const heightMeters = profile.height / 100;
  const targetBmiByGoal: Record<string, number> = {
    'weight-loss': 22,
    'muscle-gain': 24,
    endurance: 21.5,
  };
  const targetBmi = targetBmiByGoal[profile.fitnessGoal];
  if (!targetBmi) {
    return null;
  }

  return Math.round(targetBmi * heightMeters * heightMeters * 10) / 10;
};

export default function Progress() {
  const { user } = useAuth();
  const [progressLogs, setProgressLogs] = useState<ProgressLogEntry[]>([]);
  const [profile, setProfile] = useState<FitnessProfile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newLog, setNewLog] = useState({
    weight: '',
    bodyFat: '',
    notes: '',
  });

  useEffect(() => {
    if (!user) {
      setProgressLogs([]);
      setProfile(null);
      return;
    }

    let cancelled = false;
    const loadData = async () => {
      setIsLoading(true);
      setErrorMessage(null);

      const [logsResult, profileResult] = await Promise.allSettled([
        progressLogAPI.getAll(),
        fitnessProfileService.getMyProfile(),
      ]);

      if (cancelled) {
        return;
      }

      if (logsResult.status === 'fulfilled') {
        const rawLogs = logsResult.value as BackendProgressLog[];
        setProgressLogs(sortNewestFirst(Array.isArray(rawLogs) ? rawLogs.map(normalizeProgressLog) : []));
      } else {
        setErrorMessage(
          logsResult.reason instanceof Error ? logsResult.reason.message : 'Failed to load progress logs.'
        );
      }

      if (profileResult.status === 'fulfilled') {
        setProfile(profileResult.value);
      }

      setIsLoading(false);
    };

    loadData();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const latestWeightLog = progressLogs.find((log) => log.weight !== undefined);
  const previousWeightLog = progressLogs.filter((log) => log.weight !== undefined)[1];
  const latestBodyFatLog = progressLogs.find((log) => log.bodyFat !== undefined);
  const previousBodyFatLog = progressLogs.filter((log) => log.bodyFat !== undefined)[1];

  const weightData = useMemo(
    () =>
      [...progressLogs]
        .filter((log): log is ProgressLogEntry & { weight: number } => log.weight !== undefined && log.weight > 0)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
        .map((log) => ({
          date: new Date(log.date).toLocaleDateString(),
          weight: log.weight,
        })),
    [progressLogs]
  );

  const weightChange =
    latestWeightLog?.weight !== undefined && previousWeightLog?.weight !== undefined
      ? latestWeightLog.weight - previousWeightLog.weight
      : null;

  const bodyFatChange =
    latestBodyFatLog?.bodyFat !== undefined && previousBodyFatLog?.bodyFat !== undefined
      ? latestBodyFatLog.bodyFat - previousBodyFatLog.bodyFat
      : null;

  const targetWeight = useMemo(() => deriveTargetWeight(profile), [profile]);
  const startWeight = weightData.length > 0 ? weightData[0].weight : profile?.weight;

  const goalProgress = useMemo(() => {
    const currentWeight = latestWeightLog?.weight;
    if (currentWeight === undefined || targetWeight === null) {
      return null;
    }

    if (Math.abs(currentWeight - targetWeight) < 0.5) {
      return 100;
    }

    if (startWeight !== undefined && Math.abs(startWeight - targetWeight) >= 0.5) {
      const progress = ((startWeight - currentWeight) / (startWeight - targetWeight)) * 100;
      return Math.min(100, Math.max(0, Math.round(progress)));
    }

    return 0;
  }, [latestWeightLog?.weight, startWeight, targetWeight]);

  const stats = [
    {
      icon: Scale,
      label: 'Current Weight',
      value: latestWeightLog?.weight !== undefined ? `${latestWeightLog.weight} kg` : '-- kg',
      change:
        weightChange === null
          ? 'Add another entry to track change'
          : `${weightChange > 0 ? '+' : ''}${weightChange.toFixed(1)} kg since last log`,
      accent: 'from-cyan-500/20 to-blue-500/10',
    },
    {
      icon: Heart,
      label: 'Body Fat',
      value: latestBodyFatLog?.bodyFat !== undefined ? `${latestBodyFatLog.bodyFat}%` : '--%',
      change:
        bodyFatChange === null
          ? 'Track body composition over time'
          : `${bodyFatChange > 0 ? '+' : ''}${bodyFatChange.toFixed(1)}% since last log`,
      accent: 'from-rose-500/20 to-fuchsia-500/10',
    },
    {
      icon: Target,
      label: 'Goal Progress',
      value: goalProgress !== null ? `${goalProgress}%` : '--%',
      change:
        targetWeight !== null
          ? `Derived target: ${targetWeight} kg`
          : 'Complete your profile to calculate target weight',
      accent: 'from-emerald-500/20 to-teal-500/10',
    },
  ];

  const handleAddProgress = async () => {
    if (!user || isSaving) return;

    const weightRaw = newLog.weight.trim();
    const bodyFatRaw = newLog.bodyFat.trim();
    const weight = weightRaw ? Number(weightRaw) : undefined;
    const bodyFat = bodyFatRaw ? Number(bodyFatRaw) : undefined;
    const notes = newLog.notes.trim() || undefined;

    if (
      (weight !== undefined && (!Number.isFinite(weight) || weight <= 0)) ||
      (bodyFat !== undefined && (!Number.isFinite(bodyFat) || bodyFat < 0 || bodyFat > 100))
    ) {
      setErrorMessage('Please enter valid weight and body fat values.');
      return;
    }

    if (weight === undefined && bodyFat === undefined && !notes) {
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const created = (await progressLogAPI.create({
        date: new Date().toISOString(),
        ...(weight !== undefined ? { weight } : {}),
        ...(bodyFat !== undefined ? { bodyFat } : {}),
        ...(notes !== undefined ? { notes } : {}),
      })) as BackendProgressLog;

      setProgressLogs((prev) => sortNewestFirst([normalizeProgressLog(created), ...prev]));
      setNewLog({
        weight: '',
        bodyFat: '',
        notes: '',
      });
      setShowAddModal(false);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save progress log.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">Body Metrics</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-white">Progress Tracking</h1>
          <p className="mt-3 max-w-2xl text-sm text-slate-300">
            Keep your measurements in one place and spot changes faster with a cleaner, higher-contrast progress view.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-500 to-cyan-500 px-5 py-3 font-medium text-white shadow-lg shadow-blue-500/20 transition hover:opacity-95"
        >
          <Plus className="w-5 h-5" />
          <span>Log Progress</span>
        </button>
      </div>

      {errorMessage && (
        <div className="mb-6 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-5 py-4 text-sm text-rose-100">
          {errorMessage}
        </div>
      )}

      <div className="mb-8 grid gap-6 md:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className={`rounded-[1.75rem] border border-white/10 bg-gradient-to-br ${stat.accent} p-6 shadow-xl shadow-slate-950/20 backdrop-blur`}
          >
            <div className="flex items-center gap-4">
              <div className="rounded-2xl border border-white/10 bg-white/10 p-3 text-cyan-100">
                <stat.icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-slate-300">{stat.label}</p>
                <p className="mt-2 text-3xl font-semibold text-white">{stat.value}</p>
                <p className="mt-2 text-sm text-slate-300">{stat.change}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-8 xl:grid-cols-[1.45fr_0.75fr]">
        <div className="rounded-[2rem] border border-white/10 bg-slate-900/80 p-6 shadow-xl shadow-slate-950/30 backdrop-blur">
          <h2 className="mb-6 flex items-center text-xl font-semibold text-white">
            <TrendingUp className="mr-3 h-6 w-6 text-cyan-300" />
            Weight Progress
          </h2>
          {isLoading ? (
            <div className="flex h-80 items-center justify-center gap-3 text-slate-300">
              <Loader2 className="h-5 w-5 animate-spin text-cyan-300" />
              <span>Loading progress history...</span>
            </div>
          ) : weightData.length > 0 ? (
            <div className="h-80 rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis dataKey="date" stroke="#94a3b8" tickLine={false} axisLine={false} />
                  <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid rgba(148,163,184,0.16)',
                      borderRadius: '16px',
                      color: '#e2e8f0',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="#38bdf8"
                    strokeWidth={3}
                    dot={{ fill: '#22d3ee', stroke: '#082f49', strokeWidth: 2, r: 5 }}
                    activeDot={{ r: 7, fill: '#67e8f9' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-80 items-center justify-center rounded-[1.5rem] border border-dashed border-cyan-400/20 bg-white/5 px-6 text-center">
              <div>
                <TrendingUp className="mx-auto h-10 w-10 text-cyan-300/80" />
                <p className="mt-4 text-lg font-medium text-white">No weight data yet</p>
                <p className="mt-2 text-sm text-slate-400">Log your first weigh-in to start seeing trends here.</p>
              </div>
            </div>
          )}
        </div>

        <div className="glass-panel glow-border rounded-[2rem] p-6">
          <h2 className="mb-6 text-xl font-semibold text-white">Recent Measurements</h2>
          <div className="space-y-4">
            {progressLogs.length > 0 ? (
              progressLogs.slice(0, 5).map((log) => (
                <div key={log.id} className="rounded-[1.5rem] border border-white/10 bg-white/5 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="font-medium text-white">{new Date(log.date).toLocaleDateString()}</p>
                    <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.24em] text-slate-400">
                      Entry
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-slate-400">Weight</p>
                      <p className="mt-1 font-semibold text-white">{log.weight ?? '--'} kg</p>
                    </div>
                    <div>
                      <p className="text-sm text-slate-400">Body Fat</p>
                      <p className="mt-1 font-semibold text-white">{log.bodyFat ?? '--'}%</p>
                    </div>
                  </div>
                  {log.notes && <p className="mt-3 text-sm text-slate-300">{log.notes}</p>}
                </div>
              ))
            ) : (
              <div className="rounded-[1.5rem] border border-dashed border-white/10 bg-white/5 p-6 text-center">
                <p className="text-lg font-medium text-white">Nothing logged yet</p>
                <p className="mt-2 text-sm text-slate-400">Recent weigh-ins and body fat entries will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Log Progress"
      >
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Weight (kg)</label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={newLog.weight}
              onChange={(e) => setNewLog({ ...newLog, weight: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter weight"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Body Fat Percentage</label>
            <input
              type="number"
              min="0"
              step="0.1"
              value={newLog.bodyFat}
              onChange={(e) => setNewLog({ ...newLog, bodyFat: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter body fat percentage"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
            <textarea
              value={newLog.notes}
              onChange={(e) => setNewLog({ ...newLog, notes: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              placeholder="Add any notes about your progress"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 text-gray-600 hover:text-gray-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAddProgress}
              disabled={isSaving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Save Progress'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
