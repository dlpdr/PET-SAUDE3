/**
 * Web App do Google Apps Script para receber backups completos do PET-Saude GT 03
 * e salvar diretamente no Google Drive da conta oficial do projeto.
 *
 * Como configurar (na conta gt003petsaude@gmail.com):
 * 1. Acesse https://script.google.com e crie um Novo Projeto.
 * 2. Cole este arquivo inteiro e salve (ex.: "PET-Saude Drive Backup").
 * 3. Substitua BACKUP_SECRET abaixo pelo mesmo segredo salvo no GitHub Secret
 *    BACKUP_DRIVE_WEBHOOK_SECRET (ou defina BACKUP_SECRET em Propriedades do Script).
 * 4. Clique em "Implantar" -> "Nova implantacao":
 *    - Tipo: Aplicativo da Web
 *    - Executar como: Eu (gt003petsaude@gmail.com)
 *    - Quem tem acesso: Qualquer pessoa
 * 5. Autorize o acesso ao Google Drive quando solicitado e copie a URL do Web App
 *    para o GitHub Secret BACKUP_DRIVE_WEBHOOK_URL.
 */

const BACKUP_SECRET = 'TROQUE_PELO_MESMO_SEGREDO_DO_GITHUB';
const ROOT_FOLDER_NAME = 'PET-Saude-Backups';
const DB_FOLDER_NAME = 'banco_de_dados';
const MEDIA_FOLDER_NAME = 'midias_cloudinary';
const DEFAULT_MAX_KEEP = 12;

function getExpectedSecret_() {
  const fromProps = PropertiesService.getScriptProperties().getProperty('BACKUP_SECRET');
  if (fromProps && fromProps.trim()) {
    return fromProps.trim();
  }
  return BACKUP_SECRET;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateFolder_(parent, name) {
  const it = parent ? parent.getFoldersByName(name) : DriveApp.getFoldersByName(name);
  if (it.hasNext()) {
    return it.next();
  }
  return parent ? parent.createFolder(name) : DriveApp.createFolder(name);
}

function getBackupFolders_() {
  const root = getOrCreateFolder_(null, ROOT_FOLDER_NAME);
  const dbFolder = getOrCreateFolder_(root, DB_FOLDER_NAME);
  const mediaFolder = getOrCreateFolder_(root, MEDIA_FOLDER_NAME);
  return { root: root, dbFolder: dbFolder, mediaFolder: mediaFolder };
}

function validateRelativePath_(rawPath) {
  if (typeof rawPath !== 'string') {
    throw new Error('relative_path invalido');
  }
  const normalized = rawPath.replace(/\\/g, '/').trim();
  if (!normalized || normalized.indexOf('/') === 0 || normalized.slice(-1) === '/') {
    throw new Error('relative_path invalido');
  }
  const parts = normalized.split('/');
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i];
    if (!seg || seg === '.' || seg === '..') {
      throw new Error('relative_path contem segmento proibido');
    }
  }
  return parts;
}

function collectMediaRecursive_(folder, prefix, outMap) {
  const files = folder.getFiles();
  while (files.hasNext()) {
    const f = files.next();
    const rel = prefix ? prefix + '/' + f.getName() : f.getName();
    outMap[rel] = f.getSize();
  }
  const subfolders = folder.getFolders();
  while (subfolders.hasNext()) {
    const sub = subfolders.next();
    const nextPrefix = prefix ? prefix + '/' + sub.getName() : sub.getName();
    collectMediaRecursive_(sub, nextPrefix, outMap);
  }
}

function handleUploadDb_(dbFolder, body) {
  const name = String(body.filename || '').trim();
  if (!name || name.indexOf('/') !== -1 || name.indexOf('\\') !== -1) {
    return jsonResponse_({ ok: false, error: 'filename invalido' });
  }
  const b64 = String(body.content_base64 || '');
  if (!b64) {
    return jsonResponse_({ ok: false, error: 'content_base64 vazio' });
  }

  const rawBytes = Utilities.base64Decode(b64);
  const blob = Utilities.newBlob(rawBytes, 'application/zip', name);
  const created = dbFolder.createFile(blob);

  const maxKeep = Math.max(1, parseInt(body.max_keep, 10) || DEFAULT_MAX_KEEP);
  const allFiles = [];
  const it = dbFolder.getFiles();
  while (it.hasNext()) {
    allFiles.push(it.next());
  }
  allFiles.sort(function (a, b) {
    return b.getDateCreated().getTime() - a.getDateCreated().getTime();
  });

  let trashedOld = 0;
  for (let i = maxKeep; i < allFiles.length; i++) {
    allFiles[i].setTrashed(true);
    trashedOld++;
  }

  return jsonResponse_({
    ok: true,
    file_id: created.getId(),
    name: created.getName(),
    bytes: created.getSize(),
    trashed_old: trashedOld,
  });
}

function handleUploadMedia_(mediaFolder, body) {
  const parts = validateRelativePath_(body.relative_path);
  const b64 = String(body.content_base64 || '');
  if (!b64) {
    return jsonResponse_({ ok: false, error: 'content_base64 vazio' });
  }
  const contentType = String(body.content_type || 'application/octet-stream');

  let targetFolder = mediaFolder;
  for (let i = 0; i < parts.length - 1; i++) {
    targetFolder = getOrCreateFolder_(targetFolder, parts[i]);
  }
  const fileName = parts[parts.length - 1];

  const existing = targetFolder.getFilesByName(fileName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }

  const rawBytes = Utilities.base64Decode(b64);
  const blob = Utilities.newBlob(rawBytes, contentType, fileName);
  const created = targetFolder.createFile(blob);

  return jsonResponse_({
    ok: true,
    file_id: created.getId(),
    relative_path: parts.join('/'),
    bytes: created.getSize(),
  });
}

function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Corpo da requisicao vazio' });
    }
    const body = JSON.parse(e.postData.contents);
    const expectedSecret = getExpectedSecret_();
    if (!expectedSecret || expectedSecret === 'TROQUE_PELO_MESMO_SEGREDO_DO_GITHUB') {
      return jsonResponse_({ ok: false, error: 'BACKUP_SECRET nao configurado no Apps Script' });
    }
    if (!body || body.secret !== expectedSecret) {
      return jsonResponse_({ ok: false, error: 'Acesso nao autorizado' });
    }

    const action = String(body.action || '');
    const folders = getBackupFolders_();

    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        folder: ROOT_FOLDER_NAME,
        db_folder: DB_FOLDER_NAME,
        media_folder: MEDIA_FOLDER_NAME,
      });
    }
    if (action === 'upload_db') {
      return handleUploadDb_(folders.dbFolder, body);
    }
    if (action === 'list_media') {
      const filesMap = {};
      collectMediaRecursive_(folders.mediaFolder, '', filesMap);
      return jsonResponse_({ ok: true, files: filesMap });
    }
    if (action === 'upload_media') {
      return handleUploadMedia_(folders.mediaFolder, body);
    }

    return jsonResponse_({ ok: false, error: 'Acao desconhecida: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
