/**
 * Google Apps Script para sincronización con la App de Fútbol Sala
 */

const SPREADSHEET_ID = '1hgU1f36TE2WYM8IbeHXVti0qP0HjBDEbUX82axnXZog';
const SHEET_PLANTILLA = 'Plantilla';
const SHEET_PARTIDOS = 'Partidos';
const SHEET_ENTRENAMIENTOS = 'Entrenamientos';
const FOLDER_ID_FOTOS = '1VUPNFNggtYoXAVglFwNfWw8TD1BjmXWt';
const FOLDER_ID_ACTAS = '1kYAmF1v4YgMEooXpmUVFgrnL0rV89-yV';

function doGet(e) {
  return ContentService.createTextOutput(JSON.stringify({
    success: true,
    message: 'Google Apps Script activo y funcionando',
    timestamp: new Date().toISOString()
  })).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const requestData = JSON.parse(e.postData.contents);
    const action = requestData.action;
    let output;

    switch (action) {
      case 'uploadPhotoToDrive':
        output = handleUploadPhotoToDrive(requestData.folderId, requestData.fileName, requestData.base64Data);
        break;
      case 'uploadActaToDrive':
        output = handleUploadActaToDrive(requestData.folderId, requestData.fileName, requestData.base64Data, requestData.mimeType);
        break;
      default:
        output = { success: false, message: 'Acción no reconocida: ' + action };
    }

    return ContentService.createTextOutput(JSON.stringify(output))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      message: 'Error en el servidor: ' + error.toString()
    })).setMimeType(ContentService.MimeType.JSON);
  }
}

function handleUploadPhotoToDrive(folderId, fileName, base64Data) {
  try {
    if (!folderId || !fileName || !base64Data) {
      return { success: false, message: 'Faltan parámetros: folderId, fileName, base64Data' };
    }
    
    const folder = DriveApp.getFolderById(folderId);
    const existingFiles = folder.getFilesByName(fileName);
    if (existingFiles.hasNext()) {
      existingFiles.next().setTrashed(true);
    }
    
    const blob = Utilities.newBlob(Utilities.base64Decode(base64Data), 'image/jpeg', fileName);
    const file = folder.createFile(blob);
    
    return { success: true, url: file.getUrl(), message: 'Foto subida correctamente' };
  } catch (error) {
    return { success: false, message: 'Error al subir foto: ' + error.toString() };
  }
}

function handleUploadActaToDrive(folderId, fileName, base64Data, mimeType) {
  try {
    if (!folderId || !fileName || !base64Data || !mimeType) {
      return { success: false, message: 'Faltan parámetros: folderId, fileName, base64Data, mimeType' };
    }
    
    const folder = DriveApp.getFolderById(folderId);
    const existingFiles = folder.getFilesByName(fileName);
    if (existingFiles.hasNext()) {
      existingFiles.next().setTrashed(true);
    }
    
    const decodedData = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(decodedData, mimeType, fileName);
    const file = folder.createFile(blob);
    const fileUrl = file.getUrl();
    
    return { 
      success: true, 
      url: fileUrl, 
      message: 'Acta subida a Drive correctamente' 
    };
  } catch (error) {
    return { success: false, message: 'Error al subir acta: ' + error.toString() };
  }
}
