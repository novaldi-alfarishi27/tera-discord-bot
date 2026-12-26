export function trackKey(track) {
  if (!track) return '';
  const id = track.identifier ?? '';
  const uri = track.uri ?? '';
  const title = track.title ?? '';
  return `${id}|${uri}|${title}`;
}

export function esc(value) {
  return String(value ?? '').replace(/([\\*_`~[\]<>|])/g, '\\$1');
}

export function truncate(value, max = 80) {
  const text = String(value ?? '');
  if (text.length <= max) return text;
  return `${text.slice(0, max - 3)}...`;
}

export function fmt(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '0:00';
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  return `${h > 0 ? `${h}:` : ''}${mm}:${String(s).padStart(2, '0')}`;
}

export function progressBar(position, length, segments = 14) {
  const filled = !Number.isFinite(length) || length <= 0
    ? segments
    : Math.round(Math.min(1, Math.max(0, (Number(position) || 0) / length)) * segments);
  return Array.from({ length: segments }, (_, i) => (i < filled ? '■' : '□')).join(' ');
}

export function loopLabel(loop) {
  if (loop === 'track') return 'Track';
  if (loop === 'queue') return 'Queue';
  return 'Off';
}

export function urlForMarkdown(url) {
  if (!url) return null;
  return String(url).replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20');
}
