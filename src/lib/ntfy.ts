import type { NtfyConfig } from '../types';

export interface NtfyPayload {
  title: string;
  message: string;
  tags?: string[];
  priority?: 'min' | 'low' | 'default' | 'high';
}

export function sanitizeNtfyTopic(topic: string): string {
  return topic.trim().replace(/^\/+/, '').replace(/[^a-zA-Z0-9_-]/g, '-');
}

export async function sendNtfyNotification(
  config: NtfyConfig,
  payload: NtfyPayload
): Promise<{ ok: boolean; error?: string }> {
  const topic = sanitizeNtfyTopic(config.topic);
  if (!config.enabled || !topic) {
    return { ok: false, error: 'Notifications are disabled or topic is empty.' };
  }

  const base = (config.serverUrl || 'https://ntfy.sh').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('title', payload.title);
  if (payload.tags && payload.tags.length > 0) {
    params.set('tags', payload.tags.join(','));
  }
  if (payload.priority && payload.priority !== 'default') {
    params.set('priority', payload.priority);
  }
  if (typeof window !== 'undefined' && window.location.href.startsWith('http')) {
    params.set('click', window.location.href);
  }

  const url = `${base}/${encodeURIComponent(topic)}?${params.toString()}`;

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
      },
      body: payload.message,
    });
    if (!res.ok) {
      return { ok: false, error: `Server responded with ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Network error sending notification',
    };
  }
}

export async function sendTestNtfyNotification(
  config: NtfyConfig,
  appTitle: string
): Promise<{ ok: boolean; error?: string }> {
  return sendNtfyNotification(
    { ...config, enabled: true },
    {
      title: `${appTitle} is connected`,
      message: 'You will get a quiet ping here whenever a new task or nudge is shared.',
      tags: ['white_check_mark', 'sparkles'],
      priority: 'default',
    }
  );
}
