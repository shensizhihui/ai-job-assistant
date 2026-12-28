'use strict';
const { badRequest } = require('../domain/errors');
/** 用 zod schema 校验请求体/参数，校验结果写回 req，失败统一 400。 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const message = parsed.error.issues.map((i) => i.message).join('；');
      return next(badRequest(message));
    }
    req[source] = parsed.data;
    return next();
  };
}
module.exports = { validate };
