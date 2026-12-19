interface PermissionGuardProps {
  message: string;
  onRetry: () => void;
  onChooseFile: () => void;
}

export function PermissionGuard({ message, onRetry, onChooseFile }: PermissionGuardProps) {
  return (
    <div className="permission-guard">
      <div className="camera-icon" aria-hidden="true">◎</div>
      <h2>Camera unavailable</h2>
      <p>{message}</p>
      <button className="button button-light" onClick={onRetry}>Try camera again</button>
      <button className="text-button" onClick={onChooseFile}>Choose a photo instead</button>
    </div>
  );
}
