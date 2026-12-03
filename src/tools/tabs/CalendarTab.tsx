import { useMemo, useState } from 'react';
import { exportApplicationsCalendar } from '../../utils';
import { STATUS_LABEL } from '../toolData';
import type { ToolTabProps } from '../toolTypes';

export function CalendarTab({ state, onSelectDoc }: ToolTabProps) {
  const [calendarMonth, setCalendarMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const deadlines = useMemo(
    () =>
      state.applications
        .filter((item) => item.deadline && item.deadline.startsWith(calendarMonth))
        .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || '')),
    [state.applications, calendarMonth],
  );

  return (
    <div className="tool-stack">
      <div className="panel-card">
        <div className="panel-title-row">
          <div>
            <h2>Application deadlines</h2>
            <p>Calendar view of deadlines saved in your application tracker.</p>
          </div>
          <button
            className="button button-primary"
            onClick={() => exportApplicationsCalendar(state.applications)}
          >
            Export .ics calendar
          </button>
        </div>
        <label className="form-field">
          <span>Month</span>
          <input
            className="text-input month-input"
            type="month"
            value={calendarMonth}
            onChange={(event) => setCalendarMonth(event.target.value)}
          />
        </label>
        {deadlines.length ? (
          <div className="deadline-list">
            {deadlines.map((item) => (
              <div className="deadline-row" key={item.id}>
                <div className="deadline-date">
                  <strong>{new Date(`${item.deadline}T00:00:00`).getDate()}</strong>
                  <span>
                    {new Date(`${item.deadline}T00:00:00`).toLocaleDateString(undefined, {
                      month: 'short',
                    })}
                  </span>
                </div>
                <div className="deadline-info">
                  <strong>{item.role}</strong>
                  <span>{item.organization}</span>
                  <small>{STATUS_LABEL[item.status] || item.status}</small>
                </div>
                <button
                  className="button button-small button-light"
                  onClick={() => item.cvId && onSelectDoc(item.cvId)}
                >
                  Open CV
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-inline">
            <strong>No deadlines in this month</strong>
            <span>Add dates in Applications and export the calendar to your calendar app.</span>
          </div>
        )}
      </div>
      <div className="panel-card">
        <h2>All tracked deadlines</h2>
        <div className="deadline-list">
          {state.applications
            .filter((item) => item.deadline)
            .sort((a, b) => (a.deadline || '').localeCompare(b.deadline || ''))
            .map((item) => (
              <div className="deadline-row" key={item.id}>
                <div className="deadline-date">
                  <strong>{new Date(`${item.deadline}T00:00:00`).getDate()}</strong>
                  <span>
                    {new Date(`${item.deadline}T00:00:00`).toLocaleDateString(undefined, {
                      month: 'short',
                    })}
                  </span>
                </div>
                <div className="deadline-info">
                  <strong>{item.role}</strong>
                  <span>{item.organization}</span>
                  <small>
                    {new Date(`${item.deadline}T00:00:00`).toLocaleDateString()} ·{' '}
                    {STATUS_LABEL[item.status] || item.status}
                  </small>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
