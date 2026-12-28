'use strict';
const { AppError } = require('../domain/errors');
function notFoundHandler(req, res) {
  res.status(404).json({ error: '接口不存在', code: 'NOT_FOUND', requestId: req.id });
}
/** 统一错误输出：{ error, code, requestId }；未知错误只报 500，不泄漏堆栈。 */
function createErrorHandler(logger) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, next) => {
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: err.message, code: err.code, requestId: req.id });
    }
    if (err.type === 'entity.too.large' || err.code === 'LIMIT_FILE_SIZE') {
      return res
        .status(413)
        .json({ error: '请求内容过大', code: 'PAYLOAD_TOO_LARGE', requestId: req.id });
    }
    if (err instanceof SyntaxError && err.status === 400) {
      return res
        .status(400)
        .json({ error: '请求 JSON 格式不正确', code: 'BAD_REQUEST', requestId: req.id });
    }
    logger?.error({ err, requestId: req.id }, '未处理错误');
    return res.status(500).json({ error: '服务器内部错误', code: 'INTERNAL', requestId: req.id });
  };
}
module.exports = { createErrorHandler, notFoundHandler };
