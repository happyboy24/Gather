import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { createShareLink } from '../../services/apiClient';
import type { ShareInfo } from '../../types/auth.types';

interface ShareModalProps {
  onClose: () => void;
}

const HOUR_OPTIONS = [1, 2, 4, 6, 12, 24, 48, 72];

export function ShareModal({ onClose }: ShareModalProps) {
  const [hours, setHours] = useState(6);
  const [shareInfo, setShareInfo] = useState<ShareInfo | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Generate QR whenever shareInfo changes
  useEffect(() => {
    if (!shareInfo || !canvasRef.current) return;
    void QRCode.toCanvas(canvasRef.current, shareInfo.shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#24231f', light: '#f5f2eb' },
    });
  }, [shareInfo]);

  useEffect(() => {
    return () => { if (copyTimer.current) clearTimeout(copyTimer.current); };
  }, []);

  const generate = async () => {
    setGenerating(true);
    setError(null);
    try {
      const info = await createShareLink(hours);
      setShareInfo(info);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create share link.');
    } finally {
      setGenerating(false);
    }
  };

  const copyLink = async () => {
    if (!shareInfo) return;
    await navigator.clipboard.writeText(shareInfo.shareUrl);
    setCopied(true);
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 2500);
  };

  const expiresLabel = shareInfo
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(shareInfo.expiresAt)
    : null;

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="camera-modal share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <header className="camera-header">
          <div>
            <p className="eyebrow">SHARE YOUR DAY</p>
            <h2 id="share-title">Create a share link</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close">×</button>
        </header>

        {!shareInfo ? (
          <div className="share-setup">
            <p className="share-description">
              Generate a QR code or link that lets anyone see your photos for a limited time.
              They can browse but cannot add or delete anything.
            </p>

            <fieldset className="share-hours-group">
              <legend className="auth-label">Link active for</legend>
              <div className="share-hours-grid">
                {HOUR_OPTIONS.map((h) => (
                  <button
                    key={h}
                    className={`share-hour-btn${hours === h ? ' is-selected' : ''}`}
                    onClick={() => setHours(h)}
                    type="button"
                  >
                    {h}h
                  </button>
                ))}
              </div>
            </fieldset>

            {error && <p className="auth-error" role="alert">{error}</p>}

            <button
              className="button button-dark share-generate-btn"
              onClick={() => void generate()}
              disabled={generating}
            >
              {generating ? 'Generating…' : 'Generate QR code & link'}
            </button>
          </div>
        ) : (
          <div className="share-result">
            <div className="share-qr-wrap">
              <canvas ref={canvasRef} className="share-qr" />
            </div>

            <p className="share-expires-label">
              Expires {expiresLabel}
            </p>

            <div className="share-link-row">
              <input
                className="auth-input share-link-input"
                type="text"
                readOnly
                value={shareInfo.shareUrl}
                onFocus={(e) => e.target.select()}
              />
              <button className="button button-dark share-copy-btn" onClick={() => void copyLink()}>
                {copied ? '✓ Copied' : 'Copy'}
              </button>
            </div>

            <button
              className="text-button share-new-btn"
              onClick={() => { setShareInfo(null); setCopied(false); }}
            >
              Generate a new link
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
