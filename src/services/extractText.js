'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { badRequest } = require('../domain/errors');

/** 从上传文件提取纯文本：PDF / DOCX / TXT / MD。图片需 OCR，明确报错引导。 */
async function extractText(file) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ext === '.pdf') {
    const pdfParse = require('pdf-parse');
    const data = await pdfParse(fs.readFileSync(file.path));
    return data.text;
  }
  if (ext === '.docx') {
    const mammoth = require('mammoth');
    const { value } = await mammoth.extractRawText({ path: file.path });
    return value;
  }
  if (['.txt', '.md'].includes(ext)) return fs.readFileSync(file.path, 'utf8');
  if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
    throw badRequest('图片简历需要 OCR：请配置支持视觉的 AI 接口，或改用粘贴文本方式');
  }
  throw badRequest('不支持的文件类型，请上传 PDF / Word(.docx) / TXT');
}
module.exports = { extractText };
