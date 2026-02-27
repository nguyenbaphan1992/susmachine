import { supabase } from '../lib/supabase';
import type { Asset, AssetDocument } from '../types/database';

const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
];

interface UploadParams {
  asset: Pick<Asset, 'id' | 'asset_code' | 'site_id'>;
  file: File;
  doc_type?: string;
  doc_no?: string;
  issue_date?: string;
  expiry_date?: string;
  notes?: string;
  event_id?: string;
}

export const uploadAssetDocument = async (params: UploadParams): Promise<AssetDocument> => {
  const { asset, file, doc_type, doc_no, issue_date, expiry_date, notes, event_id } = params;

  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Kích thước file vượt quá 20MB.');
  }

  // Simple check either by file type or extension (for windows machines where type could be empty)
  if (!ALLOWED_MIME_TYPES.includes(file.type) && !file.name.match(/\.(pdf|png|jpe?g|webp|doc|docx|xls|xlsx)$/i)) {
    throw new Error('Định dạng file không được hỗ trợ. Vui lòng chọn PDF, Word, Excel hoặc Hình ảnh.');
  }

  const safeFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
  const dateStr = new Date().toISOString().split('T')[0];
  const uuid = crypto.randomUUID();
  
  // Path: equipment/<site_id>/<asset_code>/<yyyy-mm-dd>/<uuid>_<safeFileName>
  const filePath = `equipment/${asset.site_id}/${asset.asset_code}/${dateStr}/${uuid}_${safeFileName}`;

  const { error: uploadError } = await supabase.storage
    .from('equipment-docs')
    .upload(filePath, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false
    });

  if (uploadError) {
    throw new Error(`Lỗi tải file lên server: ${uploadError.message}`);
  }

  const { data: insertedDoc, error: dbError } = await supabase
    .from('asset_documents')
    .insert([{
      asset_id: asset.id,
      event_id: event_id || null,
      doc_type: doc_type || null,
      doc_no: doc_no || null,
      issue_date: issue_date || null,
      expiry_date: expiry_date || null,
      notes: notes || null,
      file_path: filePath,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || 'application/octet-stream',
      site_id: asset.site_id,
    }])
    .select()
    .single();

  if (dbError) {
    // Cố gắng xoá file đã upload nếu lưu DB thất bại
    await supabase.storage.from('equipment-docs').remove([filePath]);
    throw new Error(`Lỗi lưu thông tin file vào cơ sở dữ liệu: ${dbError.message}`);
  }

  return insertedDoc as AssetDocument;
};

export const getSignedUrl = async (filePath: string): Promise<string> => {
  const { data, error } = await supabase.storage
    .from('equipment-docs')
    .createSignedUrl(filePath, 60 * 10); // 10 phút

  if (error) {
    throw new Error(`Không thể lấy đường dẫn file: ${error.message}`);
  }

  if (!data || !data.signedUrl) {
    throw new Error('Không thể tạo URL an toàn cho file này.');
  }

  return data.signedUrl;
};

export const deleteAssetDocument = async (document: AssetDocument): Promise<void> => {
  // Xoá file trên storage trước, nhưng nếu file không tồn tại (đã bị xoá) thì ignore warning
  const { error: storageError } = await supabase.storage
    .from('equipment-docs')
    .remove([document.file_path]);

  if (storageError) {
    console.error('Lỗi khi xoá file trên storage:', storageError);
  }

  // Xoá record trong DB
  const { error: dbError } = await supabase
    .from('asset_documents')
    .delete()
    .eq('id', document.id);

  if (dbError) {
    throw new Error(`Lỗi xoá dữ liệu hồ sơ trong DB: ${dbError.message}`);
  }
};

export const listDocumentsByAsset = async (assetId: string): Promise<AssetDocument[]> => {
  const { data, error } = await supabase
    .from('asset_documents')
    .select('*')
    .eq('asset_id', assetId)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Lỗi lấy danh sách hồ sơ: ${error.message}`);
  }

  return data as AssetDocument[];
};
