'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

type Preferences = {
  targetRole: string | null;
  targetLocation: string | null;
  experienceYears: number | null;
};

export function PreferencesForm({ preferences }: { preferences: Preferences }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);

    setPending(true);
    setError(null);
    try {
      const response = await fetch('/api/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetRole: fields.get('targetRole'),
          targetLocation: fields.get('targetLocation'),
          experienceYears: Number(fields.get('experienceYears')),
        }),
      });
      if (response.ok) {
        router.push('/jobs');
        return;
      }
      if (response.status === 400) {
        setError('Use a role and city with 2–80 characters and enter a whole number from 0 to 40.');
      } else if (response.status === 409) {
        setError('Complete a scan that finds at least one skill before saving preferences.');
      } else {
        setError('Unable to save preferences. Try again.');
      }
    } catch {
      setError('Unable to save preferences. Try again.');
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="grid justify-items-start gap-4 [&_label]:grid [&_label]:w-full [&_label]:gap-1.5 [&_label]:font-[650]
      [&_label_span]:text-quiet [&_label_span]:text-[0.85rem] [&_label_span]:font-normal [&_input]:box-border
      [&_input]:w-full [&_input]:min-h-10.5 [&_input]:p-[8px_11px] [&_input]:border [&_input]:border-solid
      [&_input]:border-border [&_input]:rounded-[9px] [&_input]:text-foreground [&_input]:bg-background
      [&_input]:[font:inherit] [&_input]:font-normal [&_input:focus-visible]:[outline:2px_solid_var(--primary)]
      [&_input:focus-visible]:outline-offset-[1px]">
      <label>
        Target role
        <input name="targetRole" placeholder="Software engineer" minLength={2} maxLength={80}
          defaultValue={preferences.targetRole ?? ''} required />
      </label>
      <label>
        Target location
        <input name="targetLocation" placeholder="Bengaluru, India" minLength={2} maxLength={80}
          defaultValue={preferences.targetLocation ?? ''} required />
      </label>
      <label>
        Years of experience
        <input name="experienceYears" type="number" min={0} max={40} step={1}
          defaultValue={preferences.experienceYears ?? ''} required aria-describedby="experience-help" />
        <span id="experience-help">Enter 0 if you have no relevant work experience yet.</span>
      </label>
      {error && <p className="text-[#a12020]" role="alert">{error}</p>}
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? 'Saving…' : 'Save and find jobs'}
      </Button>
    </form>
  );
}
