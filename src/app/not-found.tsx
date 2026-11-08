export default function NotFound() {
  return (
    <div className="page" style={{ paddingTop: 80 }}>
      <div className="empty">
        <div className="display">
          404<em>.</em>
        </div>
        <p>This page isn’t part of the system.</p>
        <a className="btn" href="/">
          Return home →
        </a>
      </div>
    </div>
  );
}
