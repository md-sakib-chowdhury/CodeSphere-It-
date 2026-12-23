import { useState, useEffect, useId } from 'react';
import { FiSave, FiPlus, FiTrash2, FiUpload, FiEdit2 } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';

// Images are stored as base64 text inside one big JSON save, so keep them small.
// If your backend accepts bigger request bodies you can raise this.
const MAX_IMAGE_MB = 2;

const TONE_LABELS = {
    1: 'Tone 1 (Blue-Green)',
    2: 'Tone 2 (Deep Blue)',
    3: 'Tone 3 (Teal)',
    4: 'Tone 4 (Cyan-Green)',
};
const TONE_COLORS = ['#2563eb', '#0891b2', '#059669', '#7c3aed'];

const EMPTY_DATA = {
    whatWeOffer: { label: '', title: '', subtext: '', image: '', btnText: '' },
    keyCompetency: { label: '', title: '', subtext: '', image: '', caption: '', skills: [] },
    whyChooseUs: { label: '', title: '', subtext: '', btnText: '', images: [] },
    latestActivities: { label: '', title: '', btnText: '', cards: [] },
    testimonialsHeader: { label: '', titlePrefix: '', titleHighlight: '', titleSuffix: '' },
    teamHeader: { label: '', title: '', subtext: '', executiveGroupTitle: '', coreGroupTitle: '' },
    servicesHeader: { label: '', titlePrefix: '', titleHighlight: '', subtext: '' },
    portfolioHeader: { label: '', titlePrefix: '', titleHighlight: '', subtext: '' },
    statsCards: [],
};

// The four "header text only" sections are identical in structure, so they are
// described here and rendered by one loop. `rows` = fields grouped per row.
const HEADER_SECTIONS = [
    {
        key: 'testimonialsHeader',
        title: 'Testimonials Header',
        note: 'Note: actual reviews "Testimonials" tab theke manage hoy — eikhane shudhu header text. Title tin ta part e bhaga (highlight part-ta gradient color e dekhabe).',
        rows: [
            [{ name: 'label', label: 'Label' }],
            [
                { name: 'titlePrefix', label: 'Title — Prefix', placeholder: 'What Our ' },
                { name: 'titleHighlight', label: 'Title — Highlighted Part', placeholder: 'Clients Say' },
                { name: 'titleSuffix', label: 'Title — Suffix', placeholder: ' About Us' },
            ],
        ],
    },
    {
        key: 'teamHeader',
        title: 'Team Section Header',
        note: 'Note: actual team members "Team" tab theke manage hoy — eikhane shudhu header text ar group titles.',
        rows: [
            [{ name: 'label', label: 'Label' }, { name: 'title', label: 'Title' }],
            [{ name: 'subtext', label: 'Subtext', rows: 2 }],
            [
                { name: 'executiveGroupTitle', label: 'Executive Group Title', placeholder: 'Executive Leader' },
                { name: 'coreGroupTitle', label: 'Core Team Group Title', placeholder: 'Core Team' },
            ],
        ],
    },
    {
        key: 'servicesHeader',
        title: 'Services Section Header',
        note: 'Note: actual services list "Services" tab theke manage hoy — eikhane shudhu header text.',
        rows: [
            [{ name: 'label', label: 'Label' }],
            [
                { name: 'titlePrefix', label: 'Title — Prefix', placeholder: 'Services That ' },
                { name: 'titleHighlight', label: 'Title — Highlighted Part', placeholder: 'Drive Results' },
            ],
            [{ name: 'subtext', label: 'Subtext', rows: 2 }],
        ],
    },
    {
        key: 'portfolioHeader',
        title: 'Portfolio Section Header',
        note: 'Note: actual projects "Portfolio" tab theke manage hoy — eikhane shudhu header text.',
        rows: [
            [{ name: 'label', label: 'Label' }],
            [
                { name: 'titlePrefix', label: 'Title — Prefix', placeholder: 'Recent ' },
                { name: 'titleHighlight', label: 'Title — Highlighted Part', placeholder: 'Projects' },
            ],
            [{ name: 'subtext', label: 'Subtext', rows: 2 }],
        ],
    },
];

