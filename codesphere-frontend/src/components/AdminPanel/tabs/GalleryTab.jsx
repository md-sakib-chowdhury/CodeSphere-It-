import { useState, useEffect } from 'react';
import {
    FiUpload, FiUploadCloud, FiTrash2, FiImage, FiX, FiChevronLeft, FiChevronRight,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';
import './GalleryTab.css';

// Images are stored as base64 text, so keep each one reasonably small.
// If your backend accepts bigger request bodies you can raise this.
const MAX_IMAGE_MB = 3;

// Upload this many images per request, so one big selection never turns
// into a single huge request that the server rejects.
const BATCH_SIZE = 4;

const fileToBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
});

const isUsableImage = (file) => file.type.startsWith('image/') && file.size <= MAX_IMAGE_MB * 1024 * 1024;

export default function GalleryTab() {
    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(null); // { done, total } while uploading
    const [dragging, setDragging] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [lightboxIndex, setLightboxIndex] = useState(null);

    // --- Gallery page banner image ---
    const [bannerImage, setBannerImage] = useState(null);
    const [bannerUploading, setBannerUploading] = useState(false);
    const [bannerRemoving, setBannerRemoving] = useState(false);

    const load = () =>
        api.get('/gallery')
            .then((r) => setImages(r.data))
            .catch(() => toast.error('Could not load gallery images'))
            .finally(() => setLoading(false));

    const loadBanner = () =>
        api.get('/settings/gallery-banner')
            .then((r) => setBannerImage(r.data?.imageUrl || null))
            .catch(() => toast.error('Could not load the banner image'));

    useEffect(() => { load(); loadBanner(); }, []);

    // ---- lightbox: Esc closes, arrow keys move, page behind does not scroll ----
    const isLightboxOpen = lightboxIndex !== null;

    useEffect(() => {
        if (!isLightboxOpen) return;

        const onKey = (e) => {
            if (e.key === 'Escape') setLightboxIndex(null);
            if (e.key === 'ArrowRight') setLightboxIndex((i) => (i + 1) % images.length);
            if (e.key === 'ArrowLeft') setLightboxIndex((i) => (i - 1 + images.length) % images.length);
        };
        window.addEventListener('keydown', onKey);

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
        };
    }, [isLightboxOpen, images.length]);

    // close the lightbox if its image disappeared (for example it was deleted)
    useEffect(() => {
        if (lightboxIndex !== null && lightboxIndex >= images.length) setLightboxIndex(null);
    }, [images.length, lightboxIndex]);

    // ---- uploading (used by the file picker and by drag & drop) ----
    const uploadFiles = async (selected) => {
        if (uploading || !selected.length) return;

        const files = selected.filter(isUsableImage);
        const skipped = selected.length - files.length;
        if (skipped > 0) {
            toast.warning(`${skipped} file skipped (not an image, or over ${MAX_IMAGE_MB} MB)`);
        }
        if (!files.length) return;

        setUploading(true);
        setProgress({ done: 0, total: files.length });
        let uploaded = 0;

        try {
            for (let i = 0; i < files.length; i += BATCH_SIZE) {
                const batch = files.slice(i, i + BATCH_SIZE);
                const base64List = await Promise.all(batch.map(fileToBase64));
                const res = await api.post('/gallery', { images: base64List.map((image) => ({ image })) });

                setImages((prev) => [...res.data, ...prev]);
                uploaded += res.data.length;
                setProgress({ done: Math.min(i + BATCH_SIZE, files.length), total: files.length });
            }
            toast.success(`${uploaded} image(s) uploaded!`);
        } catch {
            toast.error(uploaded > 0 ? `Upload stopped after ${uploaded} image(s)` : 'Upload failed');
        } finally {
            setUploading(false);
            setProgress(null);
        }
    };

    const handleFilesSelected = (e) => {
        const input = e.target;
        const selected = Array.from(input.files || []);
        input.value = ''; // lets the same files be picked again later
        uploadFiles(selected);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragging(false);
        uploadFiles(Array.from(e.dataTransfer?.files || []));
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        if (!uploading) setDragging(true);
    };

    const handleDragLeave = (e) => {
        // ignore moves between the zone's own children
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
    };

    // ---- delete one image ----
    const handleDelete = async (id) => {
        if (!window.confirm('Delete this image?')) return;
        setDeletingId(id);
        try {
            await api.delete(`/gallery/${id}`);
            setImages((prev) => prev.filter((img) => img._id !== id));
            toast.success('Image deleted');
        } catch {
            toast.error('Failed to delete');
        } finally {
            setDeletingId(null);
        }
    };

    // ---- banner ----
    const handleBannerSelected = async (e) => {
        const input = e.target;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;

        if (!isUsableImage(file)) {
            toast.error(`Choose an image file under ${MAX_IMAGE_MB} MB`);
            return;
        }

        setBannerUploading(true);
        try {
            const base64 = await fileToBase64(file);
            const res = await api.put('/settings/gallery-banner', { image: base64 });
            setBannerImage(res.data?.imageUrl || null);
            toast.success('Banner image updated!');
        } catch {
            toast.error('Banner upload failed');
        } finally {
            setBannerUploading(false);
        }
    };

    const handleBannerRemove = async () => {
        if (!window.confirm('Remove the banner image? The default gradient will be used instead.')) return;
        setBannerRemoving(true);
        try {
            await api.delete('/settings/gallery-banner');
            setBannerImage(null);
            toast.success('Banner image removed');
        } catch {
            toast.error('Failed to remove banner image');
        } finally {
            setBannerRemoving(false);
        }
    };

    const percent = progress ? Math.round((progress.done / progress.total) * 100) : 0;
    const current = isLightboxOpen ? images[lightboxIndex] : null;

    return (
        <div className="gl-tab">
            <div className="admin-page-header">
                <div>
                    <h2>Gallery</h2>
                    <p>
                        Upload and manage images shown in the homepage Gallery section and the full Gallery page.
                        {!loading && images.length > 0 && ` ${images.length} image${images.length === 1 ? '' : 's'}.`}
                    </p>
                </div>
                <label
                    className="admin-btn admin-btn-primary"
                    style={{ cursor: uploading ? 'not-allowed' : 'pointer', opacity: uploading ? 0.8 : 1 }}
                >
                    <FiUpload size={15} />{' '}
                    {uploading ? `Uploading ${progress ? `${progress.done}/${progress.total}` : ''}...` : 'Upload Images'}
                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFilesSelected}
                        style={{ display: 'none' }}
                        disabled={uploading}
                    />
                </label>
            </div>

            {/* ---------------- Gallery page banner ---------------- */}
            <div className="admin-card" style={{ marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Gallery Page Banner</h3>
                        <p style={{ margin: '0.25rem 0 0', color: 'var(--gray-500)', fontSize: '0.85rem' }}>
                            Background image shown behind the "Gallery" heading at the top of the full Gallery page. Leave empty to use the default dark gradient.
                        </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                        <label className="admin-btn admin-btn-primary admin-btn-sm" style={{ cursor: 'pointer' }}>
                            <FiUpload size={13} /> {bannerUploading ? 'Uploading...' : bannerImage ? 'Replace Image' : 'Upload Banner'}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleBannerSelected}
                                style={{ display: 'none' }}
                                disabled={bannerUploading}
                            />
                        </label>
                        {bannerImage && (
                            <button
                                type="button"
                                className="admin-btn admin-btn-outline admin-btn-sm"
                                onClick={handleBannerRemove}
                                disabled={bannerRemoving}
                            >
                                <FiTrash2 size={13} /> {bannerRemoving ? 'Removing...' : 'Remove'}
                            </button>
                        )}
                    </div>
                </div>

                {bannerImage ? (
                    <div className="gl-banner-preview">
                        <img src={bannerImage} alt="Gallery banner preview" />
                    </div>
                ) : (
                    <p className="gl-empty">
                        <FiImage size={16} /> No banner image set — default gradient is being used.
                    </p>
                )}
            </div>

            {/* ---------------- Gallery images ---------------- */}
            <div className="admin-card">
                {/* drag & drop area (clicking it opens the file picker too) */}
                <label
                    className={`gl-dropzone ${dragging ? 'dragging' : ''} ${uploading ? 'uploading' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <FiUploadCloud size={26} />
                    {uploading ? (
                        <>
                            <strong>Uploading {progress?.done}/{progress?.total} images...</strong>
                            <div className="gl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
                                <span style={{ width: `${percent}%` }} />
                            </div>
                        </>
                    ) : (
                        <>
                            <strong>{dragging ? 'Drop your images here' : 'Drag & drop images here, or click to browse'}</strong>
                            <small>PNG or JPG, up to {MAX_IMAGE_MB} MB each. You can select many at once.</small>
                        </>
                    )}
                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFilesSelected}
                        style={{ display: 'none' }}
                        disabled={uploading}
                    />
                </label>

                {loading ? (
                    <div className="gl-grid" aria-busy="true">
                        {[0, 1, 2, 3, 4, 5].map((n) => <div key={n} className="gl-skeleton" />)}
                    </div>
                ) : images.length === 0 ? (
                    <p className="gl-empty">
                        <FiImage size={16} /> No images uploaded yet. Drop your first ones above.
                    </p>
                ) : (
                    <div className="gl-grid">
                        {images.map((img, i) => (
                            <div key={img._id} className={`gl-tile ${deletingId === img._id ? 'deleting' : ''}`}>
                                <button
                                    type="button"
                                    className="gl-tile-open"
                                    onClick={() => setLightboxIndex(i)}
                                    aria-label={`View gallery image ${images.length - i} larger`}
                                >
                                    <img src={img.url} alt={`Gallery image ${images.length - i}`} loading="lazy" />
                                </button>
                                <button
                                    type="button"
                                    className="gl-tile-delete"
                                    onClick={() => handleDelete(img._id)}
                                    disabled={deletingId === img._id}
                                    title="Delete image"
                                    aria-label={`Delete gallery image ${images.length - i}`}
                                >
                                    <FiTrash2 size={15} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ---------------- Lightbox ---------------- */}
            {current && (
                <div
                    className="gl-lightbox"
                    onClick={() => setLightboxIndex(null)}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Image preview"
                >
                    <img src={current.url} alt={`Gallery image ${images.length - lightboxIndex}`} onClick={(e) => e.stopPropagation()} />

                    <button type="button" className="gl-lb-btn gl-lb-close" onClick={() => setLightboxIndex(null)} aria-label="Close preview">
                        <FiX size={20} />
                    </button>

                    {images.length > 1 && (
                        <>
                            <button
                                type="button"
                                className="gl-lb-btn gl-lb-prev"
                                onClick={(e) => { e.stopPropagation(); setLightboxIndex((i) => (i - 1 + images.length) % images.length); }}
                                aria-label="Previous image"
                            >
                                <FiChevronLeft size={22} />
                            </button>
                            <button
                                type="button"
                                className="gl-lb-btn gl-lb-next"
                                onClick={(e) => { e.stopPropagation(); setLightboxIndex((i) => (i + 1) % images.length); }}
                                aria-label="Next image"
                            >
                                <FiChevronRight size={22} />
                            </button>
                        </>
                    )}

                    <span className="gl-lb-count">{lightboxIndex + 1} / {images.length}</span>
                </div>
            )}
        </div>
    );
}