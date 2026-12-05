import React, { useMemo, useState } from 'react';
import { PLATFORMS } from '../data/seedData';
import { formatReadableDateTime } from '../utils/dateUtils';
import { exportPostsToCSV } from '../utils/exportUtils';

export default function QueueManager({
  posts,
  onEditPost,
  onDeletePost,
  onDuplicatePost,
  onPublishNow,
  onNotify
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('asc');

  const filteredPosts = useMemo(() => {
    return posts
      .filter((post) => {
        const matchesStatus = statusFilter === 'all' || post.status === statusFilter;
        const matchesPlatform =
          platformFilter === 'all' || post.platform === platformFilter;
        const query = search.trim().toLowerCase();
        const matchesSearch =
          !query ||
          post.title.toLowerCase().includes(query) ||
          post.content.toLowerCase().includes(query);
        return matchesStatus && matchesPlatform && matchesSearch;
      })
      .sort((a, b) => {
        const diff = new Date(a.scheduledAt) - new Date(b.scheduledAt);
        return sortOrder === 'asc' ? diff : -diff;
      });
  }, [posts, search, statusFilter, platformFilter, sortOrder]);

  const handleExport = () => {
    exportPostsToCSV(filteredPosts);
    onNotify(`Exported ${filteredPosts.length} posts to CSV.`);
  };

  return (
    <section className="card">
      <div className="filter-bar">
        <div className="filter-controls">
          <input
            type="search"
            className="form-input search-input"
            placeholder="Search posts by title or copy..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search scheduled posts"
          />

          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="failed">Failed</option>
          </select>

          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Filter by platform"
          >
            <option value="all">All Platforms</option>
            {Object.values(PLATFORMS).map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            className="form-select"
            style={{ width: 'auto' }}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            aria-label="Sort by date"
          >
            <option value="asc">Soonest First</option>
            <option value="desc">Latest First</option>
          </select>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleExport}
          disabled={filteredPosts.length === 0}
        >
          Export CSV ({filteredPosts.length})
        </button>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="empty-state">
          No posts match your current filters. Adjust the filters or create a new scheduled post.
        </div>
      ) : (
        <div className="table-wrapper">
          <table className="queue-table">
            <thead>
              <tr>
                <th>Post Content</th>
                <th>Platform</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredPosts.map((post) => {
                const platform = PLATFORMS[post.platform] || PLATFORMS.linkedin;
                return (
                  <tr key={post.id}>
                    <td className="queue-content-cell">
                      <div className="queue-title">
                        {post.title}{' '}
                        {post.aiGenerated && (
                          <span
                            className="badge"
                            style={{
                              background: 'var(--primary-soft)',
                              color: 'var(--primary)',
                              marginLeft: '6px'
                            }}
                          >
                            AI
                          </span>
                        )}
                      </div>
                      <p className="queue-excerpt">{post.content}</p>
                    </td>
                    <td>
                      <span className="platform-pill">
                        <span
                          className="platform-dot"
                          style={{ background: platform.color }}
                        />
                        {platform.label}
                      </span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {formatReadableDateTime(post.scheduledAt)}
                    </td>
                    <td>
                      <span className={`badge badge-${post.status}`}>{post.status}</span>
                    </td>
                    <td>
                      <div className="action-group">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onEditPost(post)}
                        >
                          Edit
                        </button>
                        {post.status !== 'published' && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => onPublishNow(post.id)}
                          >
                            Publish Now
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onDuplicatePost(post)}
                        >
                          Clone
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onDeletePost(post.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
