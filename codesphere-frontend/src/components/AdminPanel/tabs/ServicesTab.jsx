import { useState, useEffect } from 'react';
import { FiPlus, FiEdit2, FiTrash2, FiX, FiUpload } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';

const ICON_OPTIONS = ['FiCode', 'FiShoppingCart', 'FiLayout', 'FiServer', 'FiCloud', 'FiSmartphone'];
const BENEFIT_ICON_OPTIONS = ['FiZap', 'FiShield', 'FiHeadphones', 'FiCheckCircle', 'FiTrendingUp', 'FiClock'];

// Images are stored as base64 text, so keep them reasonably small.
// If your backend accepts bigger request bodies you can raise this.
const MAX_IMAGE_MB = 3;

const EMPTY = {
    title: '', slug: '', icon: 'FiCode', color: '#2563eb', image: '',
    description: '', body: '', features: [], stack: [], order: 0, isActive: true,
};

const DEFAULT_PAGE_HEADER = {
    heroTitle: 'Our Services',
    heroSubtitle: 'MERN stack development, e-commerce, and custom software — built by a team that ships and stays around to support it.',
    introHeading: 'Software That Fits the Way You Actually Work',
    introText: "AMANAH IT builds full-stack web applications, e-commerce platforms, and custom software using the MERN stack — React, Node.js, Express, and MongoDB. Every project is scoped around a real business problem, not a template. Below is what we handle end-to-end, from the first wireframe to production deployment.",
    heroBgType: 'image',
    heroImage: '',
};

const DEFAULT_BENEFITS = {
    heading: 'Why Work With AMANAH IT',
    subtext: 'Three things clients consistently point to when they come back for a second project.',
    items: [
        { icon: 'FiZap', title: 'Built for Speed', text: 'We ship working software in weeks, not quarters — with clear milestones you can track.' },
        { icon: 'FiShield', title: 'Transparent Process', text: 'Fixed scope, fixed price where possible, and no surprise revisions hidden in the fine print.' },
        { icon: 'FiHeadphones', title: 'Support After Launch', text: "A project isn't done at deployment. We stay reachable for fixes, updates, and questions." },
    ],
};

const DEFAULT_CTA_STRIP = { title: 'Have a project in mind?', buttonText: 'Talk to Us', buttonLink: '/contact' };

const DEFAULT_SERVICES_BOTTOM_CTA = {
    eyebrow: 'Request a Quote',
    heading: 'Need a Custom Solution for Your Business?',
    buttonText: 'Start a Project',
    buttonLink: '/contact',
};

const DEFAULT_PROCESS = {
    heading: 'How We Work',
    steps: [
        { step: '01', title: 'Discovery', text: 'We map out your workflow, users, and constraints before any design or code.' },
        { step: '02', title: 'Design & Build', text: 'Wireframes, then a working build in short, reviewable milestones.' },
        { step: '03', title: 'Test & Launch', text: 'QA across devices, then deployment to production with monitoring in place.' },
        { step: '04', title: 'Support', text: 'We stay reachable after launch for fixes and new features.' },
    ],
};

