import { useState, useCallback, useEffect, useMemo } from 'react';
import { Sparkles, Film, ImageIcon, Layers, LogOut, User as UserIcon } from 'lucide-react';
import PromptInput from './components/PromptInput';
import Gallery from './components/Gallery';
import SettingsPanel from './components/Settings';
import Auth from './components/Auth';
import PromptHistory from './components/PromptHistory';
import { MODELS } from './lib/models';
import { runBatch } from './lib/batch';
import { loadGallery, saveGallery, loadSettingsSecure, saveSettingsSecure } from './lib/storage';
import { hydrateGallery } from './lib/assets';
import { loadUser, saveUser, logOut, upgradePlan, deleteAccount } from './lib/auth';
import { creditsRemaining, canGenerate, resetUsage, usedThisMonth } from './lib/credits';
import { startCheckout, planInfo } from './lib/billing';
import { desktopLink, desktopLinkCopy, PROVIDER_DOWN_COPY } from './lib/connection';
import BrandMark from './components/BrandMark';
import PrivacyNote from './components/PrivacyNote';
import type { ModelDef, GenItem, Settings, GenSettings, AuthUser, Plan, HistoryEntry } from './types';

function initialModel(): ModelDef {
  const model = MODELS[0];
  if (!model) throw new Error("No models are configured.");
  return model;
}

