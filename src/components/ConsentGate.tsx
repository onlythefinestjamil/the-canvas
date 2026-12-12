import { useState } from 'react';
import { beginLikenessUse, consentFlagOn } from '../lib/consent';

export default function ConsentGate() {
  const enabled = consentFlagOn(import.meta.env.VITE_CANVAS_VOICE_CONSENT);
  const [consented, setConsented] = useState(false);
  const [message, setMessage] = useState('');
  if (!enabled) return null;

  return (
    <fieldset style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '0.7rem' }}>
      <legend style={{ fontSize: '0.72rem', padding: '0 0.3rem' }}>Voice and likeness</legend>
      <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)', marginBottom: '0.5rem' }}>
        This build does not clone a voice or a face. Nothing is uploaded.
      </p>
      <label style={{ display: 'flex', gap: '0.45rem', alignItems: 'flex-start', fontSize: '0.75rem' }}>
        <input
          type="checkbox"
          checked={consented}
          onChange={(event) => setConsented(event.target.checked)}
        />
        <span>I am this person, or I have their permission to use their voice and likeness.</span>
      </label>
      <button
        type="button"
        className="btn"
        style={{ marginTop: '0.6rem' }}
        disabled={!consented}
        onClick={() => setMessage(beginLikenessUse(true, consented).reason)}
      >
        Use a voice or likeness
      </button>
      {message ? (
        <p role="status" style={{ fontSize: '0.72rem', marginTop: '0.45rem' }}>{message}</p>
      ) : null}
    </fieldset>
  );
}