// Detail-page Benefits — shows right after "How We Work" on /services/:slug.
const DEFAULT_DETAIL_BENEFITS = {
    heading: 'Benefits',
    intro: "In today's fast-paced corporate landscape, modern enterprises must remain agile, responsive, and seamlessly interconnected. Our comprehensive IT Management Services empower you to take absolute control of your technological infrastructure, driving operational efficiency and keeping you ahead of the competition. Discover the strategic advantages of implementing our IT Management Services:",
    items: [
        { icon: 'FiClock', title: 'Proactive Maintenance', text: 'We utilize advanced proactive monitoring to continuously track your systems, resolving potential infrastructure issues before they cause costly downtime.' },
        { icon: 'FiTrendingUp', title: 'Cost Optimization', text: 'Outsourcing your technology management is significantly more cost-effective than hiring, training, and maintaining a full-time, in-house IT department.' },
        { icon: 'FiZap', title: 'Seamless Scalability', text: 'Our flexible IT solutions adapt instantly to your operational needs, helping you effortlessly scale your technology infrastructure as your business grows.' },
        { icon: 'FiShield', title: 'Advanced Cyber Security', text: 'Deliver comprehensive, multi-layered security solutions designed to safeguard your critical data, user endpoints, and networks from evolving cyber threats.' },
        { icon: 'FiCheckCircle', title: 'Elite Technical Expertise', text: 'Gain instant, on-demand access to a dedicated team of certified IT professionals possessing specialized knowledge across diverse technological domains.' },
        { icon: 'FiZap', title: 'Operational Efficiency', text: 'Streamline your internal workflows and eliminate daily technical distractions, allowing your team to focus entirely on driving core business revenue.' },
        { icon: 'FiClock', title: 'Maximized System Uptime', text: 'Through continuous health checks and rapid remote intervention, we maximize your system availability while reducing unexpected disruptions to a minimum.' },
        { icon: 'FiHeadphones', title: '24/7 Dedicated Support', text: 'Benefit from round-the-clock technical support and rapid response times, ensuring critical business issues are resolved swiftly at any hour.' },
        { icon: 'FiTrendingUp', title: 'Intelligent Automation', text: 'Integrate advanced AI workflows and cloud-based automations into your daily systems to accelerate decision-making and eliminate repetitive tasks.' },
    ],
    image: '',
    closingText: "At Amanah IT, we're dedicated to providing top-notch technology solutions that help businesses thrive in today's fast-paced digital world. With tailored solutions and an expert team behind you, you can focus on growing your business while we handle your technology needs. Don't let IT challenges hold you back — contact us today and let's build something great together.",
};

const DEFAULT_SIDEBAR_CTA = {
    heading: 'Need this for your business?',
    text: "Tell us what you're building and we'll get back within a day.",
    buttonText: 'Request a Quote',
    buttonLink: '/contact',
};

const DEFAULT_DETAIL_BOTTOM_CTA = {
    eyebrow: 'Get Started',
    headingPrefix: 'Ready to Build ',
    buttonText: 'Start a Project',
    buttonLink: '/contact',
};

/* ---------------- Helpers ---------------- */

// Reads an image file as base64 with type and size checks.
function readImage(e, onLoad) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    input.value = ''; // lets the same file be picked again

    if (!file.type.startsWith('image/')) return toast.error('Please choose an image file');
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) return toast.error(`Image must be under ${MAX_IMAGE_MB} MB`);

    const reader = new FileReader();
    reader.onload = () => onLoad(reader.result);
    reader.onerror = () => toast.error('Could not read the image');
    reader.readAsDataURL(file);
}

// Builds update / add / remove functions for a list inside a state object.
function listActions(setter, key, blank) {
    const change = (fn) => setter((p) => ({ ...p, [key]: fn(p[key] || [], p) }));
    return {
        update: (i, field, value) => change((l) => l.map((item, n) => (n === i ? { ...item, [field]: value } : item))),
        add: () => change((l, p) => [...l, typeof blank === 'function' ? blank(p) : { ...blank }]),
        remove: (i) => change((l) => l.filter((_, n) => n !== i)),
    };
}

// Label + input (or textarea when `rows` is given) bound to one key of a state object.
// A plain function, not a component, so inputs never lose focus.
function field(state, setState, key, label, { rows, ...props } = {}) {
    const shared = {
        value: state[key] ?? '',
        onChange: (e) => {
            const { value } = e.target;
            setState((p) => ({ ...p, [key]: value }));
        },
        ...props,
    };
    return (
        <div className="admin-form-group">
            <label>{label}</label>
            {rows ? <textarea rows={rows} {...shared} /> : <input {...shared} />}
        </div>
    );
}

const selectStyle = { width: '100%', padding: '0.5rem 0.75rem', borderRadius: 8, border: '1px solid var(--gray-200)', fontSize: '14px' };
const cardBoxStyle = { border: '1px solid var(--gray-200)', borderRadius: 8, padding: '0.75rem', marginBottom: '0.75rem' };
const hintStyle = { color: 'var(--gray-400)', fontSize: 13, marginTop: -8 };
const smallBtn = 'admin-btn admin-btn-outline admin-btn-sm';

