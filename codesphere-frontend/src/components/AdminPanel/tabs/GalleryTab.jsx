
import { useState, useEffect, useCallback } from 'react';
import {
    FiUpload,
    FiUploadCloud,
    FiTrash2,
    FiImage,
    FiX,
    FiChevronLeft,
    FiChevronRight,
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import api from '../../../utils/api';
import './GalleryTab.css';

const MAX_IMAGE_MB = 3;
const BATCH_SIZE = 4;

const fileToBase64 = (file) =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read image'));

        reader.readAsDataURL(file);
    });

const isUsableImage = (file) =>
    file?.type?.startsWith('image/') &&
    file.size <= MAX_IMAGE_MB * 1024 * 1024;

export default function GalleryTab() {
    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(null);
    const [dragging, setDragging] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [lightboxIndex, setLightboxIndex] = useState(null);

    // Gallery banner
    const [bannerImage, setBannerImage] = useState(null);
    const [bannerUploading, setBannerUploading] = useState(false);
    const [bannerRemoving, setBannerRemoving] = useState(false);

    // Load gallery images
    const load = useCallback(async () => {
        try {
            const res = await api.get('/gallery');
            setImages(Array.isArray(res.data) ? res.data : []);
        } catch (error) {
            toast.error('Could not load gallery images');
        } finally {
            setLoading(false);
        }
    }, []);

    // Load gallery banner
    const loadBanner = useCallback(async () => {
        try {
            const res = await api.get('/settings/gallery-banner');
            setBannerImage(res.data?.imageUrl || null);
        } catch (error) {
            toast.error('Could not load the banner image');
        }
    }, []);

    useEffect(() => {
        load();
        loadBanner();
    }, [load, loadBanner]);

    // Lightbox
    const isLightboxOpen = lightboxIndex !== null;

    const closeLightbox = useCallback(() => {
        setLightboxIndex(null);
    }, []);

    const showPrevious = useCallback(() => {
        setLightboxIndex((index) =>
            index === null
                ? null
                : (index - 1 + images.length) % images.length
        );
    }, [images.length]);

    const showNext = useCallback(() => {
        setLightboxIndex((index) =>
            index === null
                ? null
                : (index + 1) % images.length
        );
    }, [images.length]);

    useEffect(() => {
        if (!isLightboxOpen) return;

        const previousOverflow = document.body.style.overflow;

        const onKeyDown = (e) => {
            if (e.key === 'Escape') closeLightbox();
            if (e.key === 'ArrowRight') showNext();
            if (e.key === 'ArrowLeft') showPrevious();
        };

        window.addEventListener('keydown', onKeyDown);
        document.body.style.overflow = 'hidden';

        return () => {
            window.removeEventListener('keydown', onKeyDown);
            document.body.style.overflow = previousOverflow;
        };
    }, [isLightboxOpen, closeLightbox, showNext, showPrevious]);

    // Close lightbox if selected image is deleted
    useEffect(() => {
        if (
            lightboxIndex !== null &&
            lightboxIndex >= images.length
        ) {
            closeLightbox();
        }
    }, [images.length, lightboxIndex, closeLightbox]);

    // Upload gallery images
    const uploadFiles = async (selected) => {
        if (uploading || !selected.length) return;

        const files = selected.filter(isUsableImage);
        const skipped = selected.length - files.length;

        if (skipped > 0) {
            toast.warning(
                `${skipped} file(s) skipped. Only images under ${MAX_IMAGE_MB} MB are allowed.`
            );
        }

        if (!files.length) return;

        setUploading(true);
        setProgress({ done: 0, total: files.length });

        let uploaded = 0;

        try {
            for (let i = 0; i < files.length; i += BATCH_SIZE) {
                const batch = files.slice(i, i + BATCH_SIZE);

                const base64List = await Promise.all(
                    batch.map(fileToBase64)
                );

                const res = await api.post('/gallery', {
                    images: base64List.map((image) => ({ image })),
                });

                const newImages = Array.isArray(res.data)
                    ? res.data
                    : [];

                setImages((prev) => [...newImages, ...prev]);

                uploaded += newImages.length;

                setProgress({
                    done: Math.min(i + batch.length, files.length),
                    total: files.length,
                });
            }

            toast.success(`${uploaded} image(s) uploaded successfully!`);
        } catch (error) {
            toast.error(
                uploaded > 0
                    ? `Upload stopped after ${uploaded} image(s)`
                    : 'Image upload failed'
            );
        } finally {
            setUploading(false);
            setProgress(null);
        }
    };

    const handleFilesSelected = (e) => {
        const input = e.target;
        const selected = Array.from(input.files || []);

        input.value = '';
        uploadFiles(selected);
    };

    // Drag and drop
    const handleDrop = (e) => {
        e.preventDefault();
        setDragging(false);

        if (uploading) return;

        uploadFiles(Array.from(e.dataTransfer?.files || []));
    };

    const handleDragOver = (e) => {
        e.preventDefault();

        if (!uploading) {
            setDragging(true);
        }
    };

    const handleDragLeave = (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
            setDragging(false);
        }
    };

    // Delete image
    const handleDelete = async (id) => {
        if (deletingId) return;

        if (!window.confirm('Are you sure you want to delete this image?')) {
            return;
        }

        setDeletingId(id);

        try {
            await api.delete(`/gallery/${id}`);

            setImages((prev) =>
                prev.filter((img) => img._id !== id)
            );

            toast.success('Image deleted successfully');
        } catch (error) {
            toast.error('Failed to delete image');
        } finally {
            setDeletingId(null);
        }
    };

    // Banner upload
    const handleBannerSelected = async (e) => {
        const input = e.target;
        const file = input.files?.[0];

        input.value = '';

        if (!file || bannerUploading) return;

        if (!isUsableImage(file)) {
            toast.error(
                `Choose an image file under ${MAX_IMAGE_MB} MB`
            );
            return;
        }

        setBannerUploading(true);

        try {
            const base64 = await fileToBase64(file);

            const res = await api.put('/settings/gallery-banner', {
                image: base64,
            });

            setBannerImage(res.data?.imageUrl || null);

            toast.success('Banner image updated successfully!');
        } catch (error) {
            toast.error('Banner upload failed');
        } finally {
            setBannerUploading(false);
        }
    };

    // Remove banner
    const handleBannerRemove = async () => {
        if (bannerRemoving) return;

        if (
            !window.confirm(
                'Remove the banner image? The default gradient will be used instead.'
            )
        ) {
            return;
        }

        setBannerRemoving(true);

        try {
            await api.delete('/settings/gallery-banner');

            setBannerImage(null);

            toast.success('Banner image removed successfully');
        } catch (error) {
            toast.error('Failed to remove banner image');
        } finally {
            setBannerRemoving(false);
        }
    };

    const percent = progress
        ? Math.round((progress.done / progress.total) * 100)
        : 0;

    const current =
        isLightboxOpen && images[lightboxIndex]
            ? images[lightboxIndex]
            : null;

    return (
        <div className="gl-tab">

            {/* Page Header */}
            <div className="admin-page-header">
                <div>
                    <h2>Gallery</h2>

                    <p>
                        Upload and manage images shown in the homepage
                        Gallery section and the full Gallery page.

                        {!loading && images.length > 0 &&
                            ` ${images.length} image${images.length === 1 ? '' : 's'}.`}
                    </p>
                </div>

                <label
                    className="admin-btn admin-btn-primary"
                    style={{
                        cursor: uploading ? 'not-allowed' : 'pointer',
                        opacity: uploading ? 0.8 : 1,
                    }}
                >
                    <FiUpload size={15} />

                    {uploading
                        ? `Uploading ${progress?.done || 0}/${progress?.total || 0}...`
                        : 'Upload Images'}

                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFilesSelected}
                        disabled={uploading}
                        style={{ display: 'none' }}
                    />
                </label>
            </div>

            {/* Gallery Banner */}
            <div
                className="admin-card"
                style={{ marginBottom: '1.5rem' }}
            >
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '1rem',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                    }}
                >
                    <div>
                        <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                            Gallery Page Banner
                        </h3>

                        <p
                            style={{
                                margin: '0.25rem 0 0',
                                color: 'var(--gray-500)',
                                fontSize: '0.85rem',
                            }}
                        >
                            Background image shown behind the Gallery
                            heading. Leave empty to use the default
                            dark gradient.
                        </p>
                    </div>

                    <div
                        style={{
                            display: 'flex',
                            gap: '0.5rem',
                            flexShrink: 0,
                        }}
                    >
                        <label
                            className="admin-btn admin-btn-primary admin-btn-sm"
                            style={{
                                cursor: bannerUploading
                                    ? 'not-allowed'
                                    : 'pointer',
                            }}
                        >
                            <FiUpload size={13} />

                            {bannerUploading
                                ? 'Uploading...'
                                : bannerImage
                                    ? 'Replace Image'
                                    : 'Upload Banner'}

                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleBannerSelected}
                                disabled={bannerUploading}
                                style={{ display: 'none' }}
                            />
                        </label>

                        {bannerImage && (
                            <button
                                type="button"
                                className="admin-btn admin-btn-outline admin-btn-sm"
                                onClick={handleBannerRemove}
                                disabled={bannerRemoving}
                            >
                                <FiTrash2 size={13} />

                                {bannerRemoving
                                    ? 'Removing...'
                                    : 'Remove'}
                            </button>
                        )}
                    </div>
                </div>

                {bannerImage ? (
                    <div className="gl-banner-preview">
                        <img
                            src={bannerImage}
                            alt="Gallery banner preview"
                        />
                    </div>
                ) : (
                    <p className="gl-empty">
                        <FiImage size={16} />
                        No banner image set — default gradient is being used.
                    </p>
                )}
            </div>

            {/* Gallery Images */}
            <div className="admin-card">

                {/* Upload Dropzone */}
                <label
                    className={`gl-dropzone ${dragging ? 'dragging' : ''} ${uploading ? 'uploading' : ''}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <FiUploadCloud size={26} />

                    {uploading ? (
                        <>
                            <strong>
                                Uploading {progress?.done}/{progress?.total} images...
                            </strong>

                            <div
                                className="gl-progress"
                                role="progressbar"
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={percent}
                            >
                                <span
                                    style={{ width: `${percent}%` }}
                                />
                            </div>

                            <small>{percent}% completed</small>
                        </>
                    ) : (
                        <>
                            <strong>
                                {dragging
                                    ? 'Drop your images here'
                                    : 'Drag & drop images here, or click to browse'}
                            </strong>

                            <small>
                                PNG, JPG, WEBP or other image formats.
                                Up to {MAX_IMAGE_MB} MB each.
                            </small>
                        </>
                    )}

                    <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFilesSelected}
                        disabled={uploading}
                        style={{ display: 'none' }}
                    />
                </label>

                {/* Loading */}
                {loading ? (
                    <div className="gl-grid" aria-busy="true">
                        {[0, 1, 2, 3, 4, 5].map((n) => (
                            <div
                                key={n}
                                className="gl-skeleton"
                            />
                        ))}
                    </div>
                ) : images.length === 0 ? (
                    <p className="gl-empty">
                        <FiImage size={16} />
                        No images uploaded yet. Drop your first images above.
                    </p>
                ) : (
                    <div className="gl-grid">
                        {images.map((img, i) => (
                            <div
                                key={img._id}
                                className={`gl-tile ${deletingId === img._id ? 'deleting' : ''}`}
                            >
                                <button
                                    type="button"
                                    className="gl-tile-open"
                                    onClick={() => setLightboxIndex(i)}
                                    aria-label={`View gallery image ${images.length - i} larger`}
                                >
                                    <img
                                        src={img.url}
                                        alt={`Gallery image ${images.length - i}`}
                                        loading="lazy"
                                    />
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

            {/* Lightbox */}
            {current && (
                <div
                    className="gl-lightbox"
                    onClick={closeLightbox}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Image preview"
                >
                    <img
                        src={current.url}
                        alt={`Gallery image ${lightboxIndex + 1}`}
                        onClick={(e) => e.stopPropagation()}
                    />

                    <button
                        type="button"
                        className="gl-lb-btn gl-lb-close"
                        onClick={closeLightbox}
                        aria-label="Close preview"
                    >
                        <FiX size={20} />
                    </button>

                    {images.length > 1 && (
                        <>
                            <button
                                type="button"
                                className="gl-lb-btn gl-lb-prev"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    showPrevious();
                                }}
                                aria-label="Previous image"
                            >
                                <FiChevronLeft size={22} />
                            </button>

                            <button
                                type="button"
                                className="gl-lb-btn gl-lb-next"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    showNext();
                                }}
                                aria-label="Next image"
                            >
                                <FiChevronRight size={22} />
                            </button>
                        </>
                    )}

                    <span className="gl-lb-count">
                        {lightboxIndex + 1} / {images.length}
                    </span>
                </div>
            )}
        </div>
    );
}
