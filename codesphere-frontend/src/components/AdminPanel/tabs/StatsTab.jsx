import { useState, useEffect } from 'react';
import { FiUsers, FiBriefcase, FiAward, FiHeart, FiSave } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';

// One place that describes every stat. The cards and the form are built from this list.
const STAT_FIELDS = [
    { key: 'clients', label: 'Happy Clients', icon: FiUsers, tone: 'blue', suffix: '+' },
    { key: 'projects', label: 'Projects Done', icon: FiBriefcase, tone: 'green', suffix: '+' },
    { key: 'experience', label: 'Years Experience', icon: FiAward, tone: 'blue', suffix: '+' },
    {
        key: 'satisfaction',
        label: 'Satisfaction Rate',
        formLabel: 'Satisfaction Rate (%)',
        icon: FiHeart,
        tone: 'green',
        suffix: '%',
        max: 100,
    },
];

const FORM_ROWS = [STAT_FIELDS.slice(0, 2), STAT_FIELDS.slice(2)];

// Scoped layout styles; colors come from the existing theme variables
const STYLES = `
.st-columns { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 1.5rem; align-items: start; margin-top: 1.5rem; }
.st-columns > * { margin: 0; min-width: 0; }
.st-avatar { width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; font-weight: 600; background: var(--blue-50); color: var(--blue-600); }
.st-skeleton { display: inline-block; width: 4ch; height: 1em; border-radius: 6px; background: var(--gray-100); animation: st-pulse 1.2s ease-in-out infinite; }
@keyframes st-pulse { 50% { opacity: .4; } }
@media (prefers-reduced-motion: reduce) { .st-skeleton { animation: none; } }
`;

const headingStyle = { fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--gray-900)' };
const mutedStyle = { fontSize: '0.8rem', color: 'var(--gray-500)', marginTop: 2 };

// Keep only the known keys, so extra API fields (_id, __v...) are never sent back
const pickStats = (source) => Object.fromEntries(STAT_FIELDS.map(({ key }) => [key, Number(source?.[key]) || 0]));

const formatDate = (value) =>
    value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

