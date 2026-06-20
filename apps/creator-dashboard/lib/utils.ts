export function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function parseDuration(durationStr: string): number {
  const parts = durationStr.split(':').map(Number);
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return Number(durationStr) || 0;
}

export function formatDate(date: string | Date): string {
  const d = new Date(date);
  return d.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 100);
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function getStatusBadge(status: string): { className: string; label: string } {
  switch (status) {
    case 'PUBLISHED':
      return { className: 'badge-success', label: '已发布' };
    case 'SCHEDULED':
      return { className: 'badge-warning', label: '已定时' };
    case 'DRAFT':
      return { className: 'badge-gray', label: '草稿' };
    case 'ARCHIVED':
      return { className: 'badge-gray', label: '已归档' };
    default:
      return { className: 'badge-gray', label: status };
  }
}

export function getMediaStatusBadge(status: string): { className: string; label: string } {
  switch (status) {
    case 'DISTRIBUTED':
      return { className: 'badge-success', label: '已分发' };
    case 'TRANSCODED':
      return { className: 'badge-info', label: '已转码' };
    case 'NORMALIZED':
      return { className: 'badge-info', label: '已归一化' };
    case 'PROCESSING':
      return { className: 'badge-warning', label: '处理中' };
    case 'UPLOADED':
      return { className: 'badge-info', label: '已上传' };
    case 'FAILED':
      return { className: 'badge-danger', label: '失败' };
    default:
      return { className: 'badge-gray', label: status };
  }
}
