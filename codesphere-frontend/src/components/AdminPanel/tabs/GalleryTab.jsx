import { useState, useEffect } from 'react';
import { FiUpload, FiTrash2, FiImage } from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';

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

const emptyStyle = { color: 'var(--gray-500)', display: 'flex', alignItems: 'center', gap: 6, margin: 0 };

export default function GalleryTab() {
    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(null); // { done, total } while uploading
    const [deletingId, setDeletingId] = useState(null);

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

    const handleFilesSelected = async (e) => {
        const input = e.target;
        const selected = Array.from(input.files || []);
        input.value = ''; // lets the same files be picked again later
        if (!selected.length) return;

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

    const uploadLabel = uploading
        ? `Uploading ${progress ? `${progress.done}/${progress.total}` : ''}...`
        : 'Upload Images';

    return (
        <div>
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
                    <FiUpload size={15} /> {uploadLabel}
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

            {/* Gallery page banner image */}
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
                    <div style={{ borderRadius: 8, overflow: 'hidden', border: '1px solid var(--gray-200)', maxWidth: 480 }}>
                        <img src={bannerImage} alt="Gallery banner preview" style={{ width: '100%', height: 160, objectFit: 'cover', display: 'block' }} />
                    </div>
                ) : (
                    <p style={emptyStyle}>
                        <FiImage size={16} /> No banner image set — default gradient is being used.
                    </p>
                )}
            </div>

            <div className="admin-card">
                {loading ? (
                    <p style={emptyStyle}>Loading...</p>
                ) : images.length === 0 ? (
                    <p style={emptyStyle}>
                        <FiImage size={16} /> No images uploaded yet. Use "Upload Images" to add your first ones.
                    </p>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '1rem' }}>
                        {images.map((img, i) => (
                            <div
                                key={img._id}
                                style={{
                                    position: 'relative',
                                    borderRadius: 8,
                                    overflow: 'hidden',
                                    border: '1px solid var(--gray-200)',
                                    opacity: deletingId === img._id ? 0.5 : 1,
                                    transition: 'opacity 0.2s ease',
                                }}
                            >
                                <img
                                    src={img.url}
                                    alt={`Gallery image ${images.length - i}`}
                                    loading="lazy"
                                    style={{ width: '100%', height: 120, objectFit: 'cover', display: 'block' }}
                                />
                                <button
                                    type="button"
                                    className="admin-btn admin-btn-outline admin-btn-sm"
                                    onClick={() => handleDelete(img._id)}
                                    disabled={deletingId === img._id}
                                    style={{ position: 'absolute', top: 6, right: 6, background: '#fff' }}
                                    aria-label={`Delete gallery image ${images.length - i}`}
                                >
                                    <FiTrash2 size={13} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}