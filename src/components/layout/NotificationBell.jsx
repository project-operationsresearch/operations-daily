import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { CHALLENGE_UPDATED_EVENT } from '../../services/api';
import {
  NOTIF_EVENT,
  computeActiveNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  dismissNotification,
  dismissAllNotifications,
  markUrgentToastShown,
} from '../../services/notificationService';

const NotificationBell = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { reminderPrefs } = useAuth();
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState(() =>
    computeActiveNotifications({ leadHours: reminderPrefs?.reminderHoursBeforeReset ?? 2 })
  );
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);

  const leadHours = reminderPrefs?.reminderHoursBeforeReset ?? 2;

  const refresh = useCallback(() => {
    setSnapshot(computeActiveNotifications({ leadHours }));
  }, [leadHours]);

  // Refresh on route change, reminder leadHours change, local/challenge events, storage sync, and 60s clock tick
  useEffect(() => {
    refresh();
  }, [refresh, location.pathname]);

  useEffect(() => {
    const handleUpdate = () => refresh();
    const handleStorage = (e) => {
      if (
        !e.key ||
        e.key.startsWith('operations_daily_')
      ) {
        refresh();
      }
    };
    window.addEventListener(NOTIF_EVENT, handleUpdate);
    window.addEventListener(CHALLENGE_UPDATED_EVENT, handleUpdate);
    window.addEventListener('storage', handleStorage);
    const timer = setInterval(refresh, 60000);
    return () => {
      window.removeEventListener(NOTIF_EVENT, handleUpdate);
      window.removeEventListener(CHALLENGE_UPDATED_EVENT, handleUpdate);
      window.removeEventListener('storage', handleStorage);
      clearInterval(timer);
    };
  }, [refresh]);

  // Outside click & Escape dismissal for popover
  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleAction = (item) => {
    markNotificationRead(item.id);
    if (item.urgent && item.dateKey) {
      markUrgentToastShown(item.dateKey);
    }
    setOpen(false);
    if (item.actionEvent) {
      window.dispatchEvent(new CustomEvent(item.actionEvent));
    } else if (item.actionRoute) {
      navigate(item.actionRoute);
    }
  };

  const handleDismiss = (e, id) => {
    e.stopPropagation();
    dismissNotification(id);
  };

  const handleMarkAllRead = () => {
    markAllNotificationsRead(snapshot.items.map((i) => i.id));
  };

  const handleClearAll = () => {
    dismissAllNotifications(snapshot.items.map((i) => i.id));
  };

  const handleToastDismiss = () => {
    if (snapshot.urgentToastItem?.dateKey) {
      markUrgentToastShown(snapshot.urgentToastItem.dateKey);
    }
  };

  const handleToastAction = () => {
    const item = snapshot.urgentToastItem;
    if (!item) return;
    markUrgentToastShown(item.dateKey);
    markNotificationRead(item.id);
    navigate(item.actionRoute || '/challenge');
  };

  const badgeLabel = snapshot.unreadCount > 9 ? '9+' : String(snapshot.unreadCount);

  return (
    <>
      <div className="notif-bell-wrap" ref={wrapRef}>
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className={`top-notif-btn ${open ? 'is-open' : ''}`}
          title={snapshot.enabled ? 'Notifications' : 'Notifications (Muted)'}
          aria-label={
            snapshot.unreadCount > 0
              ? `Notifications (${snapshot.unreadCount} unread)`
              : 'Notifications'
          }
          aria-expanded={open}
          aria-haspopup="dialog"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="top-notif-svg"
            aria-hidden="true"
          >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            {!snapshot.enabled && <line x1="2" y1="2" x2="22" y2="22" strokeWidth="2.2" />}
          </svg>
          {snapshot.enabled && snapshot.unreadCount > 0 && (
            <span className="notif-badge" aria-hidden="true">
              {badgeLabel}
            </span>
          )}
        </button>

        {open && (
          <div className="notif-popover" role="dialog" aria-label="Notifications">
            <div className="notif-popover-header">
              <div className="notif-popover-title">
                NOTIFICATIONS
                {snapshot.unreadCount > 0 && (
                  <span className="notif-popover-count">{snapshot.unreadCount}</span>
                )}
              </div>
              {snapshot.enabled && snapshot.items.length > 0 && (
                <div className="notif-popover-actions">
                  {snapshot.unreadCount > 0 && (
                    <button type="button" onClick={handleMarkAllRead} className="notif-link-btn">
                      MARK ALL READ
                    </button>
                  )}
                  <button type="button" onClick={handleClearAll} className="notif-link-btn">
                    CLEAR ALL
                  </button>
                </div>
              )}
            </div>

            <div className="notif-popover-body">
              {!snapshot.enabled ? (
                <div className="notif-empty">
                  <div className="notif-empty-title">IN-APP ALERTS MUTED</div>
                  <div className="notif-empty-sub">
                    Re-enable anytime under Settings → Account to see daily reset nudges and milestones.
                  </div>
                </div>
              ) : snapshot.items.length === 0 ? (
                <div className="notif-empty">
                  <div className="notif-empty-title">ALL CAUGHT UP</div>
                  <div className="notif-empty-sub">
                    No active alerts right now. You&apos;ll see reset nudges and streak milestones here.
                  </div>
                </div>
              ) : (
                snapshot.items.map((item) => (
                  <div
                    key={item.id}
                    className={`notif-item is-${item.severity || 'info'} ${item.read ? 'is-read' : ''}`}
                  >
                    <div className="notif-item-top">
                      <span className="notif-item-category">
                        {!item.read && <span className="notif-unread-dot" aria-hidden="true" />}
                        {item.category}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleDismiss(e, item.id)}
                        className="notif-dismiss-btn"
                        aria-label={`Dismiss ${item.title}`}
                        title="Dismiss"
                      >
                        ×
                      </button>
                    </div>
                    <div className="notif-item-title">{item.title}</div>
                    <div className="notif-item-message">{item.message}</div>
                    {(item.actionRoute || item.actionEvent) && (
                      <button
                        type="button"
                        onClick={() => handleAction(item)}
                        className="notif-item-action"
                      >
                        {item.actionLabel || 'OPEN →'}
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="notif-popover-footer">
              <span className="notif-footer-status">
                IN-APP ALERTS: <strong>{snapshot.enabled ? 'ON' : 'MUTED'}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/settings', { state: { initialView: 'account' } });
                }}
                className="notif-link-btn"
              >
                PREFERENCES →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom-right urgent toast — strictly for active streak (≥ 1d) at risk near midnight */}
      {snapshot.urgentToastItem && !open && (
        <div className="notif-toast" role="alert" aria-live="polite">
          <div className="notif-toast-top">
            <span className="notif-item-category">{snapshot.urgentToastItem.category}</span>
            <button
              type="button"
              onClick={handleToastDismiss}
              className="notif-dismiss-btn"
              aria-label="Dismiss streak reminder"
              title="Dismiss"
            >
              ×
            </button>
          </div>
          <div className="notif-item-title">{snapshot.urgentToastItem.title}</div>
          <div className="notif-item-message">{snapshot.urgentToastItem.message}</div>
          <div className="notif-toast-actions">
            <button type="button" onClick={handleToastAction} className="notif-toast-cta">
              {snapshot.urgentToastItem.actionLabel}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default NotificationBell;