const cardTitleStyle = { fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem', color: 'var(--gray-900)' };
const noteStyle = { fontSize: '12px', color: 'var(--gray-500)', marginBottom: '0.75rem' };
const innerCardStyle = { marginBottom: '0.75rem', background: 'var(--gray-50)' };

// Merge what the server returned with the defaults, section by section, so a
// missing section or list never becomes undefined. Unknown keys (for example the
// sections edited in the Services tab) are kept exactly as they came.
function withDefaults(incoming = {}) {
    const out = { ...EMPTY_DATA, ...incoming };
    Object.keys(EMPTY_DATA).forEach((key) => {
        const base = EMPTY_DATA[key];
        if (Array.isArray(base)) {
            out[key] = Array.isArray(incoming[key]) ? incoming[key] : base;
        } else {
            out[key] = { ...base, ...(incoming[key] || {}) };
        }
    });
    return out;
}

// Reads an image file as base64 with type and size checks.
// Also clears the input so the same file can be picked again later.
function readImage(e, onLoad) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        toast.error('Shudhu image file select koro');
        input.value = '';
        return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        toast.error(`Image ${MAX_IMAGE_MB} MB er cheye choto hote hobe`);
        input.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = () => onLoad(reader.result);
    reader.onerror = () => toast.error('Image porte pari ni');
    reader.readAsDataURL(file);
    input.value = '';
}

/* ------------------------------------------------------------------
   Small presentational helpers (they only remove repeated markup)
   ------------------------------------------------------------------ */

function Card({ title, children, style }) {
    return (
        <div className="admin-card" style={{ marginBottom: '1.5rem', ...style }}>
            {title && <h3 style={cardTitleStyle}>{title}</h3>}
            {children}
        </div>
    );
}

function Note({ children }) {
    return <p style={noteStyle}>{children}</p>;
}

function Row({ children }) {
    return <div className="admin-form-row">{children}</div>;
}

// Label + input (or textarea when `rows` is given)
function Field({ label, value, onChange, placeholder, rows, type = 'text', ...rest }) {
    const id = useId();
    return (
        <div className="admin-form-group">
            <label htmlFor={id}>{label}</label>
            {rows ? (
                <textarea id={id} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} {...rest} />
            ) : (
                <input id={id} type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} {...rest} />
            )}
        </div>
    );
}

