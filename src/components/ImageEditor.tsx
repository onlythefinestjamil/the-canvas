import { useState } from 'react';
import { Download, Copy, Crop, X } from 'lucide-react';
import VideoPlayer from './VideoPlayer';
import type { GenItem, ImageAdjustments } from '../types';
import { downloadItem, copyImageToClipboard } from '../lib/download';

interface Props {
  item: GenItem;
  onClose: () => void;
  onAdjust: (adjustments: ImageAdjustments) => void;
}

const DEFAULTS: ImageAdjustments = { brightness: 100, contrast: 100, saturation: 100, zoom: 100 };

export default function ImageEditor({ item, onClose, onAdjust }: Props) {
  const initial = item.adjustments ?? DEFAULTS;
  const [brightness, setBrightness] = useState(initial.brightness);
  const [contrast, setContrast] = useState(initial.contrast);
  const [saturation, setSaturation] = useState(initial.saturation);
  const [zoom, setZoom] = useState(initial.zoom);
  const [copyMsg, setCopyMsg] = useState('');
  const [dlMsg, setDlMsg] = useState('');
  const isVideo = item.category === 'video';

  const filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;

  const apply = (next: ImageAdjustments) => {
    setBrightness(next.brightness);
    setContrast(next.contrast);
    setSaturation(next.saturation);
    setZoom(next.zoom);
    onAdjust(next);
  };

  const reset = () => apply(DEFAULTS);

  const handleCopy = async () => {
    try {
      await copyImageToClipboard(item, { brightness, contrast, saturation, zoom });
      setCopyMsg('Copied!');
    } catch (e) {
      setCopyMsg(String((e as Error).message || e));
    }
    setTimeout(() => setCopyMsg(''), 1800);
  };

  const handleDownload = async () => {
    try {
      await downloadItem(item, { brightness, contrast, saturation, zoom });
      setDlMsg('Saved');
    } catch (e) {
      setDlMsg(String((e as Error).message || e));
    }
    setTimeout(() => setDlMsg(''), 1800);
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)', zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '2rem' }} onClick={onClose}>
      <div className="card" style={{ width: 'min(900px, 96vw)', maxHeight: '92vh', overflowY: 'auto', padding: '1.2rem' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>{item.modelName}</div>
          <button onClick={onClose} className="icon-btn" style={{ padding: '0.3rem' }}>
            <X size={15} />
          </button>
        </div>
        <p style={{ fontSize: '0.74rem', color: 'var(--text-dim)', marginBottom: '0.8rem' }}>{item.prompt}</p>

        <div style={{ borderRadius: 'var(--radius-sm)', overflow: 'hidden', background: '#000', marginBottom: '0.9rem', display: 'flex', justifyContent: 'center' }}>
          {isVideo ? (
            <VideoPlayer src={item.resultUrl!} />
          ) : (
            <img src={item.resultUrl} alt={item.prompt} style={{ width: '100%', maxWidth: zoom > 100 ? `${zoom}%` : '100%', filter, display: 'block' }} />
          )}
        </div>

        {!isVideo && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.7rem 1.2rem', marginBottom: '0.9rem' }}>
            <Slider label="Brightness" value={brightness} onChange={(v) => apply({ brightness: v, contrast, saturation, zoom })} />
            <Slider label="Contrast" value={contrast} onChange={(v) => apply({ brightness, contrast: v, saturation, zoom })} />
            <Slider label="Saturation" value={saturation} onChange={(v) => apply({ brightness, contrast, saturation: v, zoom })} />
            <Slider label="Zoom" value={zoom} onChange={(v) => apply({ brightness, contrast, saturation, zoom: v })} min={50} max={200} />
          </div>
        )}

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button onClick={handleDownload} className="btn">
            <Download size={14} /> Save to disk
          </button>
          {!isVideo && (
            <button onClick={handleCopy} className="btn ghost">
              <Copy size={14} /> Copy {copyMsg && `· ${copyMsg}`}
            </button>
          )}
          {!isVideo && (
            <button onClick={reset} className="btn ghost">
              <Crop size={14} /> Reset
            </button>
          )}
          {dlMsg && <span style={{ fontSize: '0.7rem', color: 'var(--text-dim)', alignSelf: 'center' }}>{dlMsg}</span>}
        </div>
      </div>
    </div>
  );
}

function Slider({ label, value, onChange, min = 0, max = 200 }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number }) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.66rem', color: 'var(--text-dim)', marginBottom: '0.2rem' }}>
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