function SectionCard({ title, hint, saving, saveLabel, onSave, children }) {
    return (
        <div className="admin-table-wrap" style={{ marginBottom: '2rem', padding: '1.5rem' }}>
            <h3 style={{ marginTop: 0 }}>{title}</h3>
            {hint && <p style={hintStyle}>{hint}</p>}
            <form onSubmit={(e) => { e.preventDefault(); onSave(); }}>
                {children}
                <button type="submit" className="admin-btn admin-btn-primary" disabled={saving} style={{ marginTop: '0.5rem' }}>
                    {saving ? 'Saving...' : saveLabel}
                </button>
            </form>
        </div>
    );
}

function IconSelect({ value, options, onChange }) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} style={selectStyle}>
            {options.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
        </select>
    );
}

function BenefitCardsEditor({ items, actions }) {
    return (
        <div className="admin-form-group">
            <label>Benefit Cards</label>
            {(items || []).map((item, i) => (
                <div key={i} style={cardBoxStyle}>
                    <div className="admin-form-row">
                        <div className="admin-form-group">
                            <label>Icon</label>
                            <IconSelect value={item.icon} options={BENEFIT_ICON_OPTIONS} onChange={(v) => actions.update(i, 'icon', v)} />
                        </div>
                        <div className="admin-form-group">
                            <label>Title</label>
                            <input value={item.title} onChange={(e) => actions.update(i, 'title', e.target.value)} />
                        </div>
                    </div>
                    <div className="admin-form-group">
                        <label>Text</label>
                        <textarea rows="2" value={item.text} onChange={(e) => actions.update(i, 'text', e.target.value)} />
                    </div>
                    <button type="button" className={smallBtn} onClick={() => actions.remove(i)}>
                        <FiTrash2 size={13} /> Remove
                    </button>
                </div>
            ))}
            <button type="button" className={smallBtn} onClick={actions.add}>
                <FiPlus size={14} /> Add Benefit Card
            </button>
        </div>
    );
}

function ImageField({ label, hint, preview, onPick, onRemove, maxWidth = 400 }) {
    return (
        <div className="admin-form-group">
            <label>{label}</label>
            {hint && <p style={{ color: 'var(--gray-400)', fontSize: 13, marginTop: -4, marginBottom: 10 }}>{hint}</p>}
            {preview && (
                <div style={{ marginBottom: 8 }}>
                    <img src={preview} alt="preview" style={{ width: '100%', maxWidth, borderRadius: 8, display: 'block', marginBottom: 6 }} />
                    <button type="button" className={smallBtn} onClick={onRemove}>
                        <FiX size={13} /> Remove Image
                    </button>
                </div>
            )}
            <label className={smallBtn} style={{ width: 'fit-content', cursor: 'pointer' }}>
                <FiUpload size={14} /> Upload Image
                <input type="file" accept="image/*" onChange={(e) => readImage(e, onPick)} style={{ display: 'none' }} />
            </label>
        </div>
    );
}

// Text input + "+" button + removable chips (Features and Tech Stack)
function TagField({ label, placeholder, items, input, setInput, onAdd, onRemove }) {
    return (
        <div className="admin-form-group">
            <label>{label}</label>
            <div className="admin-form-inline-edit" style={{ marginBottom: '0.5rem' }}>
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={placeholder}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), onAdd())}
                />
                <button type="button" className={smallBtn} onClick={onAdd} aria-label="Add">
                    <FiPlus size={14} />
                </button>
            </div>
            <div className="admin-tags-input">
                {(items || []).map((item, i) => (
                    <span key={i} className="admin-tag-chip">
                        {item}
                        <button type="button" onClick={() => onRemove(i)} aria-label={`Remove ${item}`}><FiX size={12} /></button>
                    </span>
                ))}
            </div>
        </div>
    );
}

const withPending = (list = [], text) => (text.trim() ? [...list, text.trim()] : list);

