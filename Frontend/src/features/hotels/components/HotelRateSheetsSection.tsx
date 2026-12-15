import { useEffect, useRef, useState } from 'react';
import type { Hotel, HotelRateSheet } from '@/shared/types';
import { useI18n } from '@/shared/hooks/useI18n';
import { generateObjectId } from '@/shared/utils/ids/mongoId';
import {
  downloadRateSheet,
  uploadHotelRateSheet,
  uploadRateSheetImages,
} from '@/shared/utils/media/hotelPhotos';
import { resolveUploadUrl } from '@/shared/config';
import { formatDate } from '@/shared/utils/format';
import { isExpired } from '@/shared/utils/auth/expiry';
import {
  ConfirmDialog,
  DateField,
  IconChevronDown,
  IconClose,
  IconFileText,
  IconImage,
  Modal,
  SelectField,
  Spinner,
  TextField,
  MsiWithoutDataIcon as Msi,
} from '@/shared/components/ui';

interface HotelRateSheetsSectionProps {
  hotel: Hotel;
  onSave: (hotel: Hotel) => void;
  /** When true (salespersons) the add/delete controls are hidden; the
      sheets stay visible and openable. Defaults to false. */
  readOnly?: boolean;
}

interface RateSheetDraft {
  kind: 'link' | 'pdf' | 'images';
  name: string;
  url: string;
  expiresAt: string;
}

const emptyDraft = (): RateSheetDraft => ({ kind: 'link', name: '', url: '', expiresAt: '' });

/** A picked image plus a stable id so the list can be reordered safely. */
interface PickedImage {
  id: string;
  file: File;
}

let pickedImageSeq = 0;
const toPickedImage = (file: File): PickedImage => ({
  id: `img-${Date.now()}-${(pickedImageSeq += 1)}`,
  file,
});

const MAX_RATE_SHEET_IMAGES = 8;

const isImageFile = (file: File) =>
  file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name);

/**
 * Rate sheets manager on the hotel profile: attach contracted-prices PDFs
 * (uploaded through the backend), a set of images that are merged into a
 * single PDF, or external links via a single add dialog. PDF sheets can be
 * opened in a new tab or downloaded; any sheet can be removed.
 */
