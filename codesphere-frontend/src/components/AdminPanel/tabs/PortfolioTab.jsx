import { useState, useEffect, useCallback, useMemo } from 'react';
import {
    FiPlus, FiEdit2, FiTrash2, FiX, FiUpload, FiUploadCloud,
    FiExternalLink, FiGithub, FiSearch, FiStar,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';
import './PortfolioTab.css';

const CATS = ['Web', 'E-commerce', 'SaaS', 'Mobile', 'Other'];

// Images are stored as base64 text, so keep them reasonably small.
// If your backend accepts bigger request bodies you can raise this.
const MAX_IMAGE_MB = 3;

const MAX_TAGS_ON_CARD = 3;

const EMPTY = {
    title: '', subtitle: '', description: '', image: '',
    liveUrl: '', githubUrl: '', category: 'Web', tags: [], featured: false,
};

// True when something in the form differs from how it looked when the modal opened
function hasChanges(form, initial) {
    return Object.keys(EMPTY).some((key) =>
        key === 'tags'
            ? (form.tags || []).join('|') !== (initial.tags || []).join('|')
            : form[key] !== initial[key]
    );
}

export default function PortfolioTab() {
    const [projects, setProjects] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [initialForm, setInitialForm] = useState(EMPTY);
    const [tagInput, setTagInput] = useState('');
    const [preview, setPreview] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    // list filters
    const [query, setQuery] = useState('');
    const [activeCat, setActiveCat] = useState('All');

    const isDirty = showModal && hasChanges(form, initialForm);

    const load = () =>
        api.get('/projects')
            .then((r) => setProjects(r.data))
            .catch(() => toast.error('Could not load projects'))
            .finally(() => setLoading(false));

    useEffect(() => { load(); }, []);

    // Close the modal, but ask first if there are unsaved changes
    const requestClose = useCallback(() => {
        if (saving) return;
        if (isDirty && !window.confirm('Discard your unsaved changes?')) return;
        setShowModal(false);
    }, [saving, isDirty]);

    // Esc closes the modal; page behind it does not scroll while it is open
    useEffect(() => {
        if (!showModal) return;

        const onKey = (e) => e.key === 'Escape' && requestClose();
        window.addEventListener('keydown', onKey);

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [showModal, requestClose]);

    // ---- list: counts per category and the filtered result ----
    const counts = useMemo(() => {
        const result = { All: projects.length };
        CATS.forEach((c) => { result[c] = 0; });
        projects.forEach((p) => {
            if (result[p.category] !== undefined) result[p.category] += 1;
        });
        return result;
    }, [projects]);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return projects.filter((p) => {
            if (activeCat !== 'All' && p.category !== activeCat) return false;
            if (!q) return true;
            const haystack = [p.title, p.subtitle, p.category, ...(p.tags || [])].join(' ').toLowerCase();
            return haystack.includes(q);
        });
    }, [projects, query, activeCat]);

    const clearFilters = () => {
        setQuery('');
        setActiveCat('All');
    };

    // ---- modal ----
    const openModal = (project) => {
        // merge with EMPTY so older projects (e.g. without a subtitle) never
        // give an undefined value to a controlled input
        const next = project ? { ...EMPTY, ...project } : EMPTY;
        setEditing(project);
        setForm(next);
        setInitialForm(next);
        setPreview(next.image || '');
        setTagInput('');
        setShowModal(true);
    };

    const setField = (name, value) => setForm((f) => ({ ...f, [name]: value }));

    const handleImage = (e) => {
        const input = e.target;
        const file = input.files?.[0];
        if (!file) return;

        if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
            toast.error(`Image must be under ${MAX_IMAGE_MB} MB`);
            input.value = '';
            return;
        }

        const reader = new FileReader();
        reader.onload = () => {
            setPreview(reader.result);
            setField('image', reader.result);
        };
        reader.onerror = () => toast.error('Could not read the image');
        reader.readAsDataURL(file);
        input.value = ''; // lets the same file be picked again later
    };

    const removeImage = () => {
        setPreview('');
        setField('image', '');
    };

    const addTag = () => {
        const value = tagInput.trim();
        if (!value) return;

        // skip duplicates (case-insensitive)
        const exists = (form.tags || []).some((t) => t.toLowerCase() === value.toLowerCase());
        if (!exists) setForm((f) => ({ ...f, tags: [...(f.tags || []), value] }));
        setTagInput('');
    };
    const removeTag = (i) => setForm((f) => ({ ...f, tags: f.tags.filter((_, idx) => idx !== i) }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (editing) {
                await api.put(`/projects/${editing._id}`, form);
                toast.success('Project updated!');
            } else {
                await api.post('/projects', form);
                toast.success('Project created!');
            }
            setShowModal(false);
            load();
        } catch {
            toast.error('Something went wrong');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (project) => {
        if (!window.confirm(`Delete "${project.title}"? This cannot be undone.`)) return;
        try {
            await api.delete(`/projects/${project._id}`);
            toast.success('Project deleted');
            load();
        } catch {
            toast.error('Failed to delete');
        }
    };

    return (
        <div className="pt-tab">
            <div className="admin-page-header">
                <div>
                    <h2>Portfolio Projects</h2>
                    <p>
                        Manage the projects shown in your portfolio section.
                        {!loading && projects.length > 0 && ` ${projects.length} total.`}
                    </p>
                </div>
                <button className="admin-btn admin-btn-primary" onClick={() => openModal(null)}>
                    <FiPlus size={15} /> Add Project
                </button>
            </div>

            {/* ---------------- Search + category filters ---------------- */}
            {!loading && projects.length > 0 && (
                <div className="pt-toolbar">
                    <div className="pt-search">
                        <FiSearch size={15} />
                        <input
                            type="search"
                            placeholder="Search by title, tag or category..."
                            aria-label="Search projects"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                        />
                    </div>
                    <div className="pt-filters" role="group" aria-label="Filter by category">
                        {['All', ...CATS].map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                className={`pt-filter ${activeCat === cat ? 'active' : ''}`}
                                aria-pressed={activeCat === cat}
                                onClick={() => setActiveCat(cat)}
                            >
                                {cat}
                                <span className="pt-filter-count">{counts[cat]}</span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* ---------------- Project cards ---------------- */}
            {loading ? (
                <div className="pt-grid" aria-busy="true">
                    {[0, 1, 2].map((n) => <div key={n} className="pt-skeleton" />)}
                </div>
            ) : projects.length === 0 ? (
                <div className="pt-empty">
                    No projects yet. Add your first one!
                    <div>
                        <button className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => openModal(null)}>
                            <FiPlus size={14} /> Add Project
                        </button>
                    </div>
                </div>
            ) : visible.length === 0 ? (
                <div className="pt-empty">
                    No projects match your search.
                    <div>
                        <button className="admin-btn admin-btn-outline admin-btn-sm" onClick={clearFilters}>
                            Clear filters
                        </button>
                    </div>
                </div>
            ) : (
                <div className="pt-grid">
                    {visible.map((p) => {
                        const tags = p.tags || [];
                        return (
                            <article key={p._id} className="pt-card">
                                <div className="pt-thumb">
                                    {p.image ? (
                                        <img src={p.image} alt={p.title} loading="lazy" />
                                    ) : (
                                        <div className="pt-thumb-fallback" aria-hidden="true">
                                            {(p.title || '').slice(0, 2).toUpperCase()}
                                        </div>
                                    )}
                                    {p.featured && (
                                        <span className="pt-badge"><FiStar size={11} /> Featured</span>
                                    )}
                                </div>

                                <div className="pt-body">
                                    <span className="pt-cat">{p.category}</span>
                                    <h3 className="pt-title">{p.title}</h3>
                                    {p.subtitle && <p className="pt-subtitle">{p.subtitle}</p>}
                                    {tags.length > 0 && (
                                        <div className="pt-tags">
                                            {tags.slice(0, MAX_TAGS_ON_CARD).map((t) => (
                                                <span key={t} className="pt-tag">{t}</span>
                                            ))}
                                            {tags.length > MAX_TAGS_ON_CARD && (
                                                <span className="pt-tag pt-tag-more">+{tags.length - MAX_TAGS_ON_CARD}</span>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <div className="pt-actions">
                                    {p.liveUrl && (
                                        <a
                                            className="pt-icon-btn"
                                            href={p.liveUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Open live site"
                                            aria-label={`Open ${p.title} live site`}
                                        >
                                            <FiExternalLink size={15} />
                                        </a>
                                    )}
                                    {p.githubUrl && (
                                        <a
                                            className="pt-icon-btn"
                                            href={p.githubUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Open GitHub repository"
                                            aria-label={`Open ${p.title} on GitHub`}
                                        >
                                            <FiGithub size={15} />
                                        </a>
                                    )}
                                    <span className="pt-actions-spacer" />
                                    <button
                                        type="button"
                                        className="pt-icon-btn"
                                        onClick={() => openModal(p)}
                                        title="Edit"
                                        aria-label={`Edit ${p.title}`}
                                    >
                                        <FiEdit2 size={15} />
                                    </button>
                                    <button
                                        type="button"
                                        className="pt-icon-btn danger"
                                        onClick={() => handleDelete(p)}
                                        title="Delete"
                                        aria-label={`Delete ${p.title}`}
                                    >
                                        <FiTrash2 size={15} />
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            {/* ---------------- Add / Edit modal ---------------- */}
            {showModal && (
                <div className="admin-modal-overlay" onClick={requestClose}>
                    <div
                        className="admin-modal"
                        onClick={(e) => e.stopPropagation()}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="portfolio-modal-title"
                    >
                        <div className="admin-modal-header">
                            <h3 id="portfolio-modal-title">{editing ? 'Edit Project' : 'Add New Project'}</h3>
                            <button className="admin-modal-close" onClick={requestClose} aria-label="Close">
                                <FiX size={16} />
                            </button>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="admin-form-group">
                                <label>Project Image</label>
                                {preview ? (
                                    <div className="pt-dropzone-preview">
                                        <img src={preview} alt="Project preview" />
                                        <div className="pt-dropzone-actions">
                                            <label className="admin-btn admin-btn-outline admin-btn-sm" style={{ cursor: 'pointer' }}>
                                                <FiUpload size={14} /> Change
                                                <input type="file" accept="image/*" onChange={handleImage} style={{ display: 'none' }} />
                                            </label>
                                            <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={removeImage}>
                                                <FiX size={13} /> Remove
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <label className="pt-dropzone-empty">
                                        <FiUploadCloud size={22} />
                                        <strong>Click to upload an image</strong>
                                        <small>PNG or JPG, up to {MAX_IMAGE_MB} MB</small>
                                        <input type="file" accept="image/*" onChange={handleImage} style={{ display: 'none' }} />
                                    </label>
                                )}
                            </div>

                            <div className="admin-form-group">
                                <label>Title</label>
                                <input required autoFocus value={form.title} onChange={(e) => setField('title', e.target.value)} />
                            </div>
                            <div className="admin-form-group">
                                <label>Subtitle</label>
                                <input
                                    value={form.subtitle}
                                    onChange={(e) => setField('subtitle', e.target.value)}
                                    placeholder="e.g. Mental Health Care Platform"
                                />
                            </div>
                            <div className="admin-form-group">
                                <label>Description</label>
                                <textarea required rows="3" value={form.description} onChange={(e) => setField('description', e.target.value)} />
                            </div>

                            <div className="admin-form-row">
                                <div className="admin-form-group">
                                    <label>Live URL</label>
                                    <input type="url" value={form.liveUrl} onChange={(e) => setField('liveUrl', e.target.value)} placeholder="https://..." />
                                </div>
                                <div className="admin-form-group">
                                    <label>GitHub URL</label>
                                    <input type="url" value={form.githubUrl} onChange={(e) => setField('githubUrl', e.target.value)} placeholder="https://github.com/..." />
                                </div>
                            </div>

                            <div className="admin-form-row">
                                <div className="admin-form-group">
                                    <label>Category</label>
                                    <select value={form.category} onChange={(e) => setField('category', e.target.value)}>
                                        {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                                    </select>
                                </div>
                                <div className="admin-form-group">
                                    <label>Featured</label>
                                    <label className="pt-check">
                                        <input
                                            type="checkbox"
                                            checked={!!form.featured}
                                            onChange={(e) => setField('featured', e.target.checked)}
                                        />
                                        <span>
                                            Show as featured
                                            <small>Gets a "Featured" badge on the website</small>
                                        </span>
                                    </label>
                                </div>
                            </div>

                            <div className="admin-form-group">
                                <label>Tags / Tech Stack</label>
                                <div className="admin-form-inline-edit" style={{ marginBottom: '0.5rem' }}>
                                    <input
                                        value={tagInput}
                                        onChange={(e) => setTagInput(e.target.value)}
                                        placeholder="e.g. React"
                                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                                    />
                                    <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={addTag} aria-label="Add tag">
                                        <FiPlus size={14} />
                                    </button>
                                </div>
                                <div className="admin-tags-input">
                                    {(form.tags || []).map((t, i) => (
                                        <span key={t} className="admin-tag-chip">
                                            {t}
                                            <button type="button" onClick={() => removeTag(i)} aria-label={`Remove ${t}`}>
                                                <FiX size={12} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="admin-modal-actions">
                                <button type="button" className="admin-btn admin-btn-outline" onClick={requestClose}>
                                    Cancel
                                </button>
                                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving}>
                                    {saving ? 'Saving...' : editing ? 'Update' : 'Create'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}