export default function ServicesTab() {
    const [services, setServices] = useState([]);
    const [showModal, setShowModal] = useState(false);
    const [editing, setEditing] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [initialForm, setInitialForm] = useState(EMPTY);
    const [featureInput, setFeatureInput] = useState('');
    const [stackInput, setStackInput] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const [pageHeader, setPageHeader] = useState(DEFAULT_PAGE_HEADER);
    const [benefits, setBenefits] = useState(DEFAULT_BENEFITS);
    const [ctaStrip, setCtaStrip] = useState(DEFAULT_CTA_STRIP);
    const [servicesBottomCta, setServicesBottomCta] = useState(DEFAULT_SERVICES_BOTTOM_CTA);
    const [processData, setProcessData] = useState(DEFAULT_PROCESS);
    const [detailBenefits, setDetailBenefits] = useState(DEFAULT_DETAIL_BENEFITS);
    const [sidebarCta, setSidebarCta] = useState(DEFAULT_SIDEBAR_CTA);
    const [detailBottomCta, setDetailBottomCta] = useState(DEFAULT_DETAIL_BOTTOM_CTA);
    const [sectionsReady, setSectionsReady] = useState(false);
    const [savingKey, setSavingKey] = useState('');

    const load = () =>
        api.get('/services/all')
            .then((r) => setServices(Array.isArray(r.data) ? r.data : []))
            .catch(() => toast.error('Could not load services'))
            .finally(() => setLoading(false));

    const loadSections = () => {
        api.get('/home-sections').then((r) => {
            const d = r.data || {};
            if (d.servicesPageHeader) {
                const nonEmpty = Object.fromEntries(
                    Object.entries(d.servicesPageHeader).filter(([, v]) => v !== '' && v != null)
                );
                setPageHeader((prev) => ({ ...prev, ...nonEmpty }));
            }
            if (d.servicesPageBenefits?.items?.length) setBenefits({ ...DEFAULT_BENEFITS, ...d.servicesPageBenefits });
            if (d.servicesPageCtaStrip) setCtaStrip({ ...DEFAULT_CTA_STRIP, ...d.servicesPageCtaStrip });
            if (d.servicesPageBottomCta) setServicesBottomCta({ ...DEFAULT_SERVICES_BOTTOM_CTA, ...d.servicesPageBottomCta });
            if (d.serviceDetailProcess?.steps?.length) setProcessData({ ...DEFAULT_PROCESS, ...d.serviceDetailProcess });
            if (d.serviceDetailBenefits?.items?.length) setDetailBenefits({ ...DEFAULT_DETAIL_BENEFITS, ...d.serviceDetailBenefits });
            if (d.serviceDetailSidebarCta) setSidebarCta({ ...DEFAULT_SIDEBAR_CTA, ...d.serviceDetailSidebarCta });
            if (d.serviceDetailBottomCta) setDetailBottomCta({ ...DEFAULT_DETAIL_BOTTOM_CTA, ...d.serviceDetailBottomCta });
            setSectionsReady(true);
        }).catch(() => toast.error('Could not load page sections. Saving is locked, please reload.'));
    };

    useEffect(() => { load(); loadSections(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // Close the modal, but ask first if something was changed
    const requestClose = () => {
        if (saving) return;
        const dirty = JSON.stringify(form) !== JSON.stringify(initialForm) || featureInput.trim() || stackInput.trim();
        if (dirty && !window.confirm('Discard your unsaved changes?')) return;
        setShowModal(false);
    };

    // Esc closes the modal
    useEffect(() => {
        if (!showModal) return;
        const onKey = (e) => e.key === 'Escape' && requestClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    // Save one key of /home-sections
    const saveSection = async (key, value, label) => {
        setSavingKey(key);
        try {
            await api.put('/home-sections', { [key]: value });
            toast.success(`${label} updated!`);
        } catch {
            toast.error(`Failed to update ${label}`);
        } finally {
            setSavingKey('');
        }
    };

    const section = (key, value, label) => ({
        saving: savingKey === key,
        onSave: () => saveSection(key, value, label),
    });

    const openModal = (service) => {
        const next = service ? { ...EMPTY, ...service } : EMPTY;
        setEditing(service);
        setForm(next);
        setInitialForm(next);
        setFeatureInput('');
        setStackInput('');
        setShowModal(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        // typed but not yet added tags are saved too
        const payload = {
            ...form,
            features: withPending(form.features, featureInput),
            stack: withPending(form.stack, stackInput),
        };
        try {
            if (editing) {
                await api.put(`/services/${editing._id}`, payload);
                toast.success('Service updated!');
            } else {
                await api.post('/services', payload);
                toast.success('Service added!');
            }
            setShowModal(false);
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Something went wrong');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (service) => {
        if (!window.confirm(`Remove "${service.title}"?`)) return;
        try {
            await api.delete(`/services/${service._id}`);
            toast.success('Service removed');
            load();
        } catch {
            toast.error('Failed to delete');
        }
    };

    const addTag = (key, text, clear) => {
        if (!text.trim()) return;
        setForm((f) => ({ ...f, [key]: withPending(f[key], text) }));
        clear('');
    };
    const removeTag = (key, i) => setForm((f) => ({ ...f, [key]: f[key].filter((_, n) => n !== i) }));

    const benefitList = listActions(setBenefits, 'items', { icon: 'FiZap', title: '', text: '' });
    const detailBenefitList = listActions(setDetailBenefits, 'items', { icon: 'FiCheckCircle', title: '', text: '' });
    const processList = listActions(setProcessData, 'steps', (p) => ({
        step: String((p.steps?.length || 0) + 1).padStart(2, '0'),
        title: '',
        text: '',
    }));

    // Button text + link row, used by every CTA
    const buttonRow = (state, setState) => (
        <div className="admin-form-row">
            {field(state, setState, 'buttonText', 'Button Text')}
            {field(state, setState, 'buttonLink', 'Button Link', { placeholder: '/contact' })}
        </div>
    );

    return (
        <div>
            <div className="admin-page-header">
                <div>
                    <h2>Services</h2>
                    <p>Manage services shown on homepage, /services listing, and each service's detail page.</p>
                </div>
                <button type="button" className="admin-btn admin-btn-primary" onClick={() => openModal(null)}>
                    <FiPlus size={15} /> Add Service
                </button>
            </div>

            {/* ================= SERVICES LIST ================= */}
            <div className="admin-table-wrap" style={{ marginBottom: '2rem' }}>
                {loading ? (
                    <p className="admin-empty">Loading...</p>
                ) : services.length === 0 ? (
                    <p className="admin-empty">No services yet. Add your first one!</p>
                ) : (
                    services.map((s) => (
                        <div key={s._id} className="admin-list-item">
                            <div
                                className="admin-list-thumb"
                                style={{ background: `${s.color}20`, color: s.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 12 }}
                            >
                                {s.icon?.replace('Fi', '') || 'Icon'}
                            </div>
                            <div className="admin-list-info">
                                <div className="admin-list-title">
                                    {s.title} {s.isActive === false && <span style={{ color: 'var(--gray-400)', fontWeight: 400 }}>(hidden)</span>}
                                </div>
                                <div className="admin-list-sub">/{s.slug} · {s.description}</div>
                            </div>
                            <div className="admin-list-actions">
                                <button type="button" className="admin-icon-btn" onClick={() => openModal(s)} aria-label={`Edit ${s.title}`}><FiEdit2 size={15} /></button>
                                <button type="button" className="admin-icon-btn danger" onClick={() => handleDelete(s)} aria-label={`Delete ${s.title}`}><FiTrash2 size={15} /></button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* locked until saved content loads, so defaults can't overwrite it */}
            <fieldset disabled={!sectionsReady} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
                <SectionCard title="Services Page Header (/services)" hint="Hero banner ar intro text — /services page e dekhay."
                    saveLabel="Save Header" {...section('servicesPageHeader', pageHeader, 'Page header')}>
                    {field(pageHeader, setPageHeader, 'heroTitle', 'Hero Title')}
                    {field(pageHeader, setPageHeader, 'heroSubtitle', 'Hero Subtitle', { rows: 2 })}
                    <ImageField
                        label="Hero Image"
                        hint="Shown as the /services page hero background."
                        preview={pageHeader.heroImage}
                        onPick={(data) => setPageHeader((p) => ({ ...p, heroImage: data, heroBgType: 'image' }))}
                        onRemove={() => setPageHeader((p) => ({ ...p, heroImage: '', heroBgType: 'image' }))}
                    />
                    {field(pageHeader, setPageHeader, 'introHeading', 'Intro Heading')}
                    {field(pageHeader, setPageHeader, 'introText', 'Intro Paragraph', { rows: 4 })}
                </SectionCard>

                <SectionCard title="Mid CTA Strip (/services)" hint={'"Have a project in mind?" strip — services grid ar Benefits er majhkhane.'}
                    saveLabel="Save CTA Strip" {...section('servicesPageCtaStrip', ctaStrip, 'CTA strip')}>
                    {field(ctaStrip, setCtaStrip, 'title', 'Title')}
                    {buttonRow(ctaStrip, setCtaStrip)}
                </SectionCard>

                <SectionCard title={'"Why Work With Us" Benefits (/services)'}
                    saveLabel="Save Benefits" {...section('servicesPageBenefits', benefits, 'Benefits section')}>
                    {field(benefits, setBenefits, 'heading', 'Heading')}
                    {field(benefits, setBenefits, 'subtext', 'Subtext', { rows: 2 })}
                    <BenefitCardsEditor items={benefits.items} actions={benefitList} />
                </SectionCard>

                <SectionCard title="Bottom CTA (/services)"
                    saveLabel="Save Bottom CTA" {...section('servicesPageBottomCta', servicesBottomCta, 'Bottom CTA')}>
                    {field(servicesBottomCta, setServicesBottomCta, 'eyebrow', 'Eyebrow Text')}
                    {field(servicesBottomCta, setServicesBottomCta, 'heading', 'Heading')}
                    {buttonRow(servicesBottomCta, setServicesBottomCta)}
                </SectionCard>

                <SectionCard title={'"How We Work" Process (service detail page)'}
                    hint="Shob service detail page e common — proti service alada na, ekbar edit korle shob jaigay change hobe."
                    saveLabel="Save Process" {...section('serviceDetailProcess', processData, 'Process section')}>
                    {field(processData, setProcessData, 'heading', 'Section Heading')}
                    <div className="admin-form-group">
                        <label>Steps</label>
                        {(processData.steps || []).map((step, i) => (
                            <div key={i} style={cardBoxStyle}>
                                <div className="admin-form-row">
                                    <div className="admin-form-group">
                                        <label>Step Number</label>
                                        <input value={step.step} onChange={(e) => processList.update(i, 'step', e.target.value)} placeholder="01" />
                                    </div>
                                    <div className="admin-form-group">
                                        <label>Title</label>
                                        <input value={step.title} onChange={(e) => processList.update(i, 'title', e.target.value)} />
                                    </div>
                                </div>
                                <div className="admin-form-group">
                                    <label>Text</label>
                                    <textarea rows="2" value={step.text} onChange={(e) => processList.update(i, 'text', e.target.value)} />
                                </div>
                                <button type="button" className={smallBtn} onClick={() => processList.remove(i)}>
                                    <FiTrash2 size={13} /> Remove
                                </button>
                            </div>
                        ))}
                        <button type="button" className={smallBtn} onClick={processList.add}>
                            <FiPlus size={14} /> Add Step
                        </button>
                    </div>
                </SectionCard>

                <SectionCard title="Benefits (service detail page)"
                    hint={'"How We Work" er por, ar bottom CTA er age dekhay — shob detail page e common. Heading + intro + card grid + niche ekta optional banner image.'}
                    saveLabel="Save Benefits" {...section('serviceDetailBenefits', detailBenefits, 'Benefits section')}>
                    {field(detailBenefits, setDetailBenefits, 'heading', 'Heading')}
                    {field(detailBenefits, setDetailBenefits, 'intro', 'Intro Paragraph', { rows: 3 })}
                    <BenefitCardsEditor items={detailBenefits.items} actions={detailBenefitList} />
                    <ImageField
                        label="Bottom Banner Image (optional)"
                        preview={detailBenefits.image}
                        onPick={(data) => setDetailBenefits((d) => ({ ...d, image: data }))}
                        onRemove={() => setDetailBenefits((d) => ({ ...d, image: '' }))}
                    />
                    {field(detailBenefits, setDetailBenefits, 'closingText', 'Closing Text (shows right under the banner image, optional)', { rows: 3, placeholder: "At Amanah IT, we're dedicated to..." })}
                </SectionCard>

                <SectionCard title="Sidebar CTA (service detail page)"
                    saveLabel="Save Sidebar CTA" {...section('serviceDetailSidebarCta', sidebarCta, 'Sidebar CTA')}>
                    {field(sidebarCta, setSidebarCta, 'heading', 'Heading')}
                    {field(sidebarCta, setSidebarCta, 'text', 'Text', { rows: 2 })}
                    {buttonRow(sidebarCta, setSidebarCta)}
                </SectionCard>

                <SectionCard title="Bottom CTA (service detail page)"
                    hint={'Heading Prefix er por service title auto add hoy (jemon "Ready to Build " + "Web Application Development" + "?")'}
                    saveLabel="Save Bottom CTA" {...section('serviceDetailBottomCta', detailBottomCta, 'Bottom CTA')}>
                    {field(detailBottomCta, setDetailBottomCta, 'eyebrow', 'Eyebrow Text')}
                    {field(detailBottomCta, setDetailBottomCta, 'headingPrefix', 'Heading Prefix', { placeholder: 'Ready to Build ' })}
                    {buttonRow(detailBottomCta, setDetailBottomCta)}
                </SectionCard>
            </fieldset>

            {/* ================= ADD/EDIT SERVICE MODAL ================= */}
            {showModal && (
                <div className="admin-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && requestClose()}>
                    <div className="admin-modal" role="dialog" aria-modal="true">
                        <div className="admin-modal-header">
                            <h3>{editing ? 'Edit Service' : 'Add Service'}</h3>
                            <button type="button" className="admin-modal-close" onClick={requestClose} aria-label="Close"><FiX size={16} /></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            <div className="admin-form-row">
                                {field(form, setForm, 'title', 'Title', { required: true, placeholder: 'Web Application Development' })}
                                {field(form, setForm, 'slug', 'Slug (URL) — khali rakhle title theke auto toiri hobe', { placeholder: 'web-application-development' })}
                            </div>

                            <div className="admin-form-row">
                                <div className="admin-form-group">
                                    <label>Icon</label>
                                    <IconSelect value={form.icon} options={ICON_OPTIONS} onChange={(v) => setForm((f) => ({ ...f, icon: v }))} />
                                </div>
                                {field(form, setForm, 'color', 'Accent Color', { type: 'color', style: { width: '100%', height: 40, padding: 2, borderRadius: 8, border: '1px solid var(--gray-200)' } })}
                            </div>

                            <ImageField
                                label="Detail Page Hero Image"
                                maxWidth={300}
                                preview={form.image}
                                onPick={(data) => setForm((f) => ({ ...f, image: data }))}
                                onRemove={() => setForm((f) => ({ ...f, image: '' }))}
                            />

                            {field(form, setForm, 'description', 'Description (short — homepage card, listing card, details hero e dekhay)', { rows: 2, required: true, placeholder: 'Custom, full-stack web apps built on the MERN stack.' })}
                            {field(form, setForm, 'body', 'Body (long — shudhu detail page e dekhay)', { rows: 4, placeholder: 'Full paragraph describing the service in detail...' })}

                            <TagField
                                label={'Features (homepage card + listing + "What\'s Included")'}
                                placeholder="e.g. React front-ends with fast interfaces"
                                items={form.features}
                                input={featureInput}
                                setInput={setFeatureInput}
                                onAdd={() => addTag('features', featureInput, setFeatureInput)}
                                onRemove={(i) => removeTag('features', i)}
                            />
                            <TagField
                                label={'Tech Stack Tags (shudhu detail page "Built With")'}
                                placeholder="e.g. React"
                                items={form.stack}
                                input={stackInput}
                                setInput={setStackInput}
                                onAdd={() => addTag('stack', stackInput, setStackInput)}
                                onRemove={(i) => removeTag('stack', i)}
                            />

                            <div className="admin-form-row">
                                <div className="admin-form-group">
                                    <label>Order (choto number age dekhabe)</label>
                                    <input type="number" value={form.order} onChange={(e) => setForm((f) => ({ ...f, order: Number(e.target.value) }))} />
                                </div>
                                <div className="admin-form-group" style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 24 }}>
                                    <input type="checkbox" id="svc-active" checked={!!form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} />
                                    <label htmlFor="svc-active" style={{ margin: 0 }}>Visible on website</label>
                                </div>
                            </div>

                            <div className="admin-modal-actions">
                                <button type="button" className="admin-btn admin-btn-outline" onClick={requestClose}>Cancel</button>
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