export default function App() {
  const [model, setModel] = useState<ModelDef>(initialModel);
  const [items, setItems] = useState<GenItem[]>([]);
  const [settings, setSettings] = useState<Settings>({ apiKeys: {}, theme: 'dark' });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [genSettings, setGenSettings] = useState<GenSettings>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [planMessage, setPlanMessage] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [browserOnline, setBrowserOnline] = useState(true);
  const [providerNoted, setProviderNoted] = useState(false);

  useEffect(() => {
    const loaded = loadGallery();
    setItems(loaded);
    hydrateGallery(loaded).then(setItems).catch(() => {});
    loadSettingsSecure().then(setSettings).catch(() => setSettings({ apiKeys: {}, theme: 'dark' }));
    const u = loadUser();
    setUser(u);
    if (!u) setAuthOpen(true);
  }, []);

  useEffect(() => {
    saveGallery(items);
  }, [items]);

  useEffect(() => {
    const sync = () => setBrowserOnline(navigator.onLine);
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    if (items.some((item) => item.error === PROVIDER_DOWN_COPY)) setProviderNoted(true);
  }, [items]);

  const linkText = desktopLinkCopy(desktopLink(browserOnline, providerNoted));

  const creditsLeft = useMemo(() => creditsRemaining(user), [user, items]);
  const used = usedThisMonth();

  const handleGenerate = useCallback(
    async (prompt: string, gs: GenSettings) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      if (!canGenerate(user)) return;
      setIsGenerating(true);
      try {
        await runBatch(
          model,
          prompt,
          gs,
          settings.apiKeys,
          (item) => setItems((prev) => [item, ...prev]),
          (id, patch) => setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
        );
      } finally {
        setIsGenerating(false);
      }
    },
    [model, settings, user]
  );

  const handleSaveSettings = useCallback((s: Settings) => {
    setSettings(s);
    saveSettingsSecure(s).catch(() => setPlanMessage('Provider keys could not be encrypted on this machine. They were not saved.'));
  }, []);

  const handleAuth = useCallback((u: AuthUser) => {
    setUser(u);
    saveUser(u);
  }, []);

  const handleLogout = useCallback(() => {
    logOut();
    setUser(null);
    setAuthOpen(true);
  }, []);

  const handleSelectPlan = useCallback(
    async (p: Plan) => {
      if (!user) {
        setAuthOpen(true);
        return;
      }
      if (p === user.plan) return;
      setPlanMessage('');
      const res = await startCheckout(p);
      if (!res.ok) {
        setPlanMessage(res.error || 'Checkout failed. Your plan was not changed.');
        return;
      }
      const updated = upgradePlan(p);
      if (!updated) {
        setPlanMessage('Could not save the plan on this device. Your plan was not changed.');
        return;
      }
      if (p !== 'free') resetUsage();
      setUser(updated);
      setItems((prev) => [...prev]);
      setPlanMessage(p === 'free' ? 'Plan set to Free on this device. No charge was made.' : '');
    },
    [user]
  );

  const handleDeleteAccount = useCallback(
    async (password: string) => {
      if (!user) throw new Error('Not signed in.');
      await deleteAccount(user.email, password);
      setUser(null);
      setPlanMessage('');
      setAuthOpen(true);
    },
    [user]
  );

  const handleHistorySelect = useCallback(
    (entry: HistoryEntry) => {
      const m = MODELS.find((mm) => mm.id === entry.modelId) || model;
      setModel(m);
      setGenSettings(entry.settings || {});
    },
    [model]
  );

  const imageCount = items.filter((i) => i.category === 'image').length;
  const videoCount = items.filter((i) => i.category === 'video').length;
  const runningCount = items.filter((i) => i.status === 'running' || i.status === 'queued').length;

  const planLabel = planInfo(user?.plan || 'free');
  const creditsDisplay = creditsLeft === Infinity ? '∞' : creditsLeft;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      {/* Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0.8rem 1.4rem',
          borderBottom: '1px solid var(--border)',
          background: 'var(--surface)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
          <BrandMark plan={user?.plan || 'free'} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center' }}>
            <Stat icon={<ImageIcon size={13} />} label="Images" value={imageCount} />
            <Stat icon={<Film size={13} />} label="Videos" value={videoCount} />
            <Stat icon={<Sparkles size={13} />} label="Active" value={runningCount} />
          </div>

          {user && (
            <div className="card" style={{ padding: '0.3rem 0.7rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.62rem', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{planLabel.name}</span>
              <span style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--accent)' }}>{creditsDisplay}</span>
              <span style={{ fontSize: '0.6rem', color: 'var(--text-dim)' }}>{creditsLeft === Infinity ? 'credits' : 'left'}</span>
            </div>
          )}

          {user ? (
            <button onClick={handleLogout} className="icon-btn" title={`${user.email} — log out`}>
              <UserIcon size={14} /> {(user.email.split('@')[0] ?? user.email).slice(0, 8)}
              <LogOut size={13} style={{ marginLeft: 2 }} />
            </button>
          ) : (
            <button onClick={() => setAuthOpen(true)} className="btn">Sign in</button>
          )}

          <SettingsPanel
            settings={settings}
            onSave={handleSaveSettings}
            plan={user?.plan || 'free'}
            onSelectPlan={handleSelectPlan}
            planMessage={planMessage}
            {...(user ? { onDeleteAccount: handleDeleteAccount } : {})}
          />
        </div>
      </header>

      {linkText && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', padding: '0.55rem 1.4rem', background: 'var(--surface-2)', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontSize: '0.78rem' }}>{linkText}</span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              const online = navigator.onLine;
              setBrowserOnline(online);
              if (online) setProviderNoted(false);
            }}
          >
            Reconnect
          </button>
        </div>
      )}

      {/* Body */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        <aside style={{ width: 360, minWidth: 300, padding: '1rem', overflowY: 'auto', borderRight: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
          <PromptInput
            model={model}
            onModelChange={setModel}
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
            genSettings={genSettings}
            onGenSettingsChange={setGenSettings}
            creditsLeft={creditsLeft === Infinity ? 999 : creditsLeft}
            onOpenHistory={() => setHistoryOpen(true)}
          />

          {/* Queue */}
          <div className="card" style={{ padding: '0.9rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.6rem' }}>
              <Layers size={14} color="var(--accent)" />
              <span style={{ fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-dim)', fontWeight: 600 }}>Queue</span>
            </div>
            {runningCount === 0 ? (
              <p style={{ fontSize: '0.72rem', color: 'var(--text-dim)' }}>Queue empty</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                {items.filter((i) => i.status === 'queued' || i.status === 'running').map((q) => (
                  <div key={q.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.35rem 0.5rem', background: 'var(--surface-2)', borderRadius: 6 }}>
                    <span className={`status-dot ${q.status}`} />
                    <span style={{ fontSize: '0.68rem', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.prompt}</span>
                    <span style={{ fontSize: '0.58rem', color: 'var(--text-dim)' }}>{q.modelName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Model info */}
          <div className="card" style={{ padding: '0.9rem', marginTop: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: model.accent }} />
              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{model.name}</span>
            </div>
            <p style={{ fontSize: '0.7rem', color: 'var(--text-dim)', lineHeight: 1.5 }}>{model.description}</p>
            <p style={{ fontSize: '0.6rem', color: 'var(--text-faint)', marginTop: '0.4rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{model.provider}</p>
            {used > 0 && <p style={{ fontSize: '0.6rem', color: 'var(--text-faint)', marginTop: '0.3rem' }}>{used} used this cycle</p>}
          </div>
        </aside>

        {/* Gallery */}
        <main style={{ flex: 1, overflow: 'auto', padding: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.8rem' }}>
            <Sparkles size={15} color="var(--accent)" />
            <h2 style={{ fontSize: '0.8rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-dim)' }}>Gallery</h2>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-dim)' }}>· {items.length} items</span>
          </div>
          <Gallery
            items={items}
            onUpdateItem={(id, patch) => setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))}
          />
        </main>
      </div>

      {/* Footer */}
      <footer style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.4rem 1.4rem', borderTop: '1px solid var(--border)', background: 'var(--surface)', fontSize: '0.62rem', color: 'var(--text-dim)' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <span className="status-dot done" />
          <span>{isGenerating ? 'Rendering…' : 'Ready'}</span>
        </span>
        <span style={{ display: 'flex', gap: '0.7rem', alignItems: 'center' }}>
          <button type="button" onClick={() => setPrivacyOpen(true)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}>
            Privacy
          </button>
          <span>{MODELS.length} models · {window.canvasAPI?.platform || 'web'} · The Canvas</span>
        </span>
      </footer>

      <Auth open={authOpen} onClose={() => setAuthOpen(false)} onAuth={handleAuth} />
      {privacyOpen && <PrivacyNote onClose={() => setPrivacyOpen(false)} />}
      <PromptHistory open={historyOpen} onClose={() => setHistoryOpen(false)} onSelect={handleHistorySelect} />
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
      {icon}
      <span style={{ fontSize: '0.66rem', color: 'var(--text-dim)' }}>{label}</span>
      <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>{value}</span>
    </div>
  );
}
