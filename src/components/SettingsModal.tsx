import { useRef, useState } from 'react';
import {
  BellRing,
  Check,
  Cloud,
  Copy,
  Download,
  LogIn,
  LogOut,
  Plus,
  Send,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import type {
  Category,
  CategoryColor,
  FirebaseConfigInput,
  HouseholdSettings,
} from '../types';
import type { SyncStatus } from '../store/useAppStore';
import { sanitizeNtfyTopic, sendTestNtfyNotification } from '../lib/ntfy';

export type SettingsTab = 'general' | 'categories' | 'notifications' | 'cloud';

interface SettingsModalProps {
  open: boolean;
  initialTab: SettingsTab;
  settings: HouseholdSettings;
  firebaseConfig: FirebaseConfigInput | null;
  isEnvFirebase: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  authUser: FirebaseUser | null;
  hasSampleTasks: boolean;
  onClose: () => void;
  onUpdateSettings: (updater: (prev: HouseholdSettings) => HouseholdSettings) => void;
  onAddCategory: (cat: Omit<Category, 'id'>) => void;
  onDeleteCategory: (catId: string) => void;
  onClearSamples: () => void;
  onConnectFirebase: (cfg: FirebaseConfigInput) => void;
  onDisconnectFirebase: () => void;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onPushLocalToCloud: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (json: string) => void;
}

const COLOR_OPTIONS: { id: CategoryColor; label: string; dot: string }[] = [
  { id: 'terracotta', label: 'Terracotta', dot: 'bg-[#C8643B]' },
  { id: 'sage', label: 'Sage', dot: 'bg-[#4F7A5B]' },
  { id: 'amber', label: 'Amber', dot: 'bg-[#C48B28]' },
  { id: 'slate', label: 'Slate', dot: 'bg-[#526D82]' },
  { id: 'plum', label: 'Plum', dot: 'bg-[#8A5A7D]' },
  { id: 'teal', label: 'Teal', dot: 'bg-[#3D7E80]' },
  { id: 'rose', label: 'Rose', dot: 'bg-[#B85C6E]' },
  { id: 'stone', label: 'Stone', dot: 'bg-[#7D756B]' },
];

function generateRandomTopic(): string {
  const words = ['cedar', 'olive', 'linen', 'amber', 'maple', 'river', 'pebble', 'willow'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(1000 + Math.random() * 9000);
  return `our2027-${word}-${num}`;
}

export function SettingsModal({
  open,
  initialTab,
  settings,
  firebaseConfig,
  isEnvFirebase,
  syncStatus,
  syncError,
  authUser,
  hasSampleTasks,
  onClose,
  onUpdateSettings,
  onAddCategory,
  onDeleteCategory,
  onClearSamples,
  onConnectFirebase,
  onDisconnectFirebase,
  onGoogleSignIn,
  onSignOut,
  onPushLocalToCloud,
  onExportBackup,
  onImportBackup,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [newCatName, setNewCatName] = useState('');
  const [newCatEmoji, setNewCatEmoji] = useState('📌');
  const [newCatColor, setNewCatColor] = useState<CategoryColor>('terracotta');
  const [newCatKeywords, setNewCatKeywords] = useState('');

  const [testPingStatus, setTestPingStatus] = useState<string | null>(null);
  const [sendingPing, setSendingPing] = useState(false);

  const [fbForm, setFbForm] = useState<FirebaseConfigInput>(
    firebaseConfig || {
      apiKey: '',
      authDomain: '',
      projectId: '',
      storageBucket: '',
      messagingSenderId: '',
      appId: '',
      householdId: 'our-2027',
    }
  );
  const [snippetInput, setSnippetInput] = useState('');
  const [copiedRules, setCopiedRules] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'general', label: 'People', icon: <User className="h-3.5 w-3.5" /> },
    { id: 'categories', label: 'Categories', icon: <Tag className="h-3.5 w-3.5" /> },
    { id: 'notifications', label: 'Phone Pings', icon: <BellRing className="h-3.5 w-3.5" /> },
    { id: 'cloud', label: 'Firebase Sync', icon: <Cloud className="h-3.5 w-3.5" /> },
  ];

  const handleAddCat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    const keywords = newCatKeywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    onAddCategory({
      name: newCatName.trim(),
      emoji: newCatEmoji.trim() || '📌',
      color: newCatColor,
      keywords,
    });
    setNewCatName('');
    setNewCatKeywords('');
  };

  const handleTestPing = async () => {
    setSendingPing(true);
    setTestPingStatus(null);
    const res = await sendTestNtfyNotification(settings.ntfy, settings.appTitle);
    setSendingPing(false);
    setTestPingStatus(
      res.ok
        ? 'Sent! Check the ntfy app on your phone.'
        : `Could not send: ${res.error || 'Unknown error'}`
    );
  };

  const parseFirebaseSnippet = () => {
    const extract = (key: string) => {
      const m = snippetInput.match(new RegExp(`${key}\\s*[:=]\\s*["'\`]([^"'\`]+)["'\`]`));
      return m ? m[1].trim() : '';
    };
    const apiKey = extract('apiKey');
    const projectId = extract('projectId');
    if (!apiKey && !projectId) return;
    setFbForm((prev) => ({
      apiKey: apiKey || prev.apiKey,
      authDomain: extract('authDomain') || (projectId ? `${projectId}.firebaseapp.com` : prev.authDomain),
      projectId: projectId || prev.projectId,
      storageBucket:
        extract('storageBucket') || (projectId ? `${projectId}.firebasestorage.app` : prev.storageBucket),
      messagingSenderId: extract('messagingSenderId') || prev.messagingSenderId,
      appId: extract('appId') || prev.appId,
      householdId: prev.householdId || 'our-2027',
    }));
    setSnippetInput('');
  };

  const meEmail = settings.profiles.me.email || 'you@gmail.com';
  const partnerEmail = settings.profiles.partner.email || 'jasmine@gmail.com';
  const rulesSnippet = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /households/{householdId}/{document=**} {
      allow read, write: if request.auth != null && (
        request.auth.token.email == "${meEmail}" ||
        request.auth.token.email == "${partnerEmail}"
      );
    }
  }
}`;

  const learnedEntries = Object.entries(settings.learnedKeywords);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#1E1C1A]/35 backdrop-blur-[2px] dark:bg-black/60"
      />

      <div className="paper-card animate-fade-up relative z-10 flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#EAE4DA] px-6 py-4 dark:border-[#2E2A26]">
          <div>
            <h2 className="font-editorial text-2xl text-[#1E1C1A] dark:text-[#F2EFE9]">
              Workspace Setup
            </h2>
            <p className="text-xs text-[#8B847A]">
              Customize names, auto-sort categories, phone pings, and Firebase sync
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-[#7D766C] hover:bg-[#EFEAE0] dark:hover:bg-[#2C2824]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-[#EFEAE0] bg-[#FAF8F4] px-6 py-2 dark:border-[#2C2824] dark:bg-[#191715]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-white text-[#1E1C1A] shadow-xs ring-1 ring-[#E6DFD4] dark:bg-[#2A2723] dark:text-[#F2EFE9] dark:ring-[#3A352F]'
                  : 'text-[#706960] hover:text-[#1E1C1A] dark:text-[#9A9389] dark:hover:text-white'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === 'general' && (
            <div className="space-y-6">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6E685F] uppercase">
                  List Title
                </label>
                <input
                  type="text"
                  value={settings.appTitle}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({ ...prev, appTitle: e.target.value }))
                  }
                  className="w-full rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3.5 py-2 text-sm text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#181614] dark:text-[#F2EFE9]"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4]/70 p-4 dark:border-[#2E2A26] dark:bg-[#1A1816]">
                  <p className="mb-3 text-xs font-semibold text-[#4F7A5B] uppercase">Person 1 (You)</p>
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={settings.profiles.me.name}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          profiles: {
                            ...prev.profiles,
                            me: { ...prev.profiles.me, name: e.target.value },
                          },
                        }))
                      }
                      placeholder="Your name"
                      className="w-full rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-sm text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#F2EFE9]"
                    />
                    <input
                      type="email"
                      value={settings.profiles.me.email}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          profiles: {
                            ...prev.profiles,
                            me: { ...prev.profiles.me, email: e.target.value },
                          },
                        }))
                      }
                      placeholder="Google email (for Firebase)"
                      className="w-full rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-xs text-[#5C564E] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#C5BEB4]"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4]/70 p-4 dark:border-[#2E2A26] dark:bg-[#1A1816]">
                  <p className="mb-3 text-xs font-semibold text-[#8A5A7D] uppercase">Person 2</p>
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={settings.profiles.partner.name}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          profiles: {
                            ...prev.profiles,
                            partner: { ...prev.profiles.partner, name: e.target.value },
                          },
                        }))
                      }
                      placeholder="Partner name"
                      className="w-full rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-sm text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#F2EFE9]"
                    />
                    <input
                      type="email"
                      value={settings.profiles.partner.email}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          profiles: {
                            ...prev.profiles,
                            partner: { ...prev.profiles.partner, email: e.target.value },
                          },
                        }))
                      }
                      placeholder="Google email (for Firebase)"
                      className="w-full rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-xs text-[#5C564E] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#C5BEB4]"
                    />
                  </div>
                </div>
              </div>

              {/* Theme */}
              <div>
                <label className="mb-2 block text-xs font-semibold text-[#6E685F] uppercase">
                  Appearance
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['system', 'light', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onUpdateSettings((prev) => ({ ...prev, theme: mode }))}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition ${
                        settings.theme === mode
                          ? 'border-[#C8643B] bg-[#C8643B]/10 text-[#9F4724] dark:bg-[#C8643B]/20 dark:text-[#F1A382]'
                          : 'border-[#E5DDD1] bg-[#FAF8F4] text-[#5C564E] dark:border-[#322E29] dark:bg-[#1D1B18] dark:text-[#BDB6AC]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Backup & Sample data */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEAE0] pt-4 dark:border-[#2C2824]">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#524C44] hover:border-[#CFC4B4] dark:border-[#35312C] dark:bg-[#262320] dark:text-[#D1CBC1]"
                  >
                    <Download className="h-3.5 w-3.5" /> Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3 py-1.5 text-xs font-semibold text-[#524C44] hover:border-[#CFC4B4] dark:border-[#35312C] dark:bg-[#262320] dark:text-[#D1CBC1]"
                  >
                    <Upload className="h-3.5 w-3.5" /> Import JSON
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === 'string') onImportBackup(reader.result);
                      };
                      reader.readAsText(file);
                    }}
                  />
                </div>

                {hasSampleTasks && (
                  <button
                    type="button"
                    onClick={onClearSamples}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-[#B83B3B] hover:bg-[#B83B3B]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Clear sample items
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="space-y-5">
              <form
                onSubmit={handleAddCat}
                className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] p-4 dark:border-[#2E2A26] dark:bg-[#191715]"
              >
                <p className="mb-3 text-xs font-semibold text-[#6E685F] uppercase">
                  Add a custom category
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-6">
                  <input
                    type="text"
                    value={newCatEmoji}
                    onChange={(e) => setNewCatEmoji(e.target.value)}
                    maxLength={4}
                    className="rounded-xl border border-[#E5DDD1] bg-white px-3 py-2 text-center text-base sm:col-span-1 dark:border-[#35312C] dark:bg-[#23201D]"
                    aria-label="Category emoji"
                  />
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Category name (e.g. Pets & Milo)"
                    className="rounded-xl border border-[#E5DDD1] bg-white px-3 py-2 text-sm sm:col-span-3 dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#F2EFE9]"
                  />
                  <select
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value as CategoryColor)}
                    className="rounded-xl border border-[#E5DDD1] bg-white px-2.5 py-2 text-xs font-medium sm:col-span-2 dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#F2EFE9]"
                  >
                    {COLOR_OPTIONS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={newCatKeywords}
                    onChange={(e) => setNewCatKeywords(e.target.value)}
                    placeholder="Auto-sort trigger words, comma separated (e.g. vet, kibble, groomer)"
                    className="flex-1 rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-xs dark:border-[#35312C] dark:bg-[#23201D] dark:text-[#F2EFE9]"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-xl bg-[#C8643B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B4552E]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {settings.categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#EAE4DA] px-4 py-2.5 dark:border-[#2E2A26]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1E1C1A] dark:text-[#F2EFE9]">
                        <span className="mr-2">{cat.emoji}</span>
                        {cat.name}
                      </p>
                      <p className="truncate text-[11px] text-[#8E877D]">
                        {cat.keywords.length > 0
                          ? `Triggers: ${cat.keywords.slice(0, 8).join(', ')}${cat.keywords.length > 8 ? '…' : ''}`
                          : 'Fallback category'}
                      </p>
                    </div>
                    {cat.id !== 'general' && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        className="rounded-lg p-1.5 text-[#9A9389] hover:bg-[#B83B3B]/10 hover:text-[#B83B3B]"
                        title="Delete category"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {learnedEntries.length > 0 && (
                <div className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] p-4 dark:border-[#2E2A26] dark:bg-[#191715]">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E685F] uppercase">
                      <Sparkles className="h-3.5 w-3.5 text-[#C8643B]" />
                      Learned Auto-Sort Words ({learnedEntries.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings((prev) => ({ ...prev, learnedKeywords: {} }))
                      }
                      className="text-xs font-medium text-[#9A9389] hover:text-[#B83B3B]"
                    >
                      Reset learned
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {learnedEntries.slice(0, 20).map(([word, catId]) => {
                      const cat = settings.categories.find((c) => c.id === catId);
                      return (
                        <span
                          key={word}
                          className="rounded-full bg-white px-2.5 py-0.5 text-[11px] text-[#5C564E] ring-1 ring-[#E6DFD4] dark:bg-[#24211E] dark:text-[#C5BEB4] dark:ring-[#35312C]"
                        >
                          “{word}” → {cat?.emoji} {cat?.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-[#C8643B]/25 bg-[#C8643B]/6 p-4 text-xs leading-relaxed text-[#5C493E] dark:bg-[#C8643B]/12 dark:text-[#E2C8BC]">
                <p className="font-semibold text-[#9F4724] dark:text-[#F1A382]">
                  Free instant phone pings with ntfy.sh (works on GitHub Pages!)
                </p>
                <ol className="mt-2 list-decimal space-y-1 pl-4">
                  <li>
                    Install the free <strong>ntfy</strong> app on both your phone and{' '}
                    {settings.profiles.partner.name}’s phone (iOS App Store or Google Play).
                  </li>
                  <li>Pick a secret, hard-to-guess topic name below and subscribe to it in the ntfy app.</li>
                  <li>Enable pings and hit <strong>Send Test Ping</strong> — done!</li>
                </ol>
              </div>

              <label className="flex items-center justify-between rounded-2xl border border-[#EAE4DA] px-4 py-3 dark:border-[#2E2A26]">
                <div>
                  <p className="text-sm font-semibold text-[#1E1C1A] dark:text-[#F2EFE9]">
                    Enable phone notifications
                  </p>
                  <p className="text-xs text-[#8E877D]">
                    Sends a quiet push via ntfy.sh when you or {settings.profiles.partner.name} update the list
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.ntfy.enabled}
                  onChange={(e) =>
                    onUpdateSettings((prev) => ({
                      ...prev,
                      ntfy: { ...prev.ntfy, enabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-[#C8643B]"
                />
              </label>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#6E685F] uppercase">
                  Private Topic Name
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={settings.ntfy.topic}
                    onChange={(e) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        ntfy: { ...prev.ntfy, topic: sanitizeNtfyTopic(e.target.value) },
                      }))
                    }
                    placeholder="e.g. our2027-cedar-8419"
                    className="flex-1 rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3.5 py-2 font-mono text-sm text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#181614] dark:text-[#F2EFE9]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        ntfy: { ...prev.ntfy, topic: generateRandomTopic(), enabled: true },
                      }))
                    }
                    className="rounded-xl border border-[#E5DDD1] bg-white px-3 py-2 text-xs font-semibold text-[#524C44] hover:border-[#C8643B] dark:border-[#35312C] dark:bg-[#24211E] dark:text-[#D1CBC1]"
                  >
                    Generate
                  </button>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-[#EAE4DA] p-4 dark:border-[#2E2A26]">
                <p className="mb-1 text-xs font-semibold text-[#6E685F] uppercase">
                  Notify when…
                </p>
                {[
                  { key: 'notifyOnAdd' as const, label: 'Either of us adds a new task' },
                  { key: 'notifyOnAssign' as const, label: 'A task is assigned to the other person' },
                  { key: 'notifyOnNudge' as const, label: 'Someone taps “Send gentle nudge”' },
                  { key: 'notifyOnComplete' as const, label: 'A task is ticked off as done' },
                ].map((opt) => (
                  <label key={opt.key} className="flex items-center gap-2.5 text-sm text-[#3D3832] dark:text-[#DFD9D0]">
                    <input
                      type="checkbox"
                      checked={settings.ntfy[opt.key]}
                      onChange={(e) =>
                        onUpdateSettings((prev) => ({
                          ...prev,
                          ntfy: { ...prev.ntfy, [opt.key]: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#C8643B]"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={!settings.ntfy.topic || sendingPing}
                  onClick={handleTestPing}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C8643B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#B4552E] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sendingPing ? 'Sending…' : 'Send Test Ping'}
                </button>
                {testPingStatus && (
                  <p className="text-xs text-[#6E685F] dark:text-[#B3ACA2]">{testPingStatus}</p>
                )}
              </div>
            </div>
          )}

          {tab === 'cloud' && (
            <div className="space-y-5">
              {/* Status banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] p-4 dark:border-[#2E2A26] dark:bg-[#191715]">
                <div>
                  <p className="text-sm font-semibold text-[#1E1C1A] dark:text-[#F2EFE9]">
                    {syncStatus === 'synced'
                      ? 'Connected & syncing live'
                      : syncStatus === 'signed-out'
                        ? 'Firebase configured — sign in to sync'
                        : syncStatus === 'error'
                          ? 'Sync error'
                          : 'Currently in Local Mode'}
                  </p>
                  <p className="text-xs text-[#7D766C]">
                    {authUser
                      ? `Signed in as ${authUser.email}`
                      : syncError || 'Everything works locally right now. Connect Firebase for live 2-device sync.'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {syncStatus === 'signed-out' && (
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8643B] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#B4552E]"
                    >
                      <LogIn className="h-3.5 w-3.5" /> Sign in with Google
                    </button>
                  )}
                  {authUser && (
                    <>
                      <button
                        type="button"
                        onClick={onPushLocalToCloud}
                        className="rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-xs font-semibold text-[#524C44] hover:border-[#C8643B] dark:border-[#35312C] dark:bg-[#24211E] dark:text-[#D1CBC1]"
                      >
                        Upload local list
                      </button>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#E5DDD1] bg-white px-3 py-1.5 text-xs font-semibold text-[#7D766C] hover:text-[#B83B3B] dark:border-[#35312C] dark:bg-[#24211E]"
                      >
                        <LogOut className="h-3.5 w-3.5" /> Sign out
                      </button>
                    </>
                  )}
                </div>
              </div>

              {!isEnvFirebase && (
                <div className="space-y-3 rounded-2xl border border-[#EAE4DA] p-4 dark:border-[#2E2A26]">
                  <p className="text-xs font-semibold text-[#6E685F] uppercase">
                    Quick-paste from Firebase Console
                  </p>
                  <div className="flex gap-2">
                    <textarea
                      rows={2}
                      value={snippetInput}
                      onChange={(e) => setSnippetInput(e.target.value)}
                      placeholder='Paste your const firebaseConfig = { apiKey: "...", projectId: "..." } snippet here to auto-fill'
                      className="flex-1 rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3 py-2 font-mono text-xs text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#181614] dark:text-[#F2EFE9]"
                    />
                    <button
                      type="button"
                      onClick={parseFirebaseSnippet}
                      className="self-start rounded-xl border border-[#E5DDD1] bg-white px-3 py-2 text-xs font-semibold text-[#524C44] hover:border-[#C8643B] dark:border-[#35312C] dark:bg-[#24211E] dark:text-[#D1CBC1]"
                    >
                      Auto-fill
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        ['projectId', 'Project ID'],
                        ['apiKey', 'API Key'],
                        ['authDomain', 'Auth Domain'],
                        ['appId', 'App ID'],
                        ['householdId', 'Shared Household ID (both devices match)'],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field} className={field === 'householdId' ? 'sm:col-span-2' : ''}>
                        <label className="mb-1 block text-[11px] font-medium text-[#7D766C]">
                          {label}
                        </label>
                        <input
                          type="text"
                          value={fbForm[field]}
                          onChange={(e) =>
                            setFbForm((prev) => ({ ...prev, [field]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#E5DDD1] bg-[#FAF8F4] px-3 py-1.5 font-mono text-xs text-[#1E1C1A] focus:border-[#C8643B] focus:outline-none dark:border-[#35312C] dark:bg-[#181614] dark:text-[#F2EFE9]"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={!fbForm.apiKey.trim() || !fbForm.projectId.trim()}
                      onClick={() => onConnectFirebase(fbForm)}
                      className="rounded-xl bg-[#C8643B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B4552E] disabled:opacity-50"
                    >
                      Save & Connect Firebase
                    </button>
                    {firebaseConfig && (
                      <button
                        type="button"
                        onClick={onDisconnectFirebase}
                        className="rounded-xl px-3 py-2 text-xs font-medium text-[#8E877D] hover:text-[#B83B3B]"
                      >
                        Disconnect (Local Mode)
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Ready-to-copy Firestore security rules */}
              <div className="rounded-2xl border border-[#EAE4DA] bg-[#FAF8F4] p-4 dark:border-[#2E2A26] dark:bg-[#191715]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#6E685F] uppercase">
                    Private Firestore Rules (only your 2 emails)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(rulesSnippet);
                      setCopiedRules(true);
                      window.setTimeout(() => setCopiedRules(false), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8643B] hover:underline"
                  >
                    {copiedRules ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedRules ? 'Copied' : 'Copy rules'}
                  </button>
                </div>
                <pre className="overflow-x-auto rounded-xl bg-[#1E1C1A] p-3 font-mono text-[11px] leading-relaxed text-[#E7E1D7]">
                  {rulesSnippet}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
