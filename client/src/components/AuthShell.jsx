import { CheckSquare, ArrowRight, CalendarDays, CircleCheck, Clock3 } from 'lucide-react';
import { ThemeToggle } from './UI';

export function AuthShell({ children }) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel" aria-hidden="true">
        <div className="brand-mark">
          <div className="brand-mark-box">
            <CheckSquare size={18} strokeWidth={2.5} />
          </div>
          <span>taskflow</span>
        </div>

        <div className="auth-hero">
          <div className="auth-eyebrow">A calmer way to move work forward</div>
          <h1>Less chasing.<br />More getting it done.</h1>
          <p>One clear view of who owns the work, what’s next, and what’s already finished.</p>

          <div className="login-board-preview" aria-hidden="true">
            <div className="login-board-top"><span><i /><i /><i /></span><b>TEAM BOARD</b><span>THIS WEEK</span></div>
            <div className="login-board-columns">
              <div className="login-board-column">
                <div className="login-board-label">TO DO <b>02</b></div>
                <article><span className="login-task-tag tag-yellow">GST</span><strong>Review monthly returns</strong><small><CalendarDays size={12} /> Due today</small></article>
                <article><span className="login-task-tag tag-blue">OPS</span><strong>Prepare vendor report</strong><small><CalendarDays size={12} /> Due tomorrow</small></article>
              </div>
              <div className="login-board-column">
                <div className="login-board-label">IN PROGRESS <b>01</b></div>
                <article><span className="login-task-tag tag-green">TEAM</span><strong>Close month-end tasks</strong><small><Clock3 size={12} /> With Finance</small></article>
              </div>
              <div className="login-board-column">
                <div className="login-board-label">DONE <b>03</b></div>
                <article><span className="login-task-tag tag-purple">REPORT</span><strong>Approve weekly summary</strong><small><CircleCheck size={12} /> Completed</small></article>
              </div>
            </div>
            <div className="login-board-bottom"><span>TEAM PROGRESS</span><div><i /></div><b>72%</b><ArrowRight size={14} /></div>
          </div>

          <div className="auth-proof-row"><span>GSTIN verified onboarding</span><i /><span>4-level team structure</span><i /><span>Clear task ownership</span></div>
        </div>

        <div className="auth-footer-note">
          taskflow · MULTI-USER TASK OPERATIONS
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-theme-corner">
          <ThemeToggle compact />
        </div>

        <div style={{ width: '100%', maxWidth: 440 }}>
          <div className="auth-mobile-brand brand-mark" style={{ justifyContent: 'center' }}>
            <div className="brand-mark-box">
              <CheckSquare size={18} strokeWidth={2.5} />
            </div>
            <span>taskflow</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
