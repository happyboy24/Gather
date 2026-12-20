import { useCallback, useEffect, useRef, useState } from 'react';
import { captureAndCompressFrame } from '../../engine/imageProcessor';
import { useCameraStream } from '../../hooks/useCameraStream';
import { PermissionGuard } from './PermissionGuard';

interface CameraModalProps {
  isUploading: boolean;
  onClose: () => void;
  onCapture: (blob: Blob, mimeType: string, width: number, height: number) => Promise<void>;
  onChooseFile: (file: File) => Promise<void>;
}

export function CameraModal({ isUploading, onClose, onCapture, onChooseFile }: CameraModalProps) {
  const camera = useCameraStream();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [captureError, setCaptureError] = useState<string | null>(null);

  useEffect(() => {
    void camera.start();
  }, [camera.start]);

  const handleCapture = useCallback(async () => {
    if (!camera.videoRef.current || !camera.isReady || isUploading) return;
    setCaptureError(null);
    try {
      const frame = await captureAndCompressFrame(camera.videoRef.current);
      await onCapture(frame.blob, frame.mimeType, frame.width, frame.height);
    } catch (error) {
      setCaptureError(error instanceof Error ? error.message : 'Could not capture photo.');
    }
  }, [camera.isReady, camera.videoRef, isUploading, onCapture]);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) await onChooseFile(file);
    event.target.value = '';
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="camera-modal" role="dialog" aria-modal="true" aria-labelledby="camera-title">
        <header className="camera-header">
          <div><p className="eyebrow">ADD TO THE WALL</p><h2 id="camera-title">Capture a moment</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close camera">×</button>
        </header>
        <div className="viewfinder">
          {camera.error ? (
            <PermissionGuard
              message={camera.error}
              onRetry={() => void camera.start()}
              onChooseFile={() => fileInputRef.current?.click()}
            />
          ) : (
            <>
              <video ref={camera.videoRef} className="camera-video" playsInline autoPlay muted />
              {!camera.isReady && <div className="camera-loading">Starting camera…</div>}
              <span className="viewfinder-corner corner-tl" />
              <span className="viewfinder-corner corner-tr" />
              <span className="viewfinder-corner corner-bl" />
              <span className="viewfinder-corner corner-br" />
            </>
          )}
        </div>
        {captureError && <p className="camera-error" role="alert">{captureError}</p>}
        <footer className="camera-controls">
          <button className="text-button camera-file-button" onClick={() => fileInputRef.current?.click()}>
            Upload photo
          </button>
          <button
            className="shutter"
            onClick={() => void handleCapture()}
            disabled={!camera.isReady || isUploading}
            aria-label="Take photo"
          >
            <span />
          </button>
          <button className="flip-button" onClick={camera.flip} aria-label={`Switch to ${camera.facingMode === 'user' ? 'back' : 'front'} camera`}>
            ↻ <span>Flip</span>
          </button>
          <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/*" onChange={(event) => void handleFile(event)} />
        </footer>
        {isUploading && <div className="uploading-label">Adding your photo…</div>}
      </section>
    </div>
  );
}