// Preview + Upload / Change + Remove
function ImageField({ label, value, onChange, previewWidth = 120 }) {
    return (
        <div className="admin-form-group">
            {label && <label>{label}</label>}
            {value && (
                <img src={value} alt="Preview" style={{ width: previewWidth, borderRadius: 8, marginBottom: 8, display: 'block' }} />
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
                <label className="admin-btn admin-btn-outline admin-btn-sm" style={{ width: 'fit-content', cursor: 'pointer' }}>
                    <FiUpload size={14} /> {value ? 'Change Image' : 'Upload Image'}
                    <input type="file" accept="image/*" onChange={(e) => readImage(e, onChange)} style={{ display: 'none' }} />
                </label>
                {value && (
                    <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={() => onChange('')}>
                        <FiTrash2 size={14} /> Remove
                    </button>
                )}
            </div>
        </div>
    );
}

// Title on the left, an "Add" button on the right
function ListHeader({ title, actionLabel, onAction }) {
    return (
        <div className="admin-page-header" style={{ marginBottom: '0.5rem' }}>
            <label style={{ fontWeight: 600 }}>{title}</label>
            <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={onAction}>
                <FiPlus size={14} /> {actionLabel}
            </button>
        </div>
    );
}

export default function HomeSectionsTab() {
    const [data, setData] = useState(EMPTY_DATA);
    const [loaded, setLoaded] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [editingStatIdx, setEditingStatIdx] = useState(null);

    const load = () => {
        setLoadError(false);
        api.get('/home-sections')
            .then((r) => {
                setData(withDefaults(r.data));
                setLoaded(true);
            })
            .catch(() => setLoadError(true));
    };

    useEffect(() => {
        load();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // warn before leaving the page with unsaved edits
    useEffect(() => {
        if (!dirty) return;
        const onBeforeUnload = (e) => {
            e.preventDefault();
            e.returnValue = '';
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty]);

    const handleSave = async () => {
        setSaving(true);
        try {
            // a percentage field can be blank while typing, but is always saved as a number
            const skills = data.keyCompetency.skills.map((s) => ({ ...s, value: Number(s.value) || 0 }));
            const res = await api.put('/home-sections', { ...data, keyCompetency: { ...data.keyCompetency, skills } });
            setData(withDefaults(res.data)); // refresh with the saved (uploaded image) values
            setDirty(false);
            toast.success('Homepage sections updated!');
        } catch {
            toast.error('Failed to update');
        } finally {
            setSaving(false);
        }
    };

    // Ctrl/Cmd + S saves
    useEffect(() => {
        const onKey = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                if (loaded && dirty && !saving) handleSave();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    // ---- state helpers: every change is immutable and marks the form as edited ----

    // change one field of a section:  setField('whatWeOffer', 'label', 'x')
    const setField = (section, field, value) => {
        setData((d) => ({ ...d, [section]: { ...d[section], [field]: value } }));
        setDirty(true);
    };

    // change a list that lives inside a section (skills, images, cards)
    const updateSectionList = (section, listKey, fn) => {
        setData((d) => ({ ...d, [section]: { ...d[section], [listKey]: fn(d[section]?.[listKey] || []) } }));
        setDirty(true);
    };

    // change the top-level stats list
    const updateStats = (fn) => {
        setData((d) => ({ ...d, statsCards: fn(d.statsCards || []) }));
        setDirty(true);
    };

    const setAt = (list, idx, change) => list.map((item, i) => (i === idx ? { ...item, ...change } : item));

    // ---------- Key Competency skills ----------
    const updateSkill = (idx, field, value) => {
        const next = field !== 'value' || value === '' ? value : Math.min(100, Math.max(0, Number(value) || 0));
        updateSectionList('keyCompetency', 'skills', (l) => setAt(l, idx, { [field]: next }));
    };
    const addSkill = () => updateSectionList('keyCompetency', 'skills', (l) => [...l, { label: '', value: 90 }]);
    const removeSkill = (idx) => updateSectionList('keyCompetency', 'skills', (l) => l.filter((_, i) => i !== idx));

    // ---------- Why Choose Us images ----------
    const updateWCUImage = (idx, field, value) => updateSectionList('whyChooseUs', 'images', (l) => setAt(l, idx, { [field]: value }));
    const addWCUImage = () => updateSectionList('whyChooseUs', 'images', (l) => [...l, { url: '', caption: '' }]);
    const removeWCUImage = (idx) => updateSectionList('whyChooseUs', 'images', (l) => l.filter((_, i) => i !== idx));

    // ---------- Latest Activities cards ----------
    const updateLACard = (idx, field, value) => updateSectionList('latestActivities', 'cards', (l) => setAt(l, idx, { [field]: value }));
    const addLACard = () =>
        updateSectionList('latestActivities', 'cards', (l) => [...l, { image: '', tag: 'News', title: '', excerpt: '', date: '' }]);
    const removeLACard = (idx) => updateSectionList('latestActivities', 'cards', (l) => l.filter((_, i) => i !== idx));

    // ---------- Stats cards ----------
    const updateStatCard = (idx, field, value) => updateStats((l) => setAt(l, idx, { [field]: value }));
    const addStatCard = () => {
        const newIndex = data.statsCards.length;
        updateStats((l) => [...l, { value: '', label: '', desc: '', tone: 1 }]);
        setEditingStatIdx(newIndex);
    };
    const removeStatCard = (idx) => {
        updateStats((l) => l.filter((_, i) => i !== idx));
        // keep the open editor pointing at the right card after a removal
        setEditingStatIdx((current) => {
            if (current === null) return null;
            if (current === idx) return null;
            return current > idx ? current - 1 : current;
        });
    };

    const wwo = data.whatWeOffer;
    const kc = data.keyCompetency;
    const wcu = data.whyChooseUs;
    const la = data.latestActivities;
    const editingStat = editingStatIdx !== null ? data.statsCards[editingStatIdx] : null;

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h2>Homepage Sections</h2>
                    <p>Edit What We Offer, Key Competency, Why Choose Us, Latest Activities, section headers and stats cards.</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    {dirty && <span style={{ fontSize: '12px', color: 'var(--blue-600)' }}>Unsaved changes</span>}
                    {/* disabled until the saved settings have loaded, so a failed load can never overwrite them with blanks */}
                    <button type="button" className="admin-btn admin-btn-primary" onClick={handleSave} disabled={saving || !loaded}>
                        <FiSave size={15} /> {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                </div>
            </div>

            {loadError && (
                <div className="admin-card" role="alert" style={{ marginBottom: '1.5rem' }}>
                    <p style={noteStyle}>Could not load homepage sections.</p>
                    <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={load}>
                        Try again
                    </button>
                </div>
            )}

            {/* locked while loading or saving, so the server response can't overwrite fresh typing */}
            <fieldset disabled={saving || !loaded} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
                {/* WHAT WE OFFER */}
                <Card title="What We Offer Section">
                    <Note>Note: er 4 ta service item "Services" tab theke ashe automatically — alada edit korar dorkar nei.</Note>
                    <Row>
                        <Field label="Label" value={wwo.label} onChange={(v) => setField('whatWeOffer', 'label', v)} />
                        <Field label="Button Text" value={wwo.btnText} onChange={(v) => setField('whatWeOffer', 'btnText', v)} />
                    </Row>
                    <Field label="Title" value={wwo.title} onChange={(v) => setField('whatWeOffer', 'title', v)} />
                    <Field label="Subtext" rows="2" value={wwo.subtext} onChange={(v) => setField('whatWeOffer', 'subtext', v)} />
                    <ImageField label="Image" value={wwo.image} onChange={(v) => setField('whatWeOffer', 'image', v)} />
                </Card>

                {/* KEY COMPETENCY */}
                <Card title="Key Competency Section">
                    <Field label="Label" value={kc.label} onChange={(v) => setField('keyCompetency', 'label', v)} />
                    <Field label="Title" value={kc.title} onChange={(v) => setField('keyCompetency', 'title', v)} />
                    <Field label="Subtext" rows="2" value={kc.subtext} onChange={(v) => setField('keyCompetency', 'subtext', v)} />
                    <Field
                        label="Image Caption"
                        value={kc.caption}
                        onChange={(v) => setField('keyCompetency', 'caption', v)}
                        placeholder="2+ years of combined experience in this field"
                    />
                    <ImageField label="Image" value={kc.image} onChange={(v) => setField('keyCompetency', 'image', v)} />

                    <div style={{ marginTop: '1rem' }}>
                        <ListHeader title="Skill Circles" actionLabel="Add" onAction={addSkill} />
                        {kc.skills.map((s, i) => (
                            <div key={i} className="admin-form-row" style={{ marginBottom: '0.5rem', alignItems: 'end' }}>
                                <Field label="Skill Name" value={s.label} onChange={(v) => updateSkill(i, 'label', v)} placeholder="Web Development" />
                                <Field
                                    label="Percentage (%)"
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={s.value}
                                    onChange={(v) => updateSkill(i, 'value', v)}
                                />
                                <button
                                    type="button"
                                    className="admin-btn admin-btn-outline admin-btn-sm"
                                    onClick={() => removeSkill(i)}
                                    aria-label={`Remove ${s.label || 'skill'}`}
                                >
                                    <FiTrash2 size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* WHY CHOOSE US */}
                <Card title="Why Choose Us Section">
                    <Row>
                        <Field label="Label" value={wcu.label} onChange={(v) => setField('whyChooseUs', 'label', v)} />
                        <Field label="Button Text" value={wcu.btnText} onChange={(v) => setField('whyChooseUs', 'btnText', v)} />
                    </Row>
                    <Field label="Title" value={wcu.title} onChange={(v) => setField('whyChooseUs', 'title', v)} />
                    <Field label="Subtext" rows="2" value={wcu.subtext} onChange={(v) => setField('whyChooseUs', 'subtext', v)} />

                    <div style={{ marginTop: '1rem' }}>
                        <ListHeader title="Two Images" actionLabel="Add Image" onAction={addWCUImage} />
                        {wcu.images.length === 0 && (
                            <p style={{ fontSize: '13px', color: 'var(--gray-400)', padding: '0.25rem 0 0.5rem' }}>
                                Kono image slot nei — "Add Image" e click kore shuru koro.
                            </p>
                        )}
                        {wcu.images.map((img, i) => (
                            <div key={i} className="admin-card" style={innerCardStyle}>
                                <ImageField value={img.url} onChange={(v) => updateWCUImage(i, 'url', v)} />
                                <Field
                                    label="Caption"
                                    value={img.caption}
                                    onChange={(v) => updateWCUImage(i, 'caption', v)}
                                    placeholder="Professional Strategy"
                                />
                                <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={() => removeWCUImage(i)}>
                                    <FiTrash2 size={14} /> Remove slot
                                </button>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* LATEST ACTIVITIES */}
                <Card title="Latest Activities Header">
                    <Note>
                        Note: eikhane shudhu Homepage er "Latest Activities" section (3 card, dark band) control hoy. Blog/Articles tab er data alada, touch hoy na.
                    </Note>
                    <Row>
                        <Field label="Label" value={la.label} onChange={(v) => setField('latestActivities', 'label', v)} />
                        <Field label="Button Text" value={la.btnText} onChange={(v) => setField('latestActivities', 'btnText', v)} />
                    </Row>
                    <Field label="Title" value={la.title} onChange={(v) => setField('latestActivities', 'title', v)} />

                    <div style={{ marginTop: '1.25rem' }}>
                        <ListHeader title="Cards (Homepage e dekhano 3 ta card)" actionLabel="Add Card" onAction={addLACard} />
                        <Note>
                            Card e click korle ba "Learn More" e click korle age moto "Latest Articles" full page e-i niye jabe — eta change hoy na.
                        </Note>

                        {la.cards.length === 0 && (
                            <p style={{ fontSize: '13px', color: 'var(--gray-400)', padding: '0.5rem 0' }}>
                                Kono card nei — "Add Card" e click kore shuru koro.
                            </p>
                        )}

                        {la.cards.map((c, i) => (
                            <div key={i} className="admin-card" style={innerCardStyle}>
                                <ImageField value={c.image} onChange={(v) => updateLACard(i, 'image', v)} previewWidth={140} />
                                <Row>
                                    <Field label="Tag (chhoto badge)" value={c.tag} onChange={(v) => updateLACard(i, 'tag', v)} placeholder="Security" />
                                    <Field label="Date (display text)" value={c.date} onChange={(v) => updateLACard(i, 'date', v)} placeholder="Jul 11, 2026" />
                                </Row>
                                <Field
                                    label="Title"
                                    value={c.title}
                                    onChange={(v) => updateLACard(i, 'title', v)}
                                    placeholder="Securing Your Web App: A Practical Checklist"
                                />
                                <Field
                                    label="Excerpt"
                                    rows="2"
                                    value={c.excerpt}
                                    onChange={(v) => updateLACard(i, 'excerpt', v)}
                                    placeholder="JWT auth, input validation, rate limiting..."
                                />
                                <button type="button" className="admin-btn admin-btn-outline admin-btn-sm" onClick={() => removeLACard(i)}>
                                    <FiTrash2 size={14} /> Remove
                                </button>
                            </div>
                        ))}
                    </div>
                </Card>

                {/* TESTIMONIALS / TEAM / SERVICES / PORTFOLIO HEADERS (built from HEADER_SECTIONS) */}
                {HEADER_SECTIONS.map((section) => (
                    <Card key={section.key} title={section.title}>
                        <Note>{section.note}</Note>
                        {section.rows.map((row) => {
                            const fields = row.map((f) => (
                                <Field
                                    key={f.name}
                                    label={f.label}
                                    rows={f.rows}
                                    placeholder={f.placeholder}
                                    value={data[section.key][f.name]}
                                    onChange={(v) => setField(section.key, f.name, v)}
                                />
                            ));
                            // a lone field sits on its own, several share a row
                            return row.length > 1 ? <Row key={row[0].name}>{fields}</Row> : fields;
                        })}
                    </Card>
                ))}

                {/* STATS CARDS — compact list, one card edited at a time */}
                <Card>
                    <div className="admin-page-header" style={{ marginBottom: '0.5rem' }}>
                        <div>
                            <h3 style={{ ...cardTitleStyle, margin: 0 }}>Stats Cards (dark band)</h3>
                            <p style={{ fontSize: '12px', color: 'var(--gray-500)', margin: '4px 0 0' }}>
                                Jotota khushi card add/remove korte paro — website e same design e dekhabe.
                            </p>
                        </div>
                        <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={addStatCard}>
                            <FiPlus size={14} /> Add Card
                        </button>
                    </div>

                    {data.statsCards.length === 0 && (
                        <p style={{ fontSize: '13px', color: 'var(--gray-400)', padding: '1rem 0' }}>
                            Kono card nei — "Add Card" e click kore shuru koro.
                        </p>
                    )}

                    {data.statsCards.map((c, i) => (
                        <div
                            key={i}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '0.75rem 0',
                                borderBottom: i !== data.statsCards.length - 1 ? '1px solid var(--gray-100)' : 'none',
                                gap: '1rem',
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: 0 }}>
                                <div
                                    style={{
                                        width: 42, height: 42, borderRadius: 8, flexShrink: 0,
                                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontWeight: 700, fontSize: '13px', color: '#fff',
                                        background: TONE_COLORS[(c.tone || 1) - 1] || TONE_COLORS[0],
                                    }}
                                >
                                    {c.value ? String(c.value).slice(0, 4) : '—'}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                    <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--gray-900)' }}>
                                        {c.label || 'Untitled Card'}
                                    </div>
                                    <div
                                        style={{
                                            fontSize: '12px', color: 'var(--gray-500)',
                                            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 480,
                                        }}
                                    >
                                        {c.desc || 'No description'} · {TONE_LABELS[c.tone || 1]}
                                    </div>
                                </div>
                            </div>

                            <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                                <button
                                    type="button"
                                    className="admin-btn admin-btn-outline admin-btn-sm"
                                    onClick={() => setEditingStatIdx(editingStatIdx === i ? null : i)}
                                    title="Edit"
                                    aria-label={`Edit ${c.label || 'card'}`}
                                >
                                    <FiEdit2 size={14} />
                                </button>
                                <button
                                    type="button"
                                    className="admin-btn admin-btn-outline admin-btn-sm"
                                    onClick={() => removeStatCard(i)}
                                    title="Delete"
                                    aria-label={`Delete ${c.label || 'card'}`}
                                >
                                    <FiTrash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))}

                    {/* Inline edit form — only for the card that is currently selected */}
                    {editingStat && (
                        <div className="admin-card" style={{ marginTop: '1rem', background: 'var(--gray-50)' }}>
                            <h4 style={{ fontSize: '13px', fontWeight: 600, marginBottom: '0.75rem', color: 'var(--gray-700)' }}>
                                Editing Card #{editingStatIdx + 1}
                            </h4>
                            <Row>
                                <Field
                                    label="Value (big number)"
                                    value={editingStat.value}
                                    onChange={(v) => updateStatCard(editingStatIdx, 'value', v)}
                                    placeholder="28+"
                                />
                                <Field
                                    label="Label"
                                    value={editingStat.label}
                                    onChange={(v) => updateStatCard(editingStatIdx, 'label', v)}
                                    placeholder="Projects Built"
                                />
                            </Row>
                            <Field
                                label="Description"
                                value={editingStat.desc}
                                onChange={(v) => updateStatCard(editingStatIdx, 'desc', v)}
                                placeholder="Real-world MERN stack projects shipped and deployed."
                            />
                            <div className="admin-form-group">
                                <label htmlFor="stat-tone">Color Tone</label>
                                <select
                                    id="stat-tone"
                                    value={editingStat.tone || 1}
                                    onChange={(e) => updateStatCard(editingStatIdx, 'tone', Number(e.target.value))}
                                    style={{ width: '100%', padding: '0.5rem 0.75rem', borderRadius: 8, border: '1px solid var(--gray-200)', fontSize: '14px' }}
                                >
                                    {Object.entries(TONE_LABELS).map(([tone, label]) => (
                                        <option key={tone} value={tone}>{label}</option>
                                    ))}
                                </select>
                            </div>
                            <button type="button" className="admin-btn admin-btn-primary admin-btn-sm" onClick={() => setEditingStatIdx(null)}>
                                Done
                            </button>
                        </div>
                    )}
                </Card>
            </fieldset>
        </div>
    );
}