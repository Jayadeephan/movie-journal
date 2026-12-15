export default function StorageBanner({ reason }: { reason: string }) {
  return (
    <div className="banner" role="alert">
      <strong>{reason}</strong>
    </div>
  );
}
