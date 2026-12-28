'use strict';
/** 把 async 路由的 rejection 转交统一错误处理。 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
module.exports = { asyncHandler };
