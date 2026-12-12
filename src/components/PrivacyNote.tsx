import { X } from 'lucide-react';

interface Props {
  onClose: () => void;
}

export default function PrivacyNote({ onClose }: Props) {
  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 1300, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}
      onClick={onClose}
    >
      <div className="card" style={{ width: 'min(520px, 94vw)', padding: '1.3rem', maxHeight: '80vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.7rem' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 700 }}>Privacy (draft)</h2>
          <button onClick={onClose} className="icon-btn" style={{ padding: '0.3rem' }}><X size={15} /></button>
        </div>
        <div style={{ fontSize: '0.78rem', color: 'var(--text-dim)', display: 'flex', flexDirection: 'column', gap: '0.6rem', lineHeight: 1.5 }}>
          <p style={{ color: '#f87171', fontWeight: 600 }}>Draft for legal review. This is not a published policy.</p>
          <p>This is a local demo. Email, a PBKDF2 password hash, API keys, prompts, and gallery items stay on this device. There is no Canvas account server.</p>
          <p>Preset voices are model voices. Do not upload someone else&apos;s voice or face. A future voice-cloning or talking-head feature has to ask for permission before it generates.</p>
          <p>A generation is sent to a wired provider with the key you saved. Models marked “Not wired” do not send a request.</p>
          <p>Paid plans are not applied unless checkout is configured and payment is confirmed. This app does not store card numbers.</p>
          <p>Delete the local account in Settings. That removes it from this device only.</p>
        </div>
      </div>
    </div>
  );
}
