import { useState, useEffect, useCallback } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';

const EMPTY = { name: '', company: '', message: '', rating: 5, country: '', image: '' };
const PREVIEW_LENGTH = 80;

// Only the form fields (no _id, __v...), with null/missing values replaced by defaults
const toForm = (source) =>
    Object.fromEntries(Object.entries(EMPTY).map(([key, fallback]) => [key, source[key] ?? fallback]));

const initials = (name = '') =>
    name.trim().split(/\s+/).map((part) => part.charAt(0)).join('').slice(0, 2).toUpperCase();

const preview = (text = '') =>
    text.length > PREVIEW_LENGTH ? `${text.slice(0, PREVIEW_LENGTH).trimEnd()}…` : text;

export default function TestimonialsTab() {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);

    const load = useCallback(async () => {
        try {
            const { data } = await api.get('/testimonials');
            if (!Array.isArray(data)) throw new Error('Unexpected response');
            setItems(data);
            setLoadFailed(false);
        } catch {
            setLoadFailed(true);
            toast.error('Could not load testimonials');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const openModal = (item = null) => {
        setEditing(item);
        setForm(item ? toForm(item) : EMPTY);
        setShowModal(true);
    };

    // Ask before throwing away typed changes
    const closeModal = useCallback(() => {
        if (saving) return;
        const original = editing ? toForm(editing) : EMPTY;
        const dirty = Object.keys(EMPTY).some((key) => form[key] !== original[key]);
        if (dirty && !window.confirm('Discard your changes?')) return;
        setShowModal(false);
    }, [saving, editing, form]);

    useEffect(() => {
        if (!showModal) return;
        const onKeyDown = (e) => e.key === 'Escape' && closeModal();
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showModal, closeModal]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm((prev) => ({ ...prev, [name]: name === 'rating' ? Number(value) : value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const payload = Object.fromEntries(
            Object.entries(form).map(([key, value]) => [key, typeof value === 'string' ? value.trim() : value]),
        );
        if (!payload.name || !payload.message) {
            toast.error('Name and message are required');
            return;
        }

        setSaving(true);
        try {
            if (editing) {
                await api.put(`/testimonials/${editing._id}`, payload);
                toast.success('Testimonial updated');
            } else {
                await api.post('/testimonials', payload);
                toast.success('Testimonial added');
            }
            setShowModal(false);
            await load();
        } catch {
            toast.error('Could not save the testimonial. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async ({ _id, name }) => {
        if (!window.confirm(`Delete the testimonial from ${name}? This cannot be undone.`)) return;
        setDeletingId(_id);
        try {
            await api.delete(`/testimonials/${_id}`);
            toast.success('Testimonial deleted');
            await load();
        } catch {
            toast.error('Could not delete the testimonial');
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h2>Testimonials</h2>
                    <p>Manage client reviews shown on your homepage.</p>
                </div>
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => openModal()}>
                    <FiPlus size={15} aria-hidden="true" /> Add Testimonial
                </button>
            </div>

            <div className="admin-table-wrap">
                {loading ? (
                    <p className="admin-empty">Loading…</p>
                ) : loadFailed && items.length === 0 ? (
                    <div className="admin-empty">
                        <p>Could not load testimonials.</p>
                        <button type="button" className="admin-btn admin-btn-outline" onClick={load}>
                            Try again
                        </button>
                    </div>
                ) : items.length === 0 ? (
                    <p className="admin-empty">No testimonials yet. Add your first one!</p>
                ) : (
                    items.map((t) => {
                        const rating = Math.min(5, Math.max(1, Math.round(t.rating || 5)));
                        return (
                            <div key={t._id} className="admin-list-item">
                                <div className="admin-list-thumb" style={{ background: 'var(--blue-600)' }} aria-hidden="true">
                                    {initials(t.name)}
                                </div>
                                <div className="admin-list-info">
                                    <div className="admin-list-title">
                                        {t.name}{' '}
                                        <span role="img" aria-label={`${rating} out of 5 stars`} style={{ color: '#f59e0b' }}>
                                            {'★'.repeat(rating)}
                                            <span style={{ color: 'var(--gray-500)' }}>{'☆'.repeat(5 - rating)}</span>
                                        </span>
                                    </div>
                                    <div className="admin-list-sub">
                                        {[t.company, t.country, preview(t.message)].filter(Boolean).join(' · ')}
                                    </div>
                                </div>
                                <div className="admin-list-actions">
                                    <button type="button" className="admin-icon-btn" onClick={() => openModal(t)} aria-label={`Edit ${t.name}`} title="Edit">
                                        <FiEdit2 size={15} />
                                    </button>
                                    <button type="button" className="admin-icon-btn danger" onClick={() => handleDelete(t)} disabled={deletingId === t._id} aria-label={`Delete ${t.name}`} title="Delete">
                                        <FiTrash2 size={15} />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {showModal && (
                // mousedown on the backdrop only, so selecting text and releasing outside does not close it
                <div className="admin-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && closeModal()}>
                    <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="testimonial-title">
                        <div className="admin-modal-header">
                            <h3 id="testimonial-title">{editing ? 'Edit Testimonial' : 'Add Testimonial'}</h3>
                            <button type="button" className="admin-modal-close" onClick={closeModal} aria-label="Close">
                                <FiX size={16} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="admin-form-row">
                                <div className="admin-form-group">
                                    <label htmlFor="t-name">Client Name</label>
                                    <input id="t-name" name="name" required autoFocus value={form.name} onChange={handleChange} />
                                </div>
                                <div className="admin-form-group">
                                    <label htmlFor="t-company">Company</label>
                                    <input id="t-company" name="company" value={form.company} onChange={handleChange} placeholder="e.g. CEO, ABC Ltd" />
                                </div>
                            </div>
                            <div className="admin-form-group">
                                <label htmlFor="t-message">Message</label>
                                <textarea id="t-message" name="message" required rows="4" value={form.message} onChange={handleChange} />
                            </div>
                            <div className="admin-form-row">
                                <div className="admin-form-group">
                                    <label htmlFor="t-rating">Rating</label>
                                    <select id="t-rating" name="rating" value={form.rating} onChange={handleChange}>
                                        {[5, 4, 3, 2, 1].map((r) => (
                                            <option key={r} value={r}>{r} {r === 1 ? 'Star' : 'Stars'}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="admin-form-group">
                                    <label htmlFor="t-country">Country</label>
                                    <input id="t-country" name="country" value={form.country} onChange={handleChange} placeholder="e.g. Bangladesh" />
                                </div>
                            </div>
                            <div className="admin-modal-actions">
                                <button type="button" className="admin-btn admin-btn-outline" onClick={closeModal} disabled={saving}>
                                    Cancel
                                </button>
                                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                                    {saving ? 'Saving…' : editing ? 'Update' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}