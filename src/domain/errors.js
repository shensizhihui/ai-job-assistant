'use strict';
/** 统一业务错误：携带 HTTP 状态码与机器可读 code，由 errorHandler 统一输出。 */
class AppError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}
const badRequest = (msg) => new AppError(400, 'BAD_REQUEST', msg);
const unauthorized = (msg = '未登录') => new AppError(401, 'UNAUTHORIZED', msg);
const notFound = (msg = '资源不存在') => new AppError(404, 'NOT_FOUND', msg);
const conflict = (msg) => new AppError(409, 'CONFLICT', msg);
const badGateway = (msg) => new AppError(502, 'BAD_GATEWAY', msg);
module.exports = { AppError, badRequest, unauthorized, notFound, conflict, badGateway };