export default function StatsTab() {
    const [saved, setSaved] = useState(null); // what the server has
    const [draft, setDraft] = useState(pickStats()); // what is in the form
    const [messages, setMessages] = useState([]);
    const [messagesFailed, setMessagesFailed] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let active = true;

        // allSettled: if one request fails, the other still loads
        Promise.allSettled([api.get('/stats'), api.get('/contact')]).then(([statsRes, contactRes]) => {
            if (!active) return;

            if (statsRes.status === 'fulfilled') {
                const next = pickStats(statsRes.value.data);
                setSaved(next);
                setDraft(next);
            }

            const list = contactRes.status === 'fulfilled' ? contactRes.value.data : null;
            setMessagesFailed(!Array.isArray(list));
            setMessages(Array.isArray(list) ? list : []);
            setLoading(false);
        });

        return () => {
            active = false;
        };
    }, [reloadKey]);

    const retry = () => {
        setLoading(true);
        setReloadKey((k) => k + 1);
    };

    // Saving after a failed load would overwrite real stats with zeros
    const statsFailed = !loading && !saved;
    const isDirty = !!saved && STAT_FIELDS.some(({ key }) => String(draft[key]) !== String(saved[key]));

    const handleChange = (e) => {
        const { name, value } = e.target;
        const { max = Infinity } = STAT_FIELDS.find((f) => f.key === name);

        // allow an empty box while typing; otherwise whole numbers from 0 to max
        const next = value === '' ? '' : Math.min(max, Math.max(0, Math.floor(Number(value) || 0)));
        setDraft((prev) => ({ ...prev, [name]: next }));
    };

    const handleSave = async (e) => {
        e.preventDefault();
        const payload = pickStats(draft);
        setSaving(true);
        try {
            await api.put('/stats', payload);
            setSaved(payload);
            setDraft(payload);
            toast.success('Stats saved');
        } catch {
            toast.error('Could not save stats. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    // warn before closing or reloading the tab with unsaved edits
    useEffect(() => {
        if (!isDirty) return;
        const warn = (e) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [isDirty]);

    const newCount = messages.filter((m) => m.status === 'new').length;
    const recent = [...messages].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).slice(0, 5);

    return (
        <div>
            <style>{STYLES}</style>

            <div className="admin-page-header">
                <div>
                    <h2>Dashboard Overview</h2>
                    <p>Manage your website&rsquo;s key statistics and see recent activity.</p>
                </div>
            </div>

            {(statsFailed || (!loading && messagesFailed)) && (
                <div className="admin-card" role="alert" style={{ marginBottom: '1.5rem' }}>
                    <p style={{ marginBottom: '0.75rem' }}>
                        Some dashboard data could not be loaded. Check your connection and try again.
                    </p>
                    {/* retry reloads the form, so it is blocked while there are unsaved edits */}
                    <button
                        type="button"
                        className="admin-btn admin-btn-primary"
                        onClick={retry}
                        disabled={isDirty || saving}
                    >
                        Try again
                    </button>
                </div>
            )}

            {/* cards show saved values, so they match what the server has */}
            <div className="stats-grid">
                {STAT_FIELDS.map(({ key, label, icon: Icon, tone, suffix }) => (
                    <div className="stat-card-admin" key={key}>
                        <div
                            className="stat-card-admin-icon"
                            style={{ background: `var(--${tone}-50)`, color: `var(--${tone}-600)` }}
                        >
                            <Icon size={20} aria-hidden="true" />
                        </div>
                        <div className="stat-card-admin-value">
                            {loading ? (
                                <span className="st-skeleton" aria-label="Loading" />
                            ) : saved ? (
                                `${saved[key].toLocaleString('en-US')}${suffix}`
                            ) : (
                                '—'
                            )}
                        </div>
                        <div className="stat-card-admin-label">{label}</div>
                    </div>
                ))}
            </div>

            <div className="st-columns">
                <form className="admin-card" onSubmit={handleSave}>
                    <h3 style={headingStyle}>Edit Homepage Stats</h3>

                    {FORM_ROWS.map((row, i) => (
                        <div className="admin-form-row" key={i}>
                            {row.map(({ key, label, formLabel = label, max }) => (
                                <div className="admin-form-group" key={key}>
                                    <label htmlFor={`stat-${key}`}>{formLabel}</label>
                                    <input
                                        id={`stat-${key}`}
                                        type="number"
                                        name={key}
                                        min="0"
                                        max={max}
                                        step="1"
                                        inputMode="numeric"
                                        required
                                        value={draft[key]}
                                        onChange={handleChange}
                                        disabled={loading || saving || statsFailed}
                                    />
                                    {saved && String(draft[key]) !== String(saved[key]) && (
                                        <small style={mutedStyle}>Currently {saved[key]}</small>
                                    )}
                                </div>
                            ))}
                        </div>
                    ))}

                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem' }}>
                        <button
                            type="submit"
                            className="admin-btn admin-btn-primary"
                            disabled={!isDirty || saving || loading}
                        >
                            <FiSave size={15} aria-hidden="true" /> {saving ? 'Saving…' : 'Save Stats'}
                        </button>
                        {isDirty && !saving && (
                            <>
                                <button type="button" className="admin-btn" onClick={() => setDraft(saved)}>
                                    Discard changes
                                </button>
                                <span style={mutedStyle}>You have unsaved changes</span>
                            </>
                        )}
                    </div>
                </form>

                <div className="admin-card">
                    <h3 style={{ ...headingStyle, marginBottom: '0.5rem' }}>
                        Recent Contact Messages{' '}
                        {newCount > 0 && <span style={{ color: 'var(--blue-600)' }}>({newCount} new)</span>}
                    </h3>

                    {loading ? (
                        <p className="admin-empty">Loading…</p>
                    ) : messagesFailed ? (
                        <p className="admin-empty">Could not load messages</p>
                    ) : recent.length === 0 ? (
                        <p className="admin-empty">No messages yet. New contact form entries will appear here.</p>
                    ) : (
                        <ul style={{ listStyle: 'none', margin: '1rem 0 0', padding: 0 }}>
                            {recent.map((m) => (
                                <li
                                    key={m._id}
                                    style={{ padding: '0.75rem 0', borderBottom: '1px solid var(--gray-100)' }}
                                >
                                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                                        <span className="st-avatar" aria-hidden="true">
                                            {(m.name || '?').trim().charAt(0).toUpperCase()}
                                        </span>
                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: '0.75rem',
                                                }}
                                            >
                                                <strong style={{ fontSize: '0.85rem', color: 'var(--gray-900)' }}>
                                                    {m.name}
                                                </strong>
                                                <span className={`status-badge ${m.status}`}>{m.status}</span>
                                            </div>
                                            <div
                                                style={{
                                                    display: 'flex',
                                                    flexWrap: 'wrap',
                                                    justifyContent: 'space-between',
                                                    gap: '0.5rem',
                                                }}
                                            >
                                                <a
                                                    href={`mailto:${m.email}`}
                                                    style={{ ...mutedStyle, overflowWrap: 'anywhere' }}
                                                >
                                                    {m.email}
                                                </a>
                                                <span style={mutedStyle}>{formatDate(m.createdAt)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}