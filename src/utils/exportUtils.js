export function exportPostsToCSV(posts) {
  const headers = ['ID', 'Title', 'Platform', 'Status', 'Scheduled At', 'AI Generated', 'Content'];
  const escapeCell = (value) => {
    const str = String(value ?? '').replace(/"/g, '""');
    return `"${str}"`;
  };

  const rows = posts.map((p) =>
    [
      p.id,
      p.title,
      p.platform,
      p.status,
      p.scheduledAt,
      p.aiGenerated ? 'Yes' : 'No',
      p.content
    ]
      .map(escapeCell)
      .join(',')
  );

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `pulseflow-queue-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
