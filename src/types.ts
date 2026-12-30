export type PersonId = 'me' | 'partner';
export type Assignee = 'me' | 'partner' | 'both' | 'unassigned';
export type Bucket = 'brain-dump' | 'this-week' | 'upcoming' | 'someday';
export type ViewId = 'all' | 'brain-dump' | 'upcoming' | 'done';
export type GroupBy = 'category' | 'bucket' | 'due' | 'none';
export type CategoryColor =
  | 'terracotta'
  | 'sage'
  | 'amber'
  | 'slate'
  | 'plum'
  | 'teal'
  | 'rose'
  | 'stone';

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  categoryId: string;
  categoryAutoAssigned?: boolean;
  assignee: Assignee;
  dueDate: string | null; // YYYY-MM-DD
  bucket: Bucket;
  starred: boolean;
  completed: boolean;
  completedAt: string | null;
  completedBy: PersonId | null;
  createdAt: string;
  createdBy: PersonId;
  updatedAt: string;
  subtasks: Subtask[];
  link: string;
  budget: string;
}

export interface Category {
  id: string;
  name: string;
  emoji: string;
  color: CategoryColor;
  keywords: string[];
}

export interface ActivityItem {
  id: string;
  type: 'added' | 'completed' | 'reopened' | 'assigned' | 'nudged' | 'updated';
  actor: PersonId;
  taskId: string;
  taskTitle: string;
  detail?: string;
  createdAt: string;
}

export interface NtfyConfig {
  enabled: boolean;
  topic: string;
  serverUrl: string;
  notifyOnAdd: boolean;
  notifyOnAssign: boolean;
  notifyOnComplete: boolean;
  notifyOnNudge: boolean;
}

export interface FirebaseConfigInput {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  householdId: string;
}

export interface PersonProfile {
  name: string;
  email: string;
}

export interface HouseholdSettings {
  appTitle: string;
  profiles: {
    me: PersonProfile;
    partner: PersonProfile;
  };
  categories: Category[];
  learnedKeywords: Record<string, string>;
  ntfy: NtfyConfig;
  theme: 'system' | 'light' | 'dark';
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  tone?: 'neutral' | 'success' | 'accent';
  actionLabel?: string;
  onAction?: () => void;
}
