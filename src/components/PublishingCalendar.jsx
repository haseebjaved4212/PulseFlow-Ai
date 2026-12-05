import React, { useState } from 'react';
import { PLATFORMS } from '../data/seedData';
import {
  getMonthGridDays,
  getWeekDays,
  getDateKeyFromISO,
  getTimeFromISO
} from '../utils/dateUtils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function PublishingCalendar({
  posts,
  onSelectDateToCreate,
  onEditPost,
  onReschedulePost
}) {
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [draggedPostId, setDraggedPostId] = useState(null);
  const [dragOverDate, setDragOverDate] = useState(null);

  const postsByDate = posts.reduce((acc, post) => {
    const key = getDateKeyFromISO(post.scheduledAt);
    if (!key) return acc;
    if (!acc[key]) acc[key] = [];
    acc[key].push(post);
    return acc;
  }, {});

  const handleStep = (direction) => {
    const next = new Date(anchorDate);
    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + direction);
    } else {
      next.setDate(next.getDate() + direction * 7);
    }
    setAnchorDate(next);
  };

  const handleToday = () => setAnchorDate(new Date());

  const handleDropOnDate = (e, dateKey) => {
    e.preventDefault();
    const postId = e.dataTransfer.getData('text/plain') || draggedPostId;
    if (postId) {
      onReschedulePost(postId, dateKey);
    }
    setDraggedPostId(null);
    setDragOverDate(null);
  };

  const monthDays = getMonthGridDays(anchorDate.getFullYear(), anchorDate.getMonth());
  const weekDays = getWeekDays(anchorDate);

  const headerLabel =
    viewMode === 'month'
      ? anchorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      : `Week of ${weekDays[0].date.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric'
        })} – ${weekDays[6].date.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        })}`;

  return (
    <section className="card">
      <div className="calendar-toolbar">
        <div className="calendar-nav">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleStep(-1)}
          >
            Prev
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleToday}
          >
            Today
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleStep(1)}
          >
            Next
          </button>
          <span className="calendar-month-label">{headerLabel}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Tip: Drag posts across days to reschedule
          </span>
          <div className="segmented-control" role="tablist" aria-label="Calendar view mode">
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'week'}
              className={`segmented-btn ${viewMode === 'week' ? 'active' : ''}`}
              onClick={() => setViewMode('week')}
            >
              Weekly
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'month'}
              className={`segmented-btn ${viewMode === 'month' ? 'active' : ''}`}
              onClick={() => setViewMode('month')}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'month' ? (
        <>
          <div className="calendar-weekdays">
            {WEEKDAYS.map((day) => (
              <div key={day} className="weekday-label">
                {day}
              </div>
            ))}
          </div>

          <div className="calendar-month-grid">
            {monthDays.map((day) => {
              const dayPosts = (postsByDate[day.key] || []).sort((a, b) =>
                a.scheduledAt.localeCompare(b.scheduledAt)
              );

              return (
                <div
                  key={day.key}
                  className={`calendar-cell ${!day.isCurrentMonth ? 'outside' : ''} ${
                    day.isToday ? 'today' : ''
                  } ${dragOverDate === day.key ? 'drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverDate(day.key);
                  }}
                  onDragLeave={() => setDragOverDate(null)}
                  onDrop={(e) => handleDropOnDate(e, day.key)}
                >
                  <div className="cell-top">
                    <span className="cell-day-num">{day.date.getDate()}</span>
                    <button
                      type="button"
                      className="cell-add-btn"
                      title={`Schedule post on ${day.key}`}
                      onClick={() => onSelectDateToCreate(day.key)}
                    >
                      +
                    </button>
                  </div>

                  {dayPosts.map((post) => {
                    const platform = PLATFORMS[post.platform] || PLATFORMS.linkedin;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDraggedPostId(post.id);
                          e.dataTransfer.setData('text/plain', post.id);
                        }}
                        onDragEnd={() => {
                          setDraggedPostId(null);
                          setDragOverDate(null);
                        }}
                        className="cal-post-chip"
                        style={{ borderLeftColor: platform.color }}
                        onClick={() => onEditPost(post)}
                        title={`${platform.label} • ${getTimeFromISO(post.scheduledAt)} — ${post.title}`}
                      >
                        {getTimeFromISO(post.scheduledAt)} {post.title}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="calendar-week-grid">
          {weekDays.map((day) => {
            const dayPosts = (postsByDate[day.key] || []).sort((a, b) =>
              a.scheduledAt.localeCompare(b.scheduledAt)
            );
            return (
              <div
                key={day.key}
                className={`week-column ${day.isToday ? 'today' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverDate(day.key);
                }}
                onDragLeave={() => setDragOverDate(null)}
                onDrop={(e) => handleDropOnDate(e, day.key)}
                style={
                  dragOverDate === day.key
                    ? { borderStyle: 'dashed', borderColor: 'var(--primary)' }
                    : undefined
                }
              >
                <div className="week-column-header">
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {WEEKDAYS[day.date.getDay()]}
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                    {day.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </div>
                </div>

                <div className="week-column-body">
                  {dayPosts.map((post) => {
                    const platform = PLATFORMS[post.platform] || PLATFORMS.linkedin;
                    return (
                      <button
                        key={post.id}
                        type="button"
                        draggable
                        onDragStart={(e) => {
                          setDraggedPostId(post.id);
                          e.dataTransfer.setData('text/plain', post.id);
                        }}
                        onDragEnd={() => {
                          setDraggedPostId(null);
                          setDragOverDate(null);
                        }}
                        className="week-post-card"
                        style={{ borderLeftColor: platform.color }}
                        onClick={() => onEditPost(post)}
                      >
                        <div className="week-post-time">
                          {getTimeFromISO(post.scheduledAt)} · {platform.label}
                        </div>
                        <div style={{ fontWeight: 600, fontSize: '0.8rem', marginBottom: '3px' }}>
                          {post.title}
                        </div>
                        <div className="week-post-text">{post.content}</div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: 'auto', width: '100%' }}
                    onClick={() => onSelectDateToCreate(day.key)}
                  >
                    + Add Post
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