export function HotelRateSheetsSection({ hotel, onSave, readOnly = false }: HotelRateSheetsSectionProps) {
  const { t } = useI18n();
  const sheets = hotel.rateSheets ?? [];

  const [draft, setDraft] = useState<RateSheetDraft | null>(null);
  const [pickedFiles, setPickedFiles] = useState<PickedImage[]>([]);
  const [errors, setErrors] = useState<{ name?: string; url?: string; file?: string; expiresAt?: string }>({});
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<HotelRateSheet | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const imagesRef = useRef<HTMLInputElement>(null);

  const openAdd = () => {
    setDraft(emptyDraft());
    setPickedFiles([]);
    setErrors({});
  };

  const closeAdd = () => {
    setDraft(null);
    setPickedFiles([]);
    setErrors({});
  };

  const save = (rateSheets: HotelRateSheet[]) => {
    onSave({ ...hotel, rateSheets, updatedAt: new Date().toISOString() });
  };

  const submit = async () => {
    if (!draft || uploading) return;
    const nextErrors: typeof errors = {};
    if (!draft.name.trim()) nextErrors.name = 'validation.required';
    if (draft.kind === 'link') {
      if (!draft.url.trim()) {
        nextErrors.url = 'validation.required';
      } else if (!/^(https?:\/\/\S+\.\S+|\/uploads\/\S+)$/i.test(draft.url.trim())) {
        nextErrors.url = 'hotel.rateSheetInvalidUrl';
      }
    } else if (draft.kind === 'pdf') {
      if (!pickedFiles[0]) {
        nextErrors.file = 'validation.required';
      } else if (
        pickedFiles[0].file.type !== 'application/pdf' &&
        !/\.pdf$/i.test(pickedFiles[0].file.name)
      ) {
        nextErrors.file = 'hotel.rateSheetInvalidType';
      }
    } else if (draft.kind === 'images') {
      if (pickedFiles.length === 0) {
        nextErrors.file = 'validation.required';
      } else if (pickedFiles.length > MAX_RATE_SHEET_IMAGES) {
        nextErrors.file = 'hotel.rateSheetTooManyImages';
      } else if (!pickedFiles.every((p) => isImageFile(p.file))) {
        nextErrors.file = 'hotel.rateSheetInvalidType';
      }
    }
    if (draft.expiresAt.trim() && isExpired(draft.expiresAt)) {
      nextErrors.expiresAt = 'hotel.rateSheetExpiredError';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    let url = draft.url.trim();
    let kind: HotelRateSheet['kind'] = draft.kind === 'images' ? 'pdf' : draft.kind;

    if (draft.kind === 'pdf' && pickedFiles[0]) {
      setUploading(true);
      const result = await uploadHotelRateSheet(pickedFiles[0].file);
      setUploading(false);
      if (!result.ok || !result.url) {
        setErrors({
          file:
            result.error === 'NOT_PDF'
              ? 'hotel.rateSheetInvalidType'
              : result.error === 'TOO_LARGE'
                ? 'hotel.rateSheetTooLarge'
                : 'hotel.rateSheetUploadFailed',
        });
        return;
      }
      url = result.url;
      kind = 'pdf';
    } else if (draft.kind === 'images') {
      setUploading(true);
      const result = await uploadRateSheetImages(pickedFiles.map((p) => p.file));
      setUploading(false);
      if (!result.ok || !result.url) {
        setErrors({
          file:
            result.error === 'TOO_LARGE'
              ? 'hotel.rateSheetTooLarge'
              : result.error === 'TOO_MANY_IMAGES'
                ? 'hotel.rateSheetTooManyImages'
                : result.error === 'NO_IMAGES'
                  ? 'hotel.rateSheetNoImages'
                  : 'hotel.rateSheetUploadFailed',
        });
        return;
      }
      url = result.url;
      kind = 'pdf';
    }

    save([
      ...sheets,
      {
        id: generateObjectId(),
        name: draft.name.trim(),
        url,
        kind,
        createdAt: new Date().toISOString(),
        expiresAt: draft.expiresAt.trim() || undefined,
      },
    ]);
    closeAdd();
  };

  const handleDownload = async (sheet: HotelRateSheet) => {
    if (downloadingId || sheet.kind !== 'pdf') return;
    setDownloadingId(sheet.id);
    await downloadRateSheet(sheet.url, sheet.name);
    setDownloadingId(null);
  };

  /** Appends newly picked images (in pick order) up to the per-sheet cap. */
  const addImages = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPickedFiles((prev) => {
      const next = [...prev];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_RATE_SHEET_IMAGES) break;
        next.push(toPickedImage(file));
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, file: undefined }));
  };

  const moveImage = (index: number, dir: -1 | 1) => {
    setPickedFiles((prev) => {
      const target = index + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeImage = (index: number) => {
    setPickedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const confirmDelete = () => {
    if (!deleting) return;
    save(sheets.filter((sheet) => sheet.id !== deleting.id));
    setDeleting(null);
  };

  return (
    <section className="htp-panel">
      <div className="htp-panel__head">
        <h3 className="htp-panel__title">
          <Msi name="description" size={18} />
          {t('hotel.rateSheets')}
          <span className="htp-count">{sheets.length}</span>
        </h3>
        {!readOnly && (
          <div className="htp-panel__actions">
            <button type="button" className="htp-btn htp-btn--primary" onClick={openAdd}>
              <Msi name="add" size={16} />
              {t('hotel.rateSheetAddTitle')}
            </button>
          </div>
        )}
      </div>

      {sheets.length === 0 ? (
        <div className="htp-empty">
          <Msi name="description" size={24} />
          <p className="htp-empty__sub">{t('hotel.rateSheetEmpty')}</p>
        </div>
      ) : (
        <ul className="htp-rates">
          {sheets.map((sheet) => (
            <li key={sheet.id} className={`htp-rate${isExpired(sheet.expiresAt) ? ' htp-rate--expired' : ''}`}>
              <a
                href={resolveUploadUrl(sheet.url)}
                target="_blank"
                rel="noreferrer"
                className="htp-rate__link"
                aria-label={t('hotel.rateSheetOpen')}
              >
                <Msi name={sheet.kind === 'pdf' ? 'description' : 'link'} size={18} />
              </a>
              <a
                href={resolveUploadUrl(sheet.url)}
                target="_blank"
                rel="noreferrer"
                className="htp-rate__name"
              >
                {sheet.name}
              </a>
              {isExpired(sheet.expiresAt) ? (
                <span className="htp-rate__expiry htp-rate__expiry--expired">
                  {t('hotel.expired')} · {formatDate(sheet.expiresAt)}
                </span>
              ) : sheet.expiresAt ? (
                <span className="htp-rate__expiry">
                  {t('hotel.validUntil').replace('{date}', formatDate(sheet.expiresAt))}
                </span>
              ) : null}
              <span className="htp-rate__kind">{sheet.kind === 'pdf' ? 'PDF' : 'URL'}</span>
              {sheet.kind === 'pdf' && (
                <button
                  type="button"
                  className="htp-iconbtn"
                  onClick={() => void handleDownload(sheet)}
                  disabled={downloadingId === sheet.id}
                  aria-label={t('hotel.rateSheetDownload')}
                >
                  {downloadingId === sheet.id ? (
                    <Spinner className="icon--sm" />
                  ) : (
                    <Msi name="download" size={18} />
                  )}
                </button>
              )}
              {!readOnly && (
                <button
                  type="button"
                  className="htp-iconbtn htp-iconbtn--danger"
                  onClick={() => setDeleting(sheet)}
                  aria-label={t('common.delete')}
                >
                  <Msi name="delete" size={18} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={!!draft}
        title={t('hotel.rateSheetAddTitle')}
        onClose={closeAdd}
        size="md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          noValidate
          className="hp-room-form"
        >
          <SelectField
            label={t('hotel.rateSheetKindLabel')}
            value={draft?.kind ?? 'link'}
            onChange={(e) => {
              const kind = e.target.value;
              setDraft((d) => (d ? { ...d, kind: kind === 'link' || kind === 'pdf' || kind === 'images' ? kind : 'link' } : d));
              setPickedFiles([]);
              setErrors((prev) => ({ ...prev, file: undefined }));
            }}
          >
            <option value="link">{t('hotel.rateSheetKindLink')}</option>
            <option value="pdf">{t('hotel.rateSheetKindPdf')}</option>
            <option value="images">{t('hotel.rateSheetKindImages')}</option>
          </SelectField>
          <TextField
            label={t('hotel.rateSheetNameLabel')}
            required
            value={draft?.name ?? ''}
            onChange={(e) => setDraft((d) => (d ? { ...d, name: e.target.value } : d))}
            placeholder={t('hotel.rateSheetNamePlaceholder')}
            error={errors.name ? t(errors.name) : undefined}
          />
          {draft?.kind === 'pdf' ? (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                hidden
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setPickedFiles(file ? [toPickedImage(file)] : []);
                  setErrors((prev) => ({ ...prev, file: undefined }));
                }}
              />
              <div className="hp-rates-file">
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                >
                  <IconFileText className="icon--sm" />
                  {t('hotel.rateSheetChooseFile')}
                </button>
                {pickedFiles[0] && (
                  <span className="hp-rates-file__name" title={pickedFiles[0].file.name}>
                    {pickedFiles[0].file.name}
                  </span>
                )}
                {errors.file && <p className="field__error">{t(errors.file)}</p>}
              </div>
            </>
          ) : draft?.kind === 'images' ? (
            <>
              <input
                ref={imagesRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  addImages(e.target.files);
                  e.target.value = '';
                }}
              />
              <div className="hp-rates-files">
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={uploading || pickedFiles.length >= MAX_RATE_SHEET_IMAGES}
                  onClick={() => imagesRef.current?.click()}
                >
                  <IconImage className="icon--sm" />
                  {t('hotel.rateSheetChooseImages')}
                </button>
                <p className="field__hint">{t('hotel.rateSheetImagesHint')}</p>
                {pickedFiles.length > 0 && (
                  <ul className="hp-rates-files__list">
                    {pickedFiles.map((img, i) => (
                      <li key={img.id} className="hp-rates-files__item">
                        <span className="hp-rates-files__order">{i + 1}</span>
                        <RateSheetThumb file={img.file} />
                        <span className="hp-rates-files__name" title={img.file.name}>
                          {img.file.name}
                        </span>
                        <div className="hp-rates-files__actions">
                          <button
                            type="button"
                            className="btn--icon"
                            disabled={uploading || i === 0}
                            onClick={() => moveImage(i, -1)}
                            aria-label={t('hotel.rateSheetMoveUp')}
                            title={t('hotel.rateSheetMoveUp')}
                          >
                            <IconChevronDown className="icon--sm hp-rates-files__chevron--up" />
                          </button>
                          <button
                            type="button"
                            className="btn--icon"
                            disabled={uploading || i === pickedFiles.length - 1}
                            onClick={() => moveImage(i, 1)}
                            aria-label={t('hotel.rateSheetMoveDown')}
                            title={t('hotel.rateSheetMoveDown')}
                          >
                            <IconChevronDown className="icon--sm" />
                          </button>
                          <button
                            type="button"
                            className="btn--icon"
                            disabled={uploading}
                            onClick={() => removeImage(i)}
                            aria-label={t('hotel.rateSheetRemoveImage')}
                            title={t('hotel.rateSheetRemoveImage')}
                          >
                            <IconClose className="icon--sm" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
                {errors.file && <p className="field__error">{t(errors.file)}</p>}
              </div>
            </>
          ) : (
            <TextField
              label={t('hotel.rateSheetUrlLabel')}
              required
              value={draft?.url ?? ''}
              onChange={(e) => setDraft((d) => (d ? { ...d, url: e.target.value } : d))}
              placeholder={t('hotel.rateSheetUrlPlaceholder')}
              dir="ltr"
              error={errors.url ? t(errors.url) : undefined}
            />
          )}
          <div className="hp-room-form__full">
            <DateField
              label={t('hotel.expiryDate')}
              value={draft?.expiresAt ?? ''}
              onChange={(e) => {
                setDraft((d) => (d ? { ...d, expiresAt: e.target.value } : d));
                setErrors((prev) => ({ ...prev, expiresAt: undefined }));
              }}
              hint={t('hotel.expiryDateHint')}
              error={errors.expiresAt ? t(errors.expiresAt) : undefined}
            />
          </div>
          <div className="hp-room-form__footer">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={closeAdd}
              disabled={uploading}
            >
              {t('common.cancel')}
            </button>
            <button type="submit" className="btn btn--primary" disabled={uploading}>
              {uploading ? <Spinner className="icon--sm" /> : null}
              {uploading ? t('hotel.rateSheetUploading') : t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title={t('hotel.rateSheetDeleteTitle')}
        message={t('hotel.rateSheetDeleteMessage')}
        confirmLabel={t('common.delete')}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </section>
  );
}

/** Small preview of a picked image with object-URL cleanup on unmount. */
function RateSheetThumb({ file }: { file: File }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!url) return <span className="hp-rates-files__thumb" />;
  return <img src={url} alt="" width={40} height={40} loading="lazy" decoding="async" className="hp-rates-files__thumb" />;
